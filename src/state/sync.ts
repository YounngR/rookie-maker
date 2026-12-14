/* 서버 동기화: localStorage에 먼저 저장하고, 서버에는 2초 모아서 올린다.
   서버가 없거나 실패해도 게임은 localStorage로 계속 돈다. */
import { create } from 'zustand';
import { SAVE_VER } from '../data/balance';
import type { Grade, MgKey } from '../data/types';
import type { Checkpoint, PlayerCard } from '../engine/types';
import { useAccount } from '../store/accountStore';
import { useGame } from '../store/gameStore';
import { emptyDex, freshAccount, readMeta, writeMeta, type AccountData, type Dex, type Draft, type Settings } from './save';
import { ensureUser, supabase } from './supabase';

export type SyncStatus = 'local' | 'saved' | 'saving' | 'offline';
export const useSync = create<{ status: SyncStatus; uid: string | null; anon: boolean }>(() => ({ status: supabase ? 'saving' : 'local', uid: null, anon: true }));

const DELAY = 2000, RETRY = 30000;
let uid: string | null = null;
let ready = false; // 처음 비교가 끝났는지
let applying = false; // 서버 데이터를 로컬에 넣는 중이면 변경으로 치지 않음
let timer: ReturnType<typeof setTimeout> | null = null;
let busy = false, again = false;
/** 서버에 마지막으로 올린 카드 (바뀐 것만 다시 올리려고) */
let sentP = new Map<string, string>(), sentM = new Map<string, string>();

const status = (s: SyncStatus) => useSync.setState({ status: s });
const iso = (ms: number) => new Date(ms || Date.now()).toISOString();

function snapshot(): { a: AccountData; run: Checkpoint | null } {
  const s = useAccount.getState();
  return { a: { gold: s.gold, mgs: s.mgs, cards: s.cards, dex: s.dex, seen: s.seen, set: s.set, draft: s.draft }, run: useGame.getState().run };
}

/* ---------- 올리기 ---------- */
async function upload() {
  if (!supabase || !uid) return;
  if (busy) {
    again = true;
    return;
  }
  busy = true;
  status('saving');
  try {
    const { a, run } = snapshot(), t = iso(readMeta().updatedAt), now = Date.now();
    const r1 = await supabase.from('profiles').upsert({ user_id: uid, gold: a.gold, settings: { set: a.set, draft: a.draft }, updated_at: t });
    if (r1.error) throw r1.error;
    const r2 = await supabase.from('saves').upsert({ user_id: uid, run, codex: { dex: a.dex, seen: a.seen }, version: SAVE_VER, updated_at: t });
    if (r2.error) throw r2.error;
    /* 선수 카드: 새 카드는 순서 유지용 created_at과 함께, 바뀐 카드는 내용만 */
    const pNew: object[] = [], pChg: object[] = [], pIds = new Set<string>();
    a.cards.forEach((c, i) => {
      const j = JSON.stringify(c);
      pIds.add(c.id);
      if (!sentP.has(c.id)) pNew.push({ id: c.id, user_id: uid, data: c, grade: c.rank, created_at: iso(now - i) });
      else if (sentP.get(c.id) !== j) pChg.push({ id: c.id, user_id: uid, data: c, grade: c.rank });
    });
    const pDel = [...sentP.keys()].filter((id) => !pIds.has(id));
    for (const rows of [pNew, pChg]) if (rows.length) { const r = await supabase.from('player_cards').upsert(rows); if (r.error) throw r.error; }
    if (pDel.length) { const r = await supabase.from('player_cards').delete().eq('user_id', uid).in('id', pDel); if (r.error) throw r.error; }
    const mNew: object[] = [], mIds = new Set<string>();
    a.mgs.forEach((c, i) => {
      mIds.add(c.id);
      if (!sentM.has(c.id)) mNew.push({ id: c.id, user_id: uid, manager: c.k, grade: c.g, created_at: iso(now + i) });
    });
    const mDel = [...sentM.keys()].filter((id) => !mIds.has(id));
    if (mNew.length) { const r = await supabase.from('manager_cards').upsert(mNew); if (r.error) throw r.error; }
    if (mDel.length) { const r = await supabase.from('manager_cards').delete().eq('user_id', uid).in('id', mDel); if (r.error) throw r.error; }
    sentP = new Map(a.cards.map((c) => [c.id, JSON.stringify(c)]));
    sentM = new Map(a.mgs.map((c) => [c.id, c.k + c.g]));
    status('saved');
  } catch (e) {
    console.warn('서버 저장 실패', e);
    status('offline');
    schedule(RETRY);
  } finally {
    busy = false;
    if (again) {
      again = false;
      schedule(DELAY);
    }
  }
}
function schedule(ms = DELAY) {
  if (!supabase) return;
  if (timer) return; // 이미 예약됨: 그 사이 바뀐 것도 같이 올라간다
  timer = setTimeout(() => {
    timer = null;
    if (!ready) void init();
    else void upload();
  }, ms);
}
function changed() {
  if (applying) return;
  writeMeta({ ...readMeta(), updatedAt: Date.now() });
  if (ready) {
    if (useSync.getState().status === 'saved') status('saving');
    schedule();
  }
}

