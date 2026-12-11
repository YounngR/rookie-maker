import type { BgKey, CmdKey, Grade, MgKey, Pos, Pose, StatKey, Stats, TrainKey } from '../data/types';
import type { Tourney } from '../data/balance';

export interface Profile { name: string; skin: number; hair: number; hairC: number; jer: number }
export interface Body { h: number; w: number; h0: number; plate: string; grow: number; tal: Stats }
export interface Mods { g: Stats; tr: string[]; tank: number; hf: number; wf: number }
export type NumMap = Partial<Record<string, number>>;

export interface Highlight { t: string; make: number | boolean; skill: string | null; ankle?: boolean }
export interface MatchEvent { txt: string; me: number | boolean | undefined; hl: Highlight | null | undefined; a: number; b: number; s: number[] }
export interface MatchStats { pts: number; reb: number; ast: number; stl: number; blk: number; tov: number; fgm: number; fga: number; tpm: number; tpa: number; fta: number; ftm: number; pf: number; chg: number; sa: number }
export interface MatchResult { ev: MatchEvent[]; st: MatchStats; us: number; op: number; win: boolean; eff: number; mvp: boolean; out: boolean; sf: number; mu: string }
export interface GameRecord extends MatchResult { n: string }

export interface Goal { k: TrainKey; stat: StatKey; n: number; start: number }

/** 육성 한 판의 모든 상태. JSON으로 그대로 저장된다 */
export interface Game {
  P: Profile; b: Body; pos: Pos; gr: Partial<Record<MgKey, Grade>>; m: Mods; s: Stats;
  st: string[]; gt: string[]; pen: string[]; tseen: string[]; bt: string[];
  sta: number; cond: number; hype: number; turn: number;
  cnt: Partial<Record<TrainKey, number>>; effT: Partial<Record<TrainKey, number>>; lvb: Partial<Record<TrainKey, number>>; boost: Partial<Record<TrainKey, number>>;
  deck: MgKey[]; bond: NumMap; b50: NumMap; b100: NumMap;
  skills: string[]; inc: string[]; skFrom: Record<string, string>;
  sup: Partial<Record<TrainKey, MgKey[]>>; used: string[]; games: GameRecord[]; inTour: number; tour: number;
  fails: number; trainStreak: number; outStreak: number; outs: number; provoke: number; care: number; cHigh: number; cLow: number;
  clock: number; hell: number; rmin: number; rmax: number; fadj: number; fadjNext: number; skipped: number; evalB: number; messy: number; burnRest: number; goals: number;
  spec: { id: string; turn: number } | null;
  /** 시작할 때 도감에 있던 이벤트 (처음 보는 이벤트 우선 추첨용) */
  seenEv: string[];
  goal?: Goal | null; obs?: TrainKey; stairs?: boolean; forced?: boolean; sponsor?: number; socks?: number; rival?: number; catTurn?: number; zz?: number;
  num?: number; score?: number; end?: number; cs?: number; done?: number;
}

export interface Scene { bg: BgKey; pose: Pose; npcs: MgKey[]; npose?: Pose; zz?: number }
export type CutGrade = Grade | 'T' | 'P' | 'W' | 'Q';
export interface Cutin { kind: string; name: string; desc: string; g: CutGrade; mgs: (MgKey | 'me')[]; id?: string }
export type Chip = [text: string, down: boolean];

/** 도감·계정에 남길 기록 (엔진은 저장소를 모른다) */
export type DexRec =
  | { t: 'sk'; n: string; how?: string }
  | { t: 'tr'; n: string }
  | { t: 'ev'; n: string }
  | { t: 'evOpt'; n: string; i: number }
  | { t: 'leg'; n: string };

export interface Checkpoint { v: number; phase: 'turn' | 'result'; turn: number; g: string; rs: number; log: (number | string)[]; name: string; pos: Pos }

export interface PlayerCard {
  id: string; name: string; num: number; pos: Pos; h: number; w: number; stats: Stats; skills: string[]; traits: string[]; inc: string[];
  ovr: number; rank: Grade; draft: string; end: number; look: { skin: number; hair: number; hairC: number; jer: number }; created: string;
}
export interface RunResult { card: PlayerCard; ending: number; score: number; cs: number; ovr: number; reward: [string, number][]; gold: number; top: StatKey; weak: StatKey }

/** 화면(또는 봇)이 엔진에 꽂아 주는 입출력 */
export interface IO {
  say(text: string, who: string, extra: string[], chips: Chip[]): Promise<void>;
  choose(text: string, opts: string[], who: string, chips: Chip[]): Promise<number>;
  prompt(text: string): void;
  command(): Promise<CmdKey>;
  cutin(c: Cutin): Promise<void>;
  match(r: MatchResult, t: Tourney): Promise<void>;
  scene(s: Scene): void;
  update(): void;
  record(r: DexRec): void;
  /** 본 장면 표시 (빠르게 넘기기용). null이면 해제 */
  mark(key: string | null): void;
  checkpoint(ck: Checkpoint): void;
}
