/* 진행: 새 판, 턴 루프, 이어하기, 특성·스킬 획득, 평가와 엔딩 */
import {
  CAREER, DRAFT, ENCOUNTER_P, EXP, GRS, GUAR, POS, POSADJ, RANKGOLD, REWARD, SAVE_VER, SCORE, SKR, SN, SPECIAL_P, TH, TN, TOUR_REST, TRAITC, TRB, TURNS, WEEK_COND,
} from '../data/balance';
import { BT, GROW, PEN, RARE_T, TD, limName } from '../data/traits';
import { MG } from '../data/managers';
import { LN, T, VO } from '../data/dialogue';
import { ENDS, HIDDEN } from '../data/endings';
import { LEG, LEGPOS, LEG_W, SK, SKILL_POS_W, SKSER, isBig, type Legend } from '../data/skills';
import { STATS, type Grade, type MgKey, type Pos, type StatKey } from '../data/types';
import { CK, DEV, G, REPLAY, cutin, hud, mark, prompt, record, say, setCheckpoint, setGame, setScene, startReplay, waitCmd } from './ctx';
import { clamp, freshSeed, getSeed, pick, rand, rnd, setSeed, weighted } from './rng';
import { bodyTraits, initStats, mods, ovrOf, primary, randName, statTraitName, thr } from './body';
import {
  addCond, addHype, addSta, addStat, addW, announceGoal, bondCheck, checkGoal, doOut, doRest, doTrain, fill, gOf, gainT, mainStatOf, rollSup, setGoal, sk, tdesc, tr, traits, traitsPos, vo, wireTraining, lead,
} from './training';
import { encounter, rollSpecial, runEv, specialEv, weekend } from './events';
import { tourney } from './match';
import type { Body, Checkpoint, Game, PlayerCard, Profile, RunResult } from './types';

/* ---------- 스킬 조건 ---------- */
export function condOK(n: string, g: Game) {
  const c = SK[n].c, s = g.s;
  if (c.r && !STATS.every((k) => c.r?.[k] === undefined || s[k] >= (c.r[k] as number))) return false;
  if (c.alt && !c.alt.some((o) => STATS.every((k) => o[k] === undefined || s[k] >= (o[k] as number)))) return false;
  if (c.x && !c.x(g)) return false;
  return true;
}
export function condText(n: string) {
  const c = SK[n].c, p: string[] = [];
  const line = (o: Partial<Record<StatKey, number>>) => (Object.keys(o) as StatKey[]).map((k) => `${SN[k]} ${o[k]}`).join(', ');
  if (c.r) p.push(line(c.r));
  if (c.alt) p.push(c.alt.map(line).join(' 또는 '));
  if (c.xd) p.push(c.xd);
  return p.join(' · ');
}
const serCount = (ser: string, except?: string) => G.skills.filter((x) => SK[x].s === ser && x !== except).length;
export function canLearn(n: string, src: string) {
  if (sk(n) || SK[n].auto) return false;
  const up = SK[n].up;
  if (up && !sk(up) && src !== 'legend' && src !== 'free') return false;
  if (serCount(SK[n].s, up) >= 2) return false;
  if (src in MG && G.skills.filter((x) => G.skFrom[x] === src).length >= 2) return false;
  if (n === '최후의 저항' && !isBig(G.pos)) return false;
  return true;
}
export function posWeighted(list: string[]): string | null {
  if (!list.length) return null;
  const pref = SKSER[G.pos];
  return weighted(list, list.map((n) => (pref.includes(SK[n].s) ? SKILL_POS_W : 1)));
}
/** 매니저 전문 훈련에서 배울 스킬 후보 */
export const mgCandidates = (m: MgKey) => Object.keys(SK).filter((n) => SK[n].mg.includes(m) && !SK[n].up && canLearn(n, m) && condOK(n, G));
export function pickMgSkill(m: MgKey): string | null {
  const c = mgCandidates(m);
  if (!c.length) return null;
  const rr = c.filter((n) => SK[n].rare), nn = c.filter((n) => !SK[n].rare);
  if (rr.length && rand() < SKR[gOf(m)]) return rnd(rr);
  return nn.length ? rnd(nn) : rnd(rr);
}
/** 특별 이벤트용: 조건을 무시하고 후보를 뽑는다 */
export const eventCandidates = (filter?: (n: string) => boolean) =>
  Object.keys(SK).filter((n) => !SK[n].auto && !SK[n].up && !sk(n) && serCount(SK[n].s) < 2 && (n !== '최후의 저항' || isBig(G.pos)) && (!filter || filter(n)));