/* ---------- 받기 ---------- */
interface ServerData { a: AccountData; run: Checkpoint | null; at: number }
async function download(): Promise<ServerData | null> {
  if (!supabase || !uid) return null;
  const [p, s, pc, mc] = await Promise.all([
    supabase.from('profiles').select('gold,settings,updated_at').eq('user_id', uid).maybeSingle(),
    supabase.from('saves').select('run,codex,version,updated_at').eq('user_id', uid).maybeSingle(),
    supabase.from('player_cards').select('id,data').eq('user_id', uid).order('created_at', { ascending: false }),
    supabase.from('manager_cards').select('id,manager,grade').eq('user_id', uid).order('created_at', { ascending: true }),
  ]);
  for (const r of [p, s, pc, mc]) if (r.error) throw r.error;
  if (!p.data || !s.data) return null;
  const st = (p.data.settings || {}) as { set?: Settings; draft?: Draft | null }, cx = (s.data.codex || {}) as { dex?: Dex; seen?: string[] };
  const a: AccountData = {
    ...freshAccount(),
    gold: p.data.gold,
    set: { ...freshAccount().set, ...(st.set || {}) },
    draft: st.draft || null,
    dex: { ...emptyDex(), ...(cx.dex || {}) },
    seen: cx.seen || [],
    cards: (pc.data || []).map((r) => r.data as PlayerCard),
    mgs: (mc.data || []).map((r) => ({ id: r.id as string, k: r.manager as MgKey, g: r.grade as Grade })),
  };
  return { a, run: (s.data.run as Checkpoint | null) || null, at: Math.max(Date.parse(p.data.updated_at), Date.parse(s.data.updated_at)) };
}

/* ---------- 시작: 익명 로그인 → 서버와 로컬 중 최신 것 쓰기 ---------- */
let starting: Promise<void> | null = null;
async function init() {
  if (!supabase || ready) return;
  if (starting) return starting;
  starting = (async () => {
    try {
      uid = await ensureUser();
      const { data } = await supabase.auth.getUser();
      useSync.setState({ uid, anon: data.user?.is_anonymous ?? true });
      const meta = readMeta(), sv = await download();
      const playing = useGame.getState().screen === 'game';
      /* 다른 계정으로 로그인했으면 이 기기의 데이터는 그 계정 것이 아니다: 서버 것을 쓴다 */
      const switched = !!meta.uid && meta.uid !== uid;
      if (switched && !sv) {
        applying = true;
        useAccount.getState().replaceAll(freshAccount());
        useGame.setState({ run: null });
        applying = false;
        writeMeta({ updatedAt: Date.now(), uid });
        sentP = new Map();
        sentM = new Map();
        ready = true;
        await upload();
      } else if (sv && (switched || sv.at > meta.updatedAt) && (!playing || switched)) {
        /* 서버가 더 최신: 로컬을 서버 내용으로 */
        applying = true;
        useAccount.getState().replaceAll(sv.a);
        useGame.setState({ run: sv.run });
        applying = false;
        writeMeta({ updatedAt: sv.at, uid });
        sentP = new Map(sv.a.cards.map((c) => [c.id, JSON.stringify(c)]));
        sentM = new Map(sv.a.mgs.map((c) => [c.id, c.k + c.g]));
        ready = true;
        status('saved');
      } else {
        /* 로컬이 더 최신이거나 서버에 아직 없음(기존 유저 첫 업로드): 로컬을 올린다 */
        if (sv) {
          sentP = new Map(sv.a.cards.map((c) => [c.id, JSON.stringify(c)]));
          sentM = new Map(sv.a.mgs.map((c) => [c.id, c.k + c.g]));
        }
        if (!meta.updatedAt || !sv) writeMeta({ updatedAt: Math.max(meta.updatedAt, Date.now()), uid });
        else writeMeta({ ...meta, uid });
        ready = true;
        await upload();
      }
    } catch (e) {
      console.warn('서버 연결 실패, 이 기기에만 저장합니다', e);
      status('offline');
      schedule(RETRY);
    } finally {
      starting = null;
    }
  })();
  return starting;
}

/** 계정이 바뀌기 전에 남은 저장을 올리고 동기화 상태를 비운다 (로그아웃·다른 계정 로그인) */
export async function stopSync(clearLocal: boolean) {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  if (ready && uid) {
    try {
      await upload();
    } catch {
      /* 실패해도 진행 */
    }
  }
  ready = false;
  uid = null;
  sentP = new Map();
  sentM = new Map();
  if (clearLocal) {
    applying = true;
    useAccount.getState().replaceAll(freshAccount());
    useGame.getState().quit();
    useGame.setState({ run: null });
    applying = false;
    writeMeta({ updatedAt: 0, uid: null });
  }
  useSync.setState({ uid: null, anon: true, status: supabase ? 'saving' : 'local' });
}
/** 로그인 뒤 다시 시작: 이 계정의 서버 데이터를 불러온다 */
export function restartSync() {
  if (!started) startSync();
  else void init();
}

let started = false;
export function startSync() {
  if (started) return;
  started = true;
  let last = snapshot();
  useAccount.subscribe((s) => {
    const a = last.a;
    if (s.gold !== a.gold || s.mgs !== a.mgs || s.cards !== a.cards || s.dex !== a.dex || s.seen !== a.seen || s.set !== a.set || s.draft !== a.draft) {
      last = snapshot();
      changed();
    }
  });
  useGame.subscribe((s) => {
    if (s.run !== last.run) {
      last = snapshot();
      changed();
    }
  });
  if (!supabase) return;
  window.addEventListener('online', () => schedule(0));
  window.addEventListener('offline', () => status('offline'));
  /* 창을 닫기 전에 남은 것을 바로 올려 본다 */
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && timer && ready) {
      clearTimeout(timer);
      timer = null;
      void upload();
    }
  });
  void init();
}

/** 테스트용: 처음 비교와 즉시 올리기 */
export const syncInternals = {
  init,
  flush: async () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    await upload();
  },
  pending: () => !!timer,
};
