/* 저장: 브라우저 저장소 읽기·쓰기는 전부 여기서만 한다.
   - 키 이름, 버전, 옛 데이터(알파 0.6) 옮기기, 세이브 코드 */
import { SAVE_VER, START_GOLD } from '../data/balance';
import { SK } from '../data/skills';
import type { Grade, MgKey, Pos } from '../data/types';
import type { Body, Checkpoint, PlayerCard, Profile } from '../engine/types';
import { allTraits } from '../data/catalog';

export interface MgCard { id: string; k: MgKey; g: Grade }
export interface Dex {
  end: Record<string, number>; ev: Record<string, { c: number[] }>; sk: Record<string, number>; tr: Record<string, number>;
  leg: string[]; nw: string[]; skf: Record<string, string>;
}
/** lite: 연출 간소화 (컷인·슬로모션 생략) */
export interface Settings { auto: boolean; skip: boolean; spd: 0 | 1 | 2; lite: boolean }
export interface Draft { P: Profile & { pos: Pos }; B: Body | null; rolls: number; rolled: boolean; STEP: number }
export interface AccountData { gold: number; mgs: MgCard[]; cards: PlayerCard[]; dex: Dex; seen: string[]; set: Settings; draft: Draft | null }
export interface SaveData { account: AccountData; run: Checkpoint | null }

/* 개발 서버(npm run dev)는 dev- 키를 따로 쓴다 */
export const PREFIX = __DEV_PANEL__ ? 'dev-' : '';
export const KEY = { account: PREFIX + 'rm-account', run: PREFIX + 'rm-run3', legacyBackup: PREFIX + 'rm-legacy-0.6', sync: PREFIX + 'rm-sync' };

/** 로컬 데이터가 마지막으로 바뀐 시각과 서버 계정 (서버와 비교용) */
export interface SyncMeta { updatedAt: number; uid: string | null }
export const readMeta = (): SyncMeta => ({ updatedAt: 0, uid: null, ...(readJSON<SyncMeta>(KEY.sync) || {}) });
export const writeMeta = (m: SyncMeta) => writeJSON(KEY.sync, m);
const LEGACY = ['rm-ver', 'rm-gold', 'rm-mgs', 'rm-cards', 'rm-seen', 'rm-set', 'rm-dex', 'rm-run', 'rm-draft'];

export const emptyDex = (): Dex => ({ end: {}, ev: {}, sk: {}, tr: {}, leg: [], nw: [], skf: {} });
export const freshAccount = (): AccountData => ({ gold: START_GOLD, mgs: [], cards: [], dex: emptyDex(), seen: [], set: { auto: false, skip: true, spd: 1, lite: false }, draft: null });

/* ---------- 저장소 ---------- */
let ok = true;
const warnFns: (() => void)[] = [];
export const onSaveFail = (f: () => void) => warnFns.push(f);
export const storageOK = () => ok;
function fail() {
  if (ok) {
    ok = false;
    warnFns.forEach((f) => f());
  }
}
function ls(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}
export function testStorage() {
  const s = ls();
  try {
    if (!s) throw new Error('no storage');
    s.setItem(PREFIX + 'rm-test', '1');
    s.removeItem(PREFIX + 'rm-test');
    return true;
  } catch {
    ok = false;
    return false;
  }
}
export function readJSON<T>(key: string): T | null {
  const s = ls();
  if (!s) return null;
  let raw: string | null = null;
  try {
    raw = s.getItem(key);
    if (raw === null) return null;
    return JSON.parse(raw) as T;
  } catch {
    if (raw !== null) backup(key, raw);
    return null;
  }
}
export function writeJSON(key: string, v: unknown) {
  try {
    const s = ls();
    if (!s) throw new Error('no storage');
    s.setItem(key, JSON.stringify(v));
  } catch {
    fail();
  }
}
export function removeKey(key: string) {
  try {
    ls()?.removeItem(key);
  } catch {
    /* 무시 */
  }
}
function backup(key: string, raw: string) {
  try {
    const s = ls();
    s?.setItem(key + '-bak-' + Date.now(), raw);
    s?.removeItem(key);
  } catch {
    /* 무시 */
  }
}