export function pickLegend(): Legend {
  if (DEV.legend) {
    const l = LEG.find((x) => x.id === DEV.legend);
    DEV.legend = null;
    if (l) return l;
  }
  const left = LEG.filter((l) => !sk(l.sk));
  if (!left.length) return LEG[Math.floor(rand() * LEG.length)];
  const mine = LEGPOS[G.pos];
  return weighted(left, left.map((l) => (mine.includes(l.id) ? LEG_W.mine : LEG_W.other)));
}

export async function learn(name: string | null, src: string, opt: { kind?: string } = {}) {
  if (!name || sk(name)) return false;
  const up = SK[name].up;
  if (up && sk(up)) {
    G.skills = G.skills.map((x) => (x === up ? name : x));
    G.inc = G.inc.filter((x) => x !== up);
  } else G.skills.push(name);
  G.skFrom[name] = src;
  const incomplete = !condOK(name, G) && !(name === '딥 3점' && G.s.TPT >= 88 && src === 'legend');
  if (incomplete) G.inc.push(name);
  const m = src in MG ? MG[src as MgKey] : null;
  const how = m ? `${m.n}에게 배움` : src === 'legend' ? '전설과의 만남' : src === 'dream' ? '꿈속의 레전드' : opt.kind ? String(opt.kind).replace(' · 스킬 획득', '').replace('특별 이벤트', '특별 이벤트로 배움') : src === 'free' ? '7주차 특별 과외' : '특별 이벤트';
  record({ t: 'sk', n: name, how });
  hud();
  await cutin({
    kind: (opt.kind || (m ? `${m.n} · 스킬 획득` : '스킬 획득')) + (incomplete ? ' (미완성)' : ''), name, desc: SK[name].d + (incomplete ? T.skillHalf : ''),
    g: m ? gOf(src as MgKey) : SK[name].rare ? 'UR' : 'SSR', mgs: m ? [src as MgKey] : ['me'], id: 'sk-' + name + '-' + src,
  });
  return true;
}
/** 승급·자동 획득·미완성 완성 */
export async function checkSkills() {
  for (const n of Object.keys(SK)) {
    const up = SK[n].up;
    if (up && sk(up) && !sk(n) && condOK(n, G)) {
      G.skills = G.skills.map((x) => (x === up ? n : x));
      G.skFrom[n] = G.skFrom[up];
      record({ t: 'sk', n, how: `${up} 승급` });
      hud();
      await cutin({ kind: `${up} → 승급`, name: n, desc: SK[n].d, g: 'UR', mgs: ['me'], id: 'up-' + n });
    }
  }
  if (!sk('딥 3점') && G.s.TPT >= 97) {
    const three = G.skills.filter((x) => SK[x].s === '3점');
    if (three.length >= 2) {
      const nr = three.filter((x) => !SK[x].rare);
      const rm = nr.length ? rnd(nr) : null;
      if (rm) G.skills = G.skills.filter((x) => x !== rm);
    }
    G.skills.push('딥 3점');
    G.skFrom['딥 3점'] = 'auto';
    record({ t: 'sk', n: '딥 3점', how: '저절로 익힘' });
    hud();
    await cutin({ kind: '저절로 익힘', name: '딥 3점', desc: SK['딥 3점'].d, g: 'UR', mgs: ['me'], id: 'auto-deep' });
  }
  for (const n of [...G.inc])
    if (condOK(n, G) || (n === '딥 3점' && G.s.TPT >= 88)) {
      G.inc = G.inc.filter((x) => x !== n);
      hud();
      await cutin({ kind: '스킬 완성', name: n, desc: SK[n].d + T.skillDone, g: 'UR', mgs: ['me'], id: 'done-' + n });
    }
}

