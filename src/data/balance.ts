/* 밸런스 수치: 엔진과 화면은 여기 숫자만 읽는다 */
import type { BgKey, Grade, PartialStats, Pos, Pose, StatKey, TrainKey } from './types';

export const VER = '알파 0.7';
export const SAVE_VER = 3;

/* ---------- 계정 ---------- */
export const START_GOLD = 1500;
export const PULL = 100; // 매니저 1회 채용 비용
export const RECRUIT_HINT_GOLD = 100; // 매니저 없이 시작할 때 채용을 권하는 최소 골드
export const RATE: Record<Grade, number> = { UR: 0.01, SSR: 0.05, SR: 0.1, R: 0.2, N: 0.64 };
export const GRS: Grade[] = ['UR', 'SSR', 'SR', 'R', 'N'];
export const GRI: Grade[] = ['N', 'R', 'SR', 'SSR', 'UR'];
export const RANKGOLD: Record<Grade, number> = { N: 130, R: 180, SR: 230, SSR: 320, UR: 500 };
export const PSELL: Record<Grade, number> = { N: 50, R: 80, SR: 110, SSR: 180, UR: 350 };
export const REWARD = { trait: 20, rareTrait: 40, skill: 10, rareSkill: 30 };
export const BODY_ROLLS = 3;

/* ---------- 능력치 ---------- */
export const SN: Record<StatKey, string> = { TPT: '3점슛', MID: '미들슛', INS: '골밑슛', DRB: '드리블', PAS: '패스', REB: '리바운드', DEF: '수비', ATH: '운동능력', IQ: 'BQ' };
export const SNS: Record<StatKey, string> = { TPT: '3점', MID: '미들', INS: '골밑', DRB: '드리블', PAS: '패스', REB: '리바', DEF: '수비', ATH: '운동', IQ: 'BQ' };

export interface PosDef { n: string; w: number[]; ih: number }
export const POS: Record<Pos, PosDef> = {
  PG: { n: '포인트가드', w: [0.14, 0.08, 0.04, 0.18, 0.22, 0.02, 0.1, 0.1, 0.12], ih: 178 },
  SG: { n: '슈팅가드', w: [0.2, 0.12, 0.06, 0.14, 0.1, 0.02, 0.14, 0.12, 0.1], ih: 182 },
  SF: { n: '스몰포워드', w: [0.12, 0.1, 0.1, 0.1, 0.07, 0.11, 0.16, 0.14, 0.1], ih: 186 },
  PF: { n: '파워포워드', w: [0.07, 0.1, 0.16, 0.07, 0.07, 0.16, 0.15, 0.12, 0.1], ih: 190 },
  C: { n: '센터', w: [0.04, 0.08, 0.18, 0.04, 0.08, 0.2, 0.16, 0.12, 0.1], ih: 193 },
};

/* 포지션 적성: 훈련 성장 배수 */
export const APT: Record<Pos, Record<StatKey, number>> = {
  C: { TPT: 0.7, MID: 0.85, INS: 1.1, DRB: 0.7, PAS: 0.8, REB: 1.1, DEF: 1.05, ATH: 1, IQ: 1 },
  PF: { TPT: 0.8, MID: 0.95, INS: 1.1, DRB: 0.8, PAS: 0.85, REB: 1.1, DEF: 1.05, ATH: 1, IQ: 1 },
  SF: { TPT: 1.08, MID: 1.1, INS: 1, DRB: 1.02, PAS: 1, REB: 1, DEF: 1.12, ATH: 1.12, IQ: 1.02 },
  SG: { TPT: 1.15, MID: 1.1, INS: 0.8, DRB: 1.05, PAS: 0.95, REB: 0.8, DEF: 1, ATH: 1, IQ: 1 },
  PG: { TPT: 1.05, MID: 1, INS: 0.75, DRB: 1.15, PAS: 1.15, REB: 0.75, DEF: 0.95, ATH: 1, IQ: 1.05 },
};
/* 포지션 시작 보너스 */
export const PB: Record<Pos, PartialStats> = { PG: { PAS: 6, DRB: 5, IQ: 2 }, SG: { TPT: 6, MID: 3, DRB: 2 }, SF: { MID: 2, DEF: 2, ATH: 2, TPT: 1 }, PF: { INS: 5, REB: 4, DEF: 2 }, C: { INS: 4, REB: 4, DEF: 2 } };

