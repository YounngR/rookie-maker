/* 엔진 실행 상태: 지금 판(G), 입출력(io), 이어하기 재생 */
import type { CmdKey } from '../data/types';
import { TR } from '../data/balance';
import type { Checkpoint, Chip, Cutin, DexRec, Game, IO, Scene } from './types';

export let G: Game = null as unknown as Game;
export const setGame = (g: Game) => {
  G = g;
};
export const hasGame = () => G !== null;

let io: IO | null = null;
export const setIO = (x: IO) => {
  io = x;
};
const IOX = (): IO => {
  if (!io) throw new Error('IO가 연결되지 않았어요');
  return io;
};

/* 개발자 패널용 스위치 (배포 빌드에서는 패널이 없어 건드릴 일이 없음) */
export const DEV = { fail: null as null | 'ok' | 'fail', legend: null as null | string, running: false };

/* ---------- 이어하기: 저장된 입력을 다시 넣으면서 화면 없이 진행 ---------- */
let RQ: (number | string)[] = [];
export let REPLAY = false;
export let CK: Checkpoint | null = null;
export function startReplay(ck: Checkpoint) {
  CK = ck;
  RQ = [...ck.log];
  REPLAY = RQ.length > 0;
}
export function setCheckpoint(ck: Checkpoint | null) {
  CK = ck;
  if (ck) IOX().checkpoint(ck);
}
function takeLog() {
  const v = RQ.shift();
  if (!RQ.length) REPLAY = false;
  return v;
}
function logIn(v: number | string) {
  if (CK && !DEV.running) {
    CK.log.push(v);
    IOX().checkpoint(CK);
  }
}
const stopReplay = () => {
  REPLAY = false;
  RQ = [];
};

/* ---------- 수치 변화 칩: 다음 대사 아래 모아서 보여준다 ---------- */
let CH: Chip[] = [];
export const chip = (t: string, dn?: boolean | number) => {
  CH.push([t, !!dn]);
};
const takeChips = (extra?: string[]): Chip[] => {
  const all: Chip[] = [...CH, ...(extra || []).map((t): Chip => [t, /-|하락/.test(t)])];
  CH = [];
  return all;
};

export function say(t: string, who = '', extra?: string[]): Promise<void> {
  if (REPLAY) {
    CH = [];
    return Promise.resolve();
  }
  return IOX().say(t, who, extra || [], takeChips(extra));
}
export async function choose(t: string, opts: string[], who = ''): Promise<number> {
  if (REPLAY) {
    CH = [];
    const v = takeLog();
    if (typeof v === 'number' && v < opts.length) return v;
    stopReplay();
  }
  const v = await IOX().choose(t, opts, who, takeChips());
  logIn(v);
  return v;
}
export const prompt = (t: string) => {
  if (!REPLAY) IOX().prompt(t);
};
export async function waitCmd(): Promise<CmdKey> {
  if (REPLAY) {
    const v = takeLog();
    if (typeof v === 'string' && (v in TR || v === 'rest' || v === 'out')) return v as CmdKey;
    stopReplay();
  }
  const k = await IOX().command();
  logIn(k);
  return k;
}
export function cutin(c: Cutin): Promise<void> {
  if (REPLAY) return Promise.resolve();
  return IOX().cutin(c);
}
export const hud = () => IOX().update();
export const record = (r: DexRec) => IOX().record(r);
export const mark = (k: string | null) => {
  if (!REPLAY) IOX().mark(k);
};
export const getIO = IOX;

export let scene: Scene = { bg: 'gym', pose: 'idle', npcs: [], zz: 0 };
export function setScene(s: Partial<Scene>) {
  scene = { bg: 'gym', pose: 'idle', npcs: [], zz: 0, ...s };
  if (io) io.scene(scene);
}
export function patchScene(s: Partial<Scene>) {
  scene = { ...scene, ...s };
  if (io) io.scene(scene);
}