const thrG = (k: StatKey) => {
  const d = Math.max(0, ...G.deck.filter((n) => mainStatOf(MG[n].sp) === k).map((n) => TRB[gOf(n)]));
  return thr(k, G.pos) - (k === 'ATH' ? Math.min(2, d) : d);
};
export async function checkTraits() {
  const now = bodyTraits(G.b, G.pos), prev = G.bt || [];
  G.bt = now;
  for (const n of prev)
    if (!now.includes(n)) {
      hud();
      await say(T.mirror(n), '', [`${G.b.h}cm · ${G.b.w}kg`]);
    }
  for (const n of now)
    if (!prev.includes(n)) {
      record({ t: 'tr', n });
      if (!G.tseen.includes(n)) {
        G.tseen.push(n);
        hud();
        await cutin({ kind: '신체 특성', name: n, desc: BT[n].d, g: 'T', mgs: ['me'], id: 'tr-' + n });
      } else {
        hud();
        await say(T.back(n), '');
      }
    }
  for (const k of STATS) {
    const n = statTraitName(k, G.pos), t = thrG(k);
    if (G.s[k] >= t && !G.st.includes(n)) {
      G.st.push(n);
      record({ t: 'tr', n });
      hud();
      await cutin({ kind: '능력치 특성', name: n, desc: TD[n], g: 'T', mgs: ['me'], id: 'tr-' + n });
    }
    const L = limName(SN[k]);
    if (G.s[k] >= 99 && !G.st.includes(L)) {
      G.st.push(L);
      record({ t: 'tr', n: L });
      hud();
      await cutin({ kind: '승급', name: L, desc: tdesc(L), g: 'UR', mgs: ['me'], id: 'tr-lim' });
    }
  }
  if (!G.st.includes('올라운더') && STATS.every((k) => G.s[k] >= TH.ALL)) {
    G.st.push('올라운더');
    record({ t: 'tr', n: '올라운더' });
    hud();
    await cutin({ kind: '능력치 특성', name: '올라운더', desc: TD['올라운더'], g: 'T', mgs: ['me'], id: 'tr-all' });
  }
  if (G.deck.length === 3 && G.deck.every((k) => (G.bond[k] || 0) >= TRAITC.goldBond)) await gainT('황금 인맥', `매니저 3명 인연 ${TRAITC.goldBond}`, 'UR');
  if (G.fails >= TRAITC.tough && !G.gt.includes('기적의 사나이')) await gainT('오뚝이', '훈련 실패 5번');
  if (!G.gt.includes('빅마우스') && !G.gt.includes('팀 퍼스트')) {
    if (G.provoke >= TRAITC.provoke) await gainT('빅마우스', '도발 2번');
    else if (G.care >= TRAITC.care) await gainT('팀 퍼스트', '배려 2번');
  }
  if (G.cHigh && G.cLow) await gainT('기분파', '절호조와 부진을 모두 겪음');
  if (G.outStreak >= TRAITC.outStreak && !G.pen.includes('흐트러진 생활')) {
    G.messy = 0;
    addW(TRAITC.messyW);
    await gainT('흐트러진 생활', '외출 3턴 연속');
  }
  if (G.outs >= TRAITC.night && !G.pen.includes('야식 중독')) {
    addW(TRAITC.nightW);
    await gainT('야식 중독', '외출 6번');
  }
  if (G.outs >= TRAITC.scandal && !G.pen.includes('스캔들')) {
    addHype(TRAITC.scandalHype);
    await gainT('스캔들', '외출 8번');
  }
  const obs = (Object.keys(G.cnt) as (keyof typeof G.cnt)[]).find((k) => (G.cnt[k] || 0) >= TRAITC.obsess);
  if (obs && !G.pen.includes('외골수')) {
    G.obs = obs;
    await gainT('외골수', '같은 훈련 10번');
  }
  if (G.trainStreak >= TRAITC.burnout && !G.pen.includes('번아웃')) {
    G.burnRest = 0;
    await gainT('번아웃', '8턴 연속 훈련');
  }
}

