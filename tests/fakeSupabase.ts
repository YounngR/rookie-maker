/* 테스트용 가짜 Supabase: 테이블은 메모리, Auth와 RPC는 흉내만 */
type Row = Record<string, unknown>;
/* 모듈을 다시 불러와도 같은 저장소를 쓰도록 전역에 둔다 */
const GL = globalThis as unknown as { __fdb?: Record<string, Row[]>; __fauth?: { users: U[]; session: U | null; n: number } };
export const db: Record<string, Row[]> = (GL.__fdb ||= { profiles: [], saves: [], player_cards: [], manager_cards: [] });
interface U { id: string; email: string | null; pw: string | null; anon: boolean; hint?: string }
export const authDb = (GL.__fauth ||= { users: [] as U[], session: null as U | null, n: 0 });
const pk = (t: string, r: Row) => (t === 'player_cards' || t === 'manager_cards' ? `${r.user_id}|${r.id}` : String(r.user_id));
function q(t: string) {
  const filters: ((r: Row) => boolean)[] = [];
  let order: [string, boolean] | null = null, single = false, del = false;
  const run = () => {
    let out = db[t].filter((r) => filters.every((f) => f(r)));
    if (del) {
      db[t] = db[t].filter((r) => !out.includes(r));
      return { data: null, error: null };
    }
    if (order) {
      const [c, asc] = order;
      out = [...out].sort((a, b) => (String(a[c]) < String(b[c]) ? -1 : 1) * (asc ? 1 : -1));
    }
    return { data: single ? out[0] || null : out, error: null };
  };
  const b = {
    select: () => b,
    eq: (c: string, v: unknown) => (filters.push((r) => r[c] === v), b),
    in: (c: string, v: unknown[]) => (filters.push((r) => v.includes(r[c])), b),
    order: (c: string, o: { ascending: boolean }) => ((order = [c, o.ascending]), b),
    maybeSingle: () => ((single = true), b),
    delete: () => ((del = true), b),
    upsert: (x: Row | Row[]) => {
      for (const r of Array.isArray(x) ? x : [x]) {
        const i = db[t].findIndex((o) => pk(t, o) === pk(t, r));
        if (i >= 0) db[t][i] = { ...db[t][i], ...r };
        else db[t].push({ created_at: new Date().toISOString(), ...r });
      }
      return Promise.resolve({ data: null, error: null });
    },
    then: (res: (v: unknown) => void, rej: (e: unknown) => void) => Promise.resolve(run()).then(res, rej),
  };
  return b;
}
const user = (u: U) => ({ id: u.id, email: u.email, is_anonymous: u.anon });
const sess = () => ({ data: { session: authDb.session ? { user: user(authDb.session) } : null } });
export const fakeClient = {
  from: (t: string) => q(t),
  auth: {
    getSession: async () => sess(),
    getUser: async () => ({ data: { user: authDb.session ? user(authDb.session) : null } }),
    signInAnonymously: async () => {
      const u: U = { id: 'anon-' + ++authDb.n, email: null, pw: null, anon: true };
      authDb.users.push(u);
      authDb.session = u;
      return { data: { user: user(u) }, error: null };
    },
    signInWithPassword: async ({ email, password }: { email: string; password: string }) => {
      const u = authDb.users.find((x) => x.email === email && x.pw === password);
      if (!u) return { data: { user: null }, error: new Error('Invalid login credentials') };
      authDb.session = u;
      return { data: { user: user(u) }, error: null };
    },
    signUp: async ({ email, password }: { email: string; password: string }) => {
      if (authDb.users.some((x) => x.email === email)) return { data: {}, error: new Error('User already registered') };
      const u: U = { id: 'user-' + ++authDb.n, email, pw: password, anon: false };
      authDb.users.push(u);
      authDb.session = u;
      return { data: { user: user(u), session: { user: user(u) } }, error: null };
    },
    updateUser: async (p: { email?: string; password?: string }) => {
      const u = authDb.session;
      if (!u) return { data: {}, error: new Error('no session') };
      if (p.email) { u.email = p.email; u.anon = false; }
      if (p.password) u.pw = p.password;
      return { data: { user: user(u) }, error: null };
    },
    signOut: async () => {
      authDb.session = null;
      return { error: null };
    },
  },
  rpc: async (name: string, a: Record<string, string>) => {
    const em = (id: string) => `${id}@users.rookie-maker.app`;
    if (name === 'username_available') return { data: !authDb.users.some((x) => x.email === em(a.p_username)), error: null };
    if (name === 'set_my_hint') { if (authDb.session) authDb.session.hint = a.p_hint.toLowerCase(); return { data: null, error: null }; }
    if (name === 'reset_password_with_hint') {
      const u = authDb.users.find((x) => x.email === em(a.p_username));
      if (!u || u.hint !== a.p_hint.toLowerCase()) return { data: 'nomatch', error: null };
      u.pw = a.p_new_password;
      return { data: 'ok', error: null };
    }
    return { data: null, error: new Error('no rpc ' + name) };
  },
};
export function resetFake() {
  for (const k of Object.keys(db)) db[k] = [];
  authDb.users = [];
  authDb.session = null;
}