/* ---------- 매니저 등급 ---------- */
export interface GradeDef { c: string; bg: string; tb: number; sp: number; sk: number; rel: number; sell: number }
export const GR: Record<Grade | 'T', GradeDef> = {
  N: { c: '#5d626b', bg: '#eceef1', tb: 0, sp: 0.03, sk: 0.1, rel: 0.03, sell: 10 },
  R: { c: '#1F57D6', bg: '#e3ebff', tb: 0.03, sp: 0.12, sk: 0.18, rel: 0.06, sell: 25 },
  SR: { c: '#7a3fc0', bg: '#f0e7fb', tb: 0.06, sp: 0.24, sk: 0.28, rel: 0.1, sell: 60 },
  SSR: { c: '#9a6a00', bg: '#fff2cc', tb: 0.11, sp: 0.45, sk: 0.4, rel: 0.16, sell: 200 },
  UR: { c: '#c22a20', bg: '#ffe3e0', tb: 0.18, sp: 0.7, sk: 0.55, rel: 0.22, sell: 800 },
  T: { c: '#18806f', bg: '#e0f4ef', tb: 0, sp: 0, sk: 0, rel: 0, sell: 0 },
};
export const SKP: Record<Grade, number> = { N: 0.08, R: 0.09, SR: 0.09, SSR: 0.12, UR: 0.15 };
export const SKR: Record<Grade, number> = { N: 0.05, R: 0.1, SR: 0.2, SSR: 0.3, UR: 0.4 };
export const REST_MIN: Record<Grade, number> = { N: 2, R: 4, SR: 6, SSR: 8, UR: 12 };
export const SKMUL = 5;
export const bondB = (v: number) => (v >= 100 ? 0.06 : 0.01 + Math.floor(v / 30) * 0.01);

/* ---------- 성장 둔화 ---------- */
export const CAP = { c92: 0.03, c92r: 0.2, c96: 0.015, c96r: 0.1 };
/* 덱 최고 등급별 80 이상 / 85 이상 성장 배수 */
export const DECKTOP: Record<Grade, [number, number]> = { N: [0.2, 0.05], R: [0.6, 0.4], SR: [0.85, 0.75], SSR: [1, 1], UR: [1, 1] };
export const capBase = (v: number) => (v < 60 ? 1 : v < 70 ? 0.75 : v < 80 ? 0.5 : v < 88 ? 0.25 : 0.1);
export const CAP_REL = 0.4;