/* ---------- 새 판 ---------- */
export interface NewRun { P: Profile; pos: Pos; b: Body; deck: { k: MgKey; g: Grade }[]; seenEv: string[]; seed?: number }
export function newGame(r: NewRun): Game {
  setSeed(r.seed ?? freshSeed());
  const b: Body = { ...r.b, tal: { ...r.b.tal } }, pos = r.pos;
  const g: Game = {
    P: { ...r.P, name: r.P.name || randName() }, b, pos, gr: Object.fromEntries(r.deck.map((c) => [c.k, c.g])), m: mods(b, pos), s: initStats(b, pos),
    st: [], gt: [], pen: [], tseen: bodyTraits(b, pos), bt: bodyTraits(b, pos), sta: 100, cond: 2, hype: 10, turn: 1,
    cnt: {}, effT: {}, lvb: {}, boost: {}, deck: r.deck.map((c) => c.k), bond: {}, b50: {}, b100: {}, skills: [], inc: [], skFrom: {}, sup: {}, used: [], games: [], inTour: 0, tour: 0,
    fails: 0, trainStreak: 0, outStreak: 0, outs: 0, provoke: 0, care: 0, cHigh: 0, cLow: 0, clock: 0, hell: 0, rmin: 0, rmax: 0, fadj: 0, fadjNext: 0, skipped: 0, evalB: 0, messy: 0, burnRest: 0, goals: 0,
    spec: null, seenEv: [...r.seenEv],
  };
  setGame(g);
  g.spec = rand() < SPECIAL_P ? rollSpecial() : null;
  g.deck.forEach((k) => (g.bond[k] = 0));
  return g;
}
export function checkpoint(phase: 'turn' | 'result' = 'turn') {
  const ck: Checkpoint = { v: SAVE_VER, phase, turn: G.turn, g: JSON.stringify(G), rs: getSeed(), log: [], name: G.P.name, pos: G.pos };
  setCheckpoint(ck);
}
export const week = () => Math.ceil(G.turn / 3);

export async function run(): Promise<RunResult> {
  G.bt.forEach((n) => record({ t: 'tr', n }));
  const l = lead();
  setScene({ bg: 'gym', npcs: l ? [l] : [] });
  hud();
  if (l) for (const t of VO[l].hi) await say(fill(t, {}), MG[l].n);
  else await say(T.noCoach, '');
  await say(T.intro, '', T.introTips);
  return turnLoop(false);
}
/** 저장된 체크포인트에서 이어서 */
export async function resume(ck: Checkpoint, seenEv: string[] = []): Promise<RunResult> {
  const g = JSON.parse(ck.g) as Game;
  if (!g.seenEv) g.seenEv = [...seenEv];
  setGame(g);
  setSeed(ck.rs);
  if (ck.v !== SAVE_VER) ck.log = [];
  startReplay(ck);
  setScene({ bg: 'gym' });
  hud();
  if (ck.phase === 'result') return finish();
  return turnLoop(true);
}