/* ---------- 옛 데이터(알파 0.6, rm-* 키) → 새 형식 ---------- */
type Legacy = Record<string, unknown>;
function readLegacy(prefix: string): Legacy | null {
  const s = ls();
  if (!s) return null;
  const o: Legacy = {};
  let any = false;
  for (const k of LEGACY) {
    const raw = s.getItem(prefix + k);
    if (raw === null) continue;
    try {
      o[k] = JSON.parse(raw);
      any = true;
    } catch {
      /* 깨진 값은 건너뜀 */
    }
  }
  return any ? o : null;
}
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
/** 옛 키 묶음을 새 형식으로. 세이브 코드(RM2)에도 같은 함수를 쓴다 */
export function fromLegacy(o: Legacy): SaveData {
  const a = freshAccount();
  if (typeof o['rm-gold'] === 'number') a.gold = o['rm-gold'] as number;
  if (Array.isArray(o['rm-mgs'])) a.mgs = (o['rm-mgs'] as MgCard[]).filter((c) => c && typeof c.k === 'string' && typeof c.g === 'string');
  else if (o['rm-gold'] === undefined) a.mgs = [];
  if (Array.isArray(o['rm-cards']))
    a.cards = (o['rm-cards'] as PlayerCard[]).filter(Boolean).map((c) => ({
      ...c, skills: (c.skills || []).filter(Boolean), traits: c.traits || [], inc: c.inc || [],
      look: { skin: c.look?.skin ?? 2, hair: c.look?.hair ?? 0, hairC: c.look?.hairC ?? 0, jer: c.look?.jer ?? 0 }, num: typeof c.num === 'number' ? c.num : 0,
    }));
  if (Array.isArray(o['rm-seen'])) a.seen = (o['rm-seen'] as string[]).filter((x) => typeof x === 'string');
  if (isObj(o['rm-set'])) {
    const st = o['rm-set'];
    a.set = { auto: !!st.auto, skip: st.skip !== false, spd: st.spd === 0 || st.spd === 2 ? st.spd : 1, lite: !!st.lite };
  }
  if (isObj(o['rm-dex'])) {
    const d = o['rm-dex'] as Partial<Dex> & { seeded?: number };
    a.dex = { ...emptyDex(), ...d, skf: d.skf || {} };
    delete (a.dex as Partial<Dex> & { seeded?: number }).seeded;
  }
  seedDexFromCards(a);
  if (isObj(o['rm-draft'])) {
    const d = o['rm-draft'] as unknown as Draft;
    if (d.P) a.draft = { P: d.P, B: d.B || null, rolls: d.rolls ?? 3, rolled: !!d.rolled, STEP: d.STEP || 1 };
  }
  let run: Checkpoint | null = null;
  if (isObj(o['rm-run']) && typeof o['rm-run'].g === 'string') run = o['rm-run'] as unknown as Checkpoint;
  return { account: a, run };
}
/** 저장된 카드의 스킬·특성은 도감에 공개 */
function seedDexFromCards(a: AccountData) {
  const all = allTraits();
  for (const c of a.cards) {
    (c.skills || []).forEach((n) => {
      if (SK[n] && !a.dex.sk[n]) a.dex.sk[n] = 1;
    });
    (c.traits || []).forEach((n) => {
      if (all.includes(n) && !a.dex.tr[n]) a.dex.tr[n] = 1;
    });
  }
}

/** 처음 열 때 한 번: 옛 키가 있으면 옮기고, 원본은 백업 키 하나로 묶어 둔다 */
export function migrateLegacy(): void {
  const s = ls();
  if (!s) return;
  if (s.getItem(KEY.account) !== null) return;
  const old = readLegacy(PREFIX);
  if (!old) return;
  const d = fromLegacy(old);
  writeJSON(KEY.account, { state: d.account, version: SAVE_VER });
  if (d.run) writeJSON(KEY.run, { state: { run: d.run }, version: SAVE_VER });
  writeJSON(KEY.legacyBackup, old);
  for (const k of LEGACY) removeKey(PREFIX + k);
}

/** Zustand persist가 쓰는 저장소: 실패하면 경고만 띄우고 계속 진행 */
export const persistStorage = {
  getItem: (name: string) => {
    const v = readJSON<unknown>(name);
    return v === null ? null : JSON.stringify(v);
  },
  setItem: (name: string, value: string) => {
    try {
      const s = ls();
      if (!s) throw new Error('no storage');
      s.setItem(name, value);
    } catch {
      fail();
    }
  },
  removeItem: (name: string) => removeKey(name),
};

/** 계정 데이터 버전 올리기 */
export function migrateAccount(state: unknown, version: number): AccountData {
  const a = { ...freshAccount(), ...(isObj(state) ? (state as Partial<AccountData>) : {}) };
  if (version < 3) a.dex = { ...emptyDex(), ...a.dex };
  a.set = { ...freshAccount().set, ...(a.set || {}) };
  return a;
}

/* ---------- 세이브 코드: RM3.<base64>.<체크섬> ---------- */
const b64e = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const b64d = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));
const hsum = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
};
export function exportCode(d: SaveData) {
  const body = b64e(JSON.stringify({ v: SAVE_VER, d }));
  return `RM${SAVE_VER}.${body}.${hsum(body)}`;
}
/** 코드 읽기. 옛 RM2 코드도 읽는다. 잘못되면 null */
export function parseCode(t: string): SaveData | null {
  const m = String(t).trim().replace(/\s+/g, '').match(/^RM(\d+)\.([A-Za-z0-9+/=]+)\.([a-z0-9]+)$/);
  if (!m || hsum(m[2]) !== m[3]) return null;
  try {
    const o = JSON.parse(b64d(m[2])) as { v: number; d: unknown };
    if (!o || typeof o.v !== 'number' || o.v > SAVE_VER || !isObj(o.d)) return null;
    if (o.v < 3) {
      if (o.d['rm-gold'] !== undefined && typeof o.d['rm-gold'] !== 'number') return null;
      return fromLegacy(o.d);
    }
    const d = o.d as unknown as SaveData;
    if (!isObj(d.account) || typeof d.account.gold !== 'number') return null;
    return { account: migrateAccount(d.account, o.v), run: d.run || null };
  } catch {
    return null;
  }
}
