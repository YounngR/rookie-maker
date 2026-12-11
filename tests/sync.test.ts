// @vitest-environment happy-dom
/* 서버 동기화: 가짜 Supabase(메모리)로 확인 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Row = Record<string, unknown>;
const db: Record<string, Row[]> = { profiles: [], saves: [], player_cards: [], manager_cards: [] };
const fake = { fail: false, anonCalls: 0 };
const UID = 'u-1';
const pk = (t: string, r: Row) => (t === 'player_cards' || t === 'manager_cards' ? `${r.user_id}|${r.id}` : String(r.user_id));
function q(t: string) {
  let rows = () => db[t];
  const filters: ((r: Row) => boolean)[] = [];
  let order: [string, boolean] | null = null, single = false, del = false;
  const run = () => {
    if (fake.fail) return { data: null, error: new Error('서버 멈춤') };
    let out = rows().filter((r) => filters.every((f) => f(r)));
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
      if (fake.fail) return Promise.resolve({ data: null, error: new Error('서버 멈춤') });
      for (const r of Array.isArray(x) ? x : [x]) {
        const i = db[t].findIndex((o) => pk(t, o) === pk(t, r));
        if (i >= 0) db[t][i] = { ...db[t][i], ...r };
        else db[t].push({ created_at: new Date().toISOString(), ...r });
      }
      return Promise.resolve({ data: null, error: null });
    },
    then: (res: (v: unknown) => void, rej: (e: unknown) => void) => Promise.resolve(run()).then(res, rej),
  };
  void rows;
  rows = () => db[t];
  return b;
}
vi.mock('../src/state/supabase', () => ({
  supabase: {
    from: (t: string) => q(t),
    auth: { getUser: async () => ({ data: { user: { id: UID, is_anonymous: true } } }) },
  },
  ensureUser: async () => {
    if (fake.fail) throw new Error('서버 멈춤');
    fake.anonCalls++;
    return UID;
  },
}));

import type { PlayerCard } from '../src/engine/types';
const card = (id: string, name: string): PlayerCard => ({
  id, name, num: 7, pos: 'SF' as const, h: 190, w: 85, stats: { TPT: 50, MID: 50, INS: 50, DRB: 50, PAS: 50, REB: 50, DEF: 50, ATH: 50, IQ: 50 }, skills: [], traits: [], inc: [],
  ovr: 50, rank: 'R', draft: '', end: 3, look: { skin: 0, hair: 0, hairC: 0, jer: 0 }, created: '2026-12-11',
}) as PlayerCard;

async function fresh() {
  vi.resetModules();
  const sync = await import('../src/state/sync');
  const { useAccount } = await import('../src/store/accountStore');
  const { useGame } = await import('../src/store/gameStore');
  const save = await import('../src/state/save');
  return { sync, useAccount, useGame, save };
}

beforeEach(() => {
  localStorage.clear();
  for (const k of Object.keys(db)) db[k] = [];
  fake.fail = false;
  fake.anonCalls = 0;
});

describe('서버 동기화', () => {
  it('기존 유저: 첫 실행 때 로컬 데이터를 서버로 올린다', async () => {
    localStorage.setItem('dev-rm-gold', '777');
    localStorage.setItem('dev-rm-mgs', JSON.stringify([{ id: 'm1', k: 'mo', g: 'SR' }]));
    localStorage.setItem('dev-rm-cards', JSON.stringify([card('c1', '옛카드')]));
    const { sync } = await fresh();
    await sync.syncInternals.init();
    expect(fake.anonCalls).toBe(1);
    expect(db.profiles[0].gold).toBe(777);
    expect(db.manager_cards.map((r) => r.manager)).toEqual(['mo']);
    expect(db.player_cards.map((r) => r.id)).toEqual(['c1']);
    expect(db.saves.length).toBe(1);
    expect(sync.useSync.getState().status).toBe('saved');
  });

  it('새 기기: 서버가 더 최신이면 서버 데이터를 쓴다', async () => {
    db.profiles.push({ user_id: UID, gold: 4321, settings: { set: { auto: true, skip: true, spd: 2 } }, updated_at: new Date().toISOString() });
    db.saves.push({ user_id: UID, run: null, codex: { dex: { sk: { 철인: 1 } }, seen: ['tri'] }, version: 3, updated_at: new Date().toISOString() });
    db.player_cards.push({ id: 'c9', user_id: UID, data: card('c9', '서버카드'), grade: 'R', created_at: new Date().toISOString() });
    const { sync, useAccount } = await fresh();
    await sync.syncInternals.init();
    const a = useAccount.getState();
    expect(a.gold).toBe(4321);
    expect(a.set.spd).toBe(2);
    expect(a.cards[0].name).toBe('서버카드');
    expect(a.dex.sk['철인']).toBe(1);
  });

  it('로컬이 더 최신이면 로컬을 올린다', async () => {
    db.profiles.push({ user_id: UID, gold: 1, settings: {}, updated_at: new Date(Date.now() - 60000).toISOString() });
    db.saves.push({ user_id: UID, run: null, codex: {}, version: 3, updated_at: new Date(Date.now() - 60000).toISOString() });
    localStorage.setItem('dev-rm-sync', JSON.stringify({ updatedAt: Date.now(), uid: UID }));
    localStorage.setItem('dev-rm-account', JSON.stringify({ state: { gold: 999, mgs: [], cards: [], dex: {}, seen: [], set: { auto: false, skip: true, spd: 1 }, draft: null }, version: 3 }));
    const { sync, useAccount } = await fresh();
    await sync.syncInternals.init();
    expect(useAccount.getState().gold).toBe(999);
    expect(db.profiles[0].gold).toBe(999);
  });

  it('바뀐 내용은 2초 모아서 한 번에 올린다 (판매한 카드는 서버에서도 지움)', async () => {
    const { sync, useAccount } = await fresh();
    sync.startSync();
    await sync.syncInternals.init();
    useAccount.setState({ cards: [card('a', 'A'), card('b', 'B')] });
    useAccount.getState().addGold(10);
    expect(sync.syncInternals.pending()).toBe(true);
    expect(db.player_cards.length).toBe(0);
    await new Promise((r) => setTimeout(r, 2300));
    expect(db.player_cards.map((r) => r.id).sort()).toEqual(['a', 'b']);
    expect(db.profiles[0].gold).toBe(1510);
    useAccount.getState().sellCard('a');
    await sync.syncInternals.flush();
    expect(db.player_cards.map((r) => r.id)).toEqual(['b']);
  });

  it('서버가 멈춰도 로컬 저장으로 계속되고 상태는 오프라인', async () => {
    fake.fail = true;
    const { sync, useAccount, save } = await fresh();
    sync.startSync();
    await sync.syncInternals.init();
    expect(sync.useSync.getState().status).toBe('offline');
    useAccount.getState().addGold(5);
    expect(useAccount.getState().gold).toBe(1505);
    expect(save.readJSON<{ state: { gold: number } }>('dev-rm-account')?.state.gold).toBe(1505);
    fake.fail = false;
    await sync.syncInternals.init();
    await sync.syncInternals.flush();
    expect(db.profiles[0].gold).toBe(1505);
    expect(sync.useSync.getState().status).toBe('saved');
  });
});