async function turnLoop(resumed: boolean): Promise<RunResult> {
  for (; G.turn <= TURNS; G.turn++) {
    if (!resumed) checkpoint();
    resumed = false;
    if (G.turn % 3 === 1) {
      setScene({ bg: 'dorm' });
      G.fadj = G.fadjNext || 0;
      G.fadjNext = 0;
      if (G.turn > 1) {
        const r = rand();
        if (r < WEEK_COND.down) addCond(-1);
        else if (r < WEEK_COND.up) addCond(1);
      }
      hud();
      const W = week();
      await cutin({ kind: '새로운 주', name: `${W}주차`, desc: `남은 ${TURNS + 1 - G.turn}턴 · ${W % 2 === 0 ? `이번 주 끝에 ${TN[W / 2]?.n}` : W === 8 ? '마지막 주' : '이번 주 끝에 주말'}`, g: 'W', mgs: ['me'] });
      mark(G.turn > 1 ? 'week' : null);
      await say(fill(pick(LN.week), { w: week() }), '');
      mark(null);
      setGoal();
      mark('goal');
      await announceGoal();
      mark(null);
    }
    if (G.turn === GUAR.turn && !G.skills.length && rand() < GUAR.p) {
      const cs = G.deck.flatMap((k) => mgCandidates(k).map((n): [MgKey, string] => [k, n]));
      const [k, n]: [MgKey | null, string] = cs.length ? rnd(cs) : [null, '철인'];
      setScene({ bg: 'gym', npcs: k ? [k] : [] });
      await say(k ? vo(k, 'teach') : T.guarNote, k ? MG[k].n : '');
      await learn(n, k || 'free');
    }
    if (G.forced) {
      G.forced = false;
      await doRest(true);
    } else {
      rollSup();
      setScene({ bg: 'gym' });
      hud();
      prompt(G.sup && Object.values(G.sup).some((a) => a && a.length === 3) ? T.triple : pick(T.idle));
      const k = await waitCmd();
      if (k === 'rest') await doRest();
      else if (k === 'out') await doOut();
      else {
        await doTrain(k);
        if (G.hell > 0) G.hell--;
      }
    }
    hud();
    await bondCheck();
    await checkTraits();
    await checkSkills();
    if (G.catTurn === G.turn) {
      setScene({ bg: 'city' });
      addStat(mainK(), 6);
      hud();
      await say(T.cat, '');
    }
    if (G.spec && G.spec.turn === G.turn && !G.inTour) await specialEv(G.spec.id);
    if (G.turn % 6 === 0) {
      await tourney(G.turn / 6);
      if (G.turn < TURNS) {
        addSta(TOUR_REST);
        hud();
        await say(pick(T.afterTour), '');
      }
    } else if (rand() < ENCOUNTER_P) await encounter();
    if (G.turn % 3 === 0) await checkGoal();
    if (G.turn % 6 === 3) await weekend();
    if (G.turn === TRAITC.selfCareTurn && G.fails === 0 && Object.values(G.effT).reduce((a, b) => a + (b || 0), 0) >= TRAITC.selfCare) await gainT('철저한 자기관리', '7주차까지 실패 없이 훈련 16번');
    await checkTraits();
    await checkSkills();
  }
  G.turn = TURNS + 1;
  checkpoint('result');
  return finish();
}

/* ---------- 평가 ---------- */
export const mainK = () => primary(G.pos).sort((a, b) => G.s[b] - G.s[a])[0];
export const top2 = () => primary(G.pos).sort((a, b) => G.s[b] - G.s[a]).slice(0, 2);
export const hiK = () => [...STATS].sort((a, b) => G.s[b] - G.s[a])[0];
export const loK = () => [...STATS].sort((a, b) => G.s[a] - G.s[b])[0];
export const ovr = () => ovrOf(G.s, G.pos);
export const isRare = (n: string) => (SK[n] ? SK[n].rare : RARE_T.has(n) || n.endsWith('한계 돌파'));