/* ---------- 훈련 ---------- */
export interface TrainDef { n: string; bg: BgKey; pose: Pose; g: PartialStats; c: number; col: string; bg2: string; r: string; dw: number }
/* 수비 훈련은 포지션마다 오르는 능력치가 다름 */
export const DEFG: Record<Pos, PartialStats> = {
  PG: { DEF: 6, ATH: 2, IQ: 2 }, SG: { DEF: 6, ATH: 2, IQ: 2 }, SF: { DEF: 6, REB: 2, ATH: 2, IQ: 1 }, PF: { DEF: 6, REB: 4, IQ: 2 }, C: { DEF: 6, REB: 4, IQ: 2 },
};
export const DEF_NAME = { guard: '외곽 수비', other: '수비·리바운드' };
export const TR: Record<TrainKey, TrainDef> = {
  three: { n: '3점슛', bg: 'gym', pose: 'shoot', g: { TPT: 7, MID: 2, IQ: 1 }, c: 18, col: '#D9352B', bg2: '#fdeceb', r: '-1.5deg', dw: -0.2 },
  mid: { n: '미들슛', bg: 'gym', pose: 'shoot', g: { MID: 7, TPT: 2, INS: 1, IQ: 1 }, c: 18, col: '#c25d12', bg2: '#fdf0e4', r: '1deg', dw: -0.2 },
  post: { n: '포스트업', bg: 'gym', pose: 'jump', g: { INS: 7, REB: 3, IQ: 2 }, c: 21, col: '#8a4a1c', bg2: '#f5ece4', r: '-.6deg', dw: 0.3 },
  drive: { n: '드리블 돌파', bg: 'gym', pose: 'dribble', g: { DRB: 7, ATH: 2, INS: 1, IQ: 1 }, c: 20, col: '#1f8a4c', bg2: '#e6f5ec', r: '1.4deg', dw: -0.2 },
  defense: { n: DEF_NAME.other, bg: 'gym', pose: 'guard', g: DEFG.C, c: 20, col: '#1F57D6', bg2: '#e6edff', r: '-1deg', dw: -0.2 },
  weight: { n: '웨이트 트레이닝', bg: 'weight', pose: 'lift', g: { ATH: 7, INS: 2, REB: 1 }, c: 23, col: '#3d4048', bg2: '#eceef1', r: '.8deg', dw: 0.8 },
  film: { n: '패스', bg: 'film', pose: 'idle', g: { PAS: 6, IQ: 4 }, c: 18, col: '#7a3fc0', bg2: '#f0e7fb', r: '-1.2deg', dw: -0.2 },
};
export const CMD_STYLE = {
  rest: { col: '#2E9E50', bg2: '#e6f5ec', r: '1.2deg' },
  out: { col: '#9a6a00', bg2: '#fff2cc', r: '-1.2deg' },
};
/* 체력별 훈련 실패 확률 [체력, 실패%] */
export const FAILPT: [number, number][] = [[80, 0], [70, 8], [60, 20], [50, 30], [40, 41], [30, 53], [20, 66], [10, 78], [0, 90]];
export const FAIL_MAX = 95;
export const GMUL = { max: 5, k: 0.7 }; // 실패할 뻔한 훈련이 성공했을 때 배수
export const TRAIN = {
  lvPer: 4, lvMax: 5, lvBonus: 0.08, triMul: 1.4, triCost: 0.5, triBond: 12, bond: 7, hypeGamble: 3, hypeGambleAt: 50, hype: 1,
  failStat: -5, failStatTough: -2, failCond: -1, injuryAt: 70, injuryP: 0.25, injuryATH: -2, stairs: 10,
  costIron: 0.8, costBurn: 1.1, hell: 1.5, messyPen: 0.92, obsPen: 0.8, sponsor: 1.05, boost: 1.5, nightATH: 0.9,
  skillBond100: 2, skillTri: 2, skillDamp: 0.15, skillDampAt: 3, effTMax: 5,
};
export const REST = { base: 35, max: 70, minCap: 60, maxCap: 90, tough: 10, night: -10, iron: 10, heavy: 10, burn: -15, forced: 30, condP: 0.2, w: 0.3, dreamP: 0.05 };
export const OUT = { sta: 10, bond: 12, warnAt: 4 };
export const BOND = { b50: 8, b100: 12, nightTalk: 10 };
export const SUPPORT = { triP: 0.04, skip: 0.35, spec: 0.7 };
export const GOAL = { up: 0.075, min: 3, mult: 2, stat: 4, bond: 10 };
export const WEEK_COND = { down: 0.15, up: 0.3 };
export const ENCOUNTER_P = 0.25;
export const ALLSTAR_P = 0.1;
export const SPECIAL_P = 0.5;
export const GUAR = { turn: 19, p: 1 };
export const TOUR_REST = 10;
export const TURNS = 24;

/* ---------- 컨디션 ---------- */
export const COND: [string, string, number][] = [['최악', '#6b4fa0', 0.8], ['부진', '#1F57D6', 0.9], ['보통', '#3d4048', 1], ['호조', '#c25d12', 1.1], ['절호조', '#D9352B', 1.2]];