export function evalScore(perf = 0) {
  const pos = POS[G.pos];
  return (
    Math.round(
      (ovr() + perf + G.hype * SCORE.hype + G.skills.reduce((a, n) => a + (G.inc.includes(n) ? SCORE.skillInc : SCORE.skill), 0) + traitsPos().length * SCORE.trait +
        (tr('언더독') ? SCORE.underdog : 0) + clamp((G.b.h - pos.ih) / SCORE.hDiv, -SCORE.hCap, SCORE.hCap) + SCORE.off + (POSADJ[G.pos] || 0) + (G.evalB || 0) - (G.pen.includes('스캔들') ? SCORE.scandal : 0)) * 10,
    ) / 10
  );
}
export function careerOf(score: number, rank: Grade): [number, number] {
  const cs = score * (1 - CAREER.hypeW) + G.hype * CAREER.hypeW + CAREER.off;
  const gi = GRS.indexOf(rank);
  const top = [...STATS].sort((a, b) => G.s[b] - G.s[a])[0];
  if (gi <= 1 && G.hype < HIDDEN.ssrLowHype) return [16, cs];
  if (gi >= 3 && G.hype >= HIDDEN.rHighHype) return [17, cs];
  if (G.pen.includes('스캔들') && G.hype >= HIDDEN.scandalHype) return [18, cs];
  if (top === 'IQ' && gi >= 3) return [19, cs];
  let t = 1;
  for (const e of ENDS) if (e[0] <= 15 && cs >= e[1]) t = e[0];
  if (rank === 'UR') t = Math.max(CAREER.urMin, t);
  if (rank === 'N') t = Math.min(CAREER.nMax, t);
  return [t, cs];
}
const today = () => {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
};
/** 결과 계산. 카드와 보상은 저장소가 한 번만 반영한다 */
export function finish(): RunResult {
  const last = G.games[G.games.length - 1], perf = last ? clamp((last.eff - EXP[G.pos]) / SCORE.perfDiv, SCORE.perfMin, SCORE.perfMax) : 0;
  const score = evalScore(perf), d0 = DRAFT.find((x) => score >= x[0]) || DRAFT[DRAFT.length - 1], [eid, cs] = careerOf(score, d0[1]), E0 = ENDS[eid - 1];
  G.score = score;
  G.end = eid;
  G.cs = cs;
  if (G.num === undefined) G.num = Math.floor(rand() * 100);
  const card: PlayerCard = {
    id: getSeed().toString(36) + '-' + G.num, name: G.P.name, num: G.num, pos: G.pos, h: G.b.h, w: G.b.w, stats: { ...G.s }, skills: [...G.skills], traits: traits(), inc: [...G.inc],
    ovr: ovr(), rank: d0[1], draft: E0[2], end: eid, look: { skin: G.P.skin, hair: G.P.hair, hairC: G.P.hairC, jer: G.P.jer }, created: today(),
  };
  const sorted = [...STATS].sort((a, b) => G.s[b] - G.s[a]);
  const tl = traitsPos(), nr = tl.filter(isRare).length, rs = G.skills.filter(isRare).length;
  const reward = ([[`${d0[1]} 등급 카드`, RANKGOLD[d0[1]]], [`특성 ${tl.length}개`, tl.length * REWARD.trait], [`희귀 특성 ${nr}개`, nr * REWARD.rareTrait], [`스킬 ${G.skills.length}개`, G.skills.length * REWARD.skill], [`희귀 스킬 ${rs}개`, rs * REWARD.rareSkill]] as [string, number][]).filter((x) => x[1]);
  G.done = 1;
  hud();
  return { card, ending: eid, score, cs, ovr: ovr(), reward, gold: reward.reduce((a, x) => a + x[1], 0), top: sorted[0], weak: sorted[8] };
}

wireTraining(learn, pickMgSkill, async () => {
  if (!G.used.includes('dream')) await runEv('dream');
});
export const isReplay = () => REPLAY;
export const currentCheckpoint = () => CK;
export { PEN, GROW };