/* ---------- 특성 문턱 ---------- */
export const TH = { P: 88, O: 82, ALL: 62, ATH: 95, PAS: { PG: 92, SG: 88, SF: 88, PF: 85, C: 85 } as Record<Pos, number> };
export const TRB: Record<Grade, number> = { N: 0, R: 1, SR: 2, SSR: 3, UR: 5 };
export const TRAITC = { goldBond: 60, tough: 5, miracle: 78, provoke: 2, care: 2, outStreak: 3, night: 6, scandal: 8, obsess: 10, burnout: 8, selfCare: 16, selfCareTurn: 21, messyW: 4, nightW: 8, nightOut: 2, scandalHype: -15, messyFix: 4, burnFix: 2 };

/* ---------- 대회 ---------- */
export interface Tourney { n: string; opt?: 1; big?: 1; fin?: 1; str: number }
export const TN: (Tourney | null)[] = [null, { n: '지역 리그컵', opt: 1, str: 44 }, { n: '대학 챔피언십', big: 1, str: 54 }, { n: '서머 인비테이셔널', opt: 1, str: 60 }, { n: '드래프트 쇼케이스', fin: 1, str: 66 }];
export const TOUR = {
  bq: 2, preSta: 30, afterSta: -10,
  optWin: { all: 3, hype: 10 }, optLose: { sta: -40, cond: -1 },
  bigWin: { all: 4, hype: 15 }, bigLose: { all: 1, sta: -20 },
  finMvp: { all: 4, eff: 24 }, finWin: 3, finLose: 1,
  rivalWin: 4, rivalSkillP: 0.08, skipPhobia: 2,
};

/* ---------- 경기 ---------- */
export const EXP: Record<Pos, number> = { C: 46, PF: 44, SF: 30, SG: 27, PG: 24 };
export const MATCH = { capShot: 0.15, capMate: 0.12, capStl: 2, quarters: 4, poss: 7, own: 0.5, ownTeam: 0.45 };

/* ---------- 평가·엔딩 ---------- */
export const POSADJ: Record<Pos, number> = { PG: -3, SG: 2, SF: 4, PF: 1, C: -3 };
export const SCORE = { off: 7, hype: 0.06, skill: 0.8, skillInc: 0.4, trait: 0.6, underdog: 3, hDiv: 3, hCap: 3, scandal: 3, perfDiv: 2.5, perfMin: -4, perfMax: 6 };
export const DRAFT: [number, Grade][] = [[95, 'UR'], [90, 'SSR'], [85, 'SR'], [75, 'R'], [-99, 'N']];
export const CAREER = { hypeW: 0.3, off: 0, urMin: 13, nMax: 7 };

/* ---------- 외형 ---------- */
export const SKIN = ['#f5d2b0', '#e7b48a', '#c98d5f', '#9a6440', '#6b4128'];
export const HAIRC = ['#1d1a1a', '#5a3a22', '#c9a25a', '#b8b8b8', '#d64b2e'];
export const HAIRS: [string, string][] = [['short', '짧은머리'], ['buzz', '버즈컷'], ['afro', '아프로'], ['long', '장발'], ['bald', '민머리']];
export const JER: [string, string][] = [['#D9352B', '#ffffff'], ['#1F57D6', '#ffffff'], ['#1f8a4c', '#f2c14a'], ['#F07B23', '#222428'], ['#2a2b31', '#ffffff']];
export const BODY = { hMin: 170, hMax: 200, hSd: 5.5, wSd: 6, wMin: 50, wMax: 170, plate: [[0.3, '열림', 4], [0.75, '조금 열림', 2], [1, '닫힘', 0]] as [number, string, number][], talSd: 2.5 };

export const grade = (v: number) => (v >= 90 ? 'UR' : v >= 85 ? 'SSS' : v >= 80 ? 'SS' : v >= 75 ? 'S' : v >= 70 ? 'A' : v >= 60 ? 'B' : v >= 50 ? 'C' : v >= 40 ? 'D' : v >= 30 ? 'E' : 'F');
export const GC: Record<string, string> = { UR: '#c22a20', SSS: '#9a6a00', SS: '#7a3fc0', S: '#c25d12', A: '#1F57D6', B: '#2E9E50', C: '#8a7400', D: '#5d626b', E: '#5d626b', F: '#7b8089' };
