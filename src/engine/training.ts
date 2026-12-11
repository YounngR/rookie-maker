/* 훈련·휴식·외출, 능력치 변화, 훈련 계산 */
import {
  APT, BOND, CAP, CAP_REL, COND, DECKTOP, DEFG, DEF_NAME, FAILPT, FAIL_MAX, GMUL, GOAL, GR, GRI, OUT, REST, REST_MIN, SKMUL, SKP, SN, SUPPORT, TR, TRAIN, TRAITC, bondB, capBase,
} from '../data/balance';
import { BT, PEN, TD, LIMIT_DESC, STT, limName } from '../data/traits';
import { MG } from '../data/managers';
import { LN, T, VO, type Voice } from '../data/dialogue';
import { SK } from '../data/skills';
import { STATS, TRAININGS, type Grade, type MgKey, type PartialStats, type StatKey, type TrainKey } from '../data/types';
import { G, DEV, chip, choose, cutin, hud, say, setScene, patchScene, scene, record } from './ctx';
import { clamp, pick, rand, rnd, sround } from './rng';
import { bodyTraits, mods, primary } from './body';
import type { Stats } from '../data/types';

/* ---------- 조회 ---------- */
export const gOf = (k: MgKey): Grade => G.gr[k] || 'N';
/** 오르는 능력치 (적힌 순서 그대로: 첫 번째가 그 훈련의 주 능력치) */
export const statsOf = (g: PartialStats) => (Object.keys(g) as StatKey[]).filter((k) => STATS.includes(k) && g[k] !== undefined);
export const trGain = (k: TrainKey): PartialStats => (k === 'defense' ? DEFG[G ? G.pos : 'C'] : TR[k].g);
export const trName = (k: TrainKey) => (k === 'defense' ? (G && (G.pos === 'PG' || G.pos === 'SG') ? DEF_NAME.guard : DEF_NAME.other) : TR[k].n);
export const mainStatOf = (k: TrainKey): StatKey => statsOf(trGain(k))[0];
export const deckTop = () => (G && G.deck.length ? G.deck.reduce((a, k) => Math.max(a, GRI.indexOf(G.gr[k] || 'N')), 0) : 0);
export const deckF = (v: number) => (v >= 85 ? DECKTOP[GRI[deckTop()]][1] : v >= 80 ? DECKTOP[GRI[deckTop()]][0] : 1);
export const capF0 = (v: number, rel = 0) => {
  if (v >= 96) return CAP.c96 + rel * CAP.c96r;
  if (v >= 92) return CAP.c92 + rel * CAP.c92r;
  const f = capBase(v);
  return f + (1 - f) * rel * CAP_REL;
};
export const capF = (v: number, rel = 0) => deckF(v) * capF0(v, rel);

export const sk = (n: string) => !!G && G.skills.includes(n);
/** 보유 판단: 미완성 스킬은 효과 절반 */
export const sv = (n: string) => (G && G.skills.includes(n) ? (G.inc.includes(n) ? 0.5 : 1) : 0);
export const tr = (n: string) => !!G && (G.st.includes(n) || G.gt.includes(n) || G.pen.includes(n) || bodyTraits(G.b, G.pos).includes(n));
const statOfT = (n: string) => STATS.find((k) => STT[k].includes(n));
/** 특성 목록: 한계 돌파는 같은 능력치 특성을 대체해서 보이고, 외출 페널티는 마지막 단계만 보인다 */
export function traits(): string[] {
  if (!G) return [];
  const lim = G.st.filter((n) => n.endsWith('한계 돌파'));
  const st = G.st.filter((n) => {
    const k = statOfT(n);
    return !k || !lim.includes(limName(SN[k]));
  });
  const chain = ['스캔들', '야식 중독', '흐트러진 생활'], top = chain.find((n) => G.pen.includes(n));
  return [...bodyTraits(G.b, G.pos), ...st, ...G.gt, ...G.pen.filter((n) => !chain.includes(n) || n === top)];
}
export const traitsPos = () => traits().filter((n) => !PEN.includes(n));
export const tdesc = (n: string) => (BT[n] ? BT[n].d : TD[n] || (n.endsWith('한계 돌파') ? LIMIT_DESC : ''));

/* ---------- 실패 확률 ---------- */
export function failBase(sta: number) {
  if (sta >= FAILPT[0][0]) return 0;
  for (let i = 1; i < FAILPT.length; i++) {
    const [s1, f1] = FAILPT[i - 1], [s0, f0] = FAILPT[i];
    if (sta >= s0) return f0 + ((f1 - f0) * (sta - s0)) / (s1 - s0);
  }
  return FAILPT[FAILPT.length - 1][1];
}
export const failOf = (tri?: boolean) => {
  let f = failBase(G.sta);
  if (f > 0 || G.fadj > 0) f += (G.fadj || 0) + (G.stairs ? TRAIN.stairs : 0);
  f = clamp(Math.round(f), 0, FAIL_MAX);
  return tri ? Math.round(f / 2) : f;
};
export const gmul = (fr: number) => (fr ? Math.min(GMUL.max, (1 + (GMUL.k * fr) / 100) / (1 - fr / 100)) : 1);
export const condMul = () => {
  const c = COND[G.cond][2];
  return tr('기분파') && (G.cond === 4 || G.cond <= 1) ? 1 + (c - 1) * 2 : c;
};

/* ---------- 수치 변화 ---------- */
export function addStat(k: StatKey, v: number, q?: boolean | number, raw?: boolean | number) {
  if (v > 0 && !raw) v = sround(v * capF(G.s[k]));
  const o = G.s[k];
  G.s[k] = clamp(o + v, 1, 99);
  const d = G.s[k] - o;
  if (d && !q) chip(`${SN[k]} ${d > 0 ? '+' : ''}${d}`, d < 0);
  return d;
}
export const addAll = (v: number) => {
  STATS.forEach((k) => addStat(k, v, 1));
  chip(`전 능력치 ${v > 0 ? '+' : ''}${v}`, v < 0);
};
export const addSta = (v: number, q?: boolean | number) => {
  const o = G.sta;
  G.sta = clamp(G.sta + v, 0, 100);
  const d = Math.round(G.sta - o);
  if (d && !q) chip(`체력 ${d > 0 ? '+' : ''}${d}`, d < 0);
};
export const addCond = (v: number, q?: boolean | number) => {
  const o = G.cond;
  G.cond = clamp(G.cond + v, 0, 4);
  if (G.cond === 4) G.cHigh = 1;
  if (G.cond <= 1) G.cLow = 1;
  if (G.cond !== o && !q) chip(`컨디션 ${COND[G.cond][0]}`, G.cond < o);
};
export const addBond = (k: MgKey, v: number, q?: boolean | number) => {
  if (!G.deck.includes(k)) return;
  const o = G.bond[k] || 0;
  G.bond[k] = clamp(o + v, 0, 100);
  if (G.bond[k] !== o && !q) chip(`${MG[k].n} 인연 ${v > 0 ? '+' : ''}${(G.bond[k] as number) - o}`, v < 0);
};
export const addHype = (v: number, q?: boolean | number) => {
  const o = G.hype;
  G.hype = clamp(G.hype + v, 0, 100);
  if (G.hype !== o && !q) chip(`주목도 ${v > 0 ? '+' : ''}${G.hype - o}`, v < 0);
};
export const addW = (v: number, q?: boolean | number) => {
  G.b.w = Math.round((G.b.w + v) * 10) / 10;
  G.m = mods(G.b, G.pos);
  if (!q && Math.abs(v) >= 1) chip(`체중 ${v > 0 ? '+' : ''}${v}kg`);
};
export const allBond = (v: number) => G.deck.forEach((k) => addBond(k, v));
export function growBody() {
  G.b.w = Math.round(G.b.w * 10) / 10;
  G.m = mods(G.b, G.pos);
}
export const lvOf = (k: TrainKey) => Math.min(TRAIN.lvMax, 1 + Math.floor((G.cnt[k] || 0) / TRAIN.lvPer) + (G.lvb[k] || 0));
export const costOf = (k: TrainKey) => Math.round(TR[k].c * G.m.tank * (sk('철인') ? TRAIN.costIron : 1) * (tr('번아웃') ? TRAIN.costBurn : 1) * (G.hell > 0 ? TRAIN.hell : 1));

/** 훈련 예상치. exact면 소수점 그대로 (실제 훈련은 확률 반올림) */
export function calc(k: TrainKey, noGamble?: boolean, exact?: boolean): PartialStats {
  const g0 = trGain(k), sup = G.sup[k] || [], tri = sup.length === 3, fr = noGamble ? 0 : failOf(tri);
  let b = 0, rel = 0;
  for (const n of sup) {
    const g = GR[gOf(n)], spec = MG[n].sp === k;
    b += (spec ? g.sp : g.tb) + bondB(G.bond[n] || 0);
    if (spec) rel = Math.max(rel, g.rel);
  }
  const pen = (tr('흐트러진 생활') ? TRAIN.messyPen : 1) * (tr('외골수') && G.obs === k ? TRAIN.obsPen : 1) * (G.sponsor ? TRAIN.sponsor : 1) * (G.hell > 0 ? TRAIN.hell : 1) * (G.boost[k] ? TRAIN.boost : 1);
  const m = (1 + TRAIN.lvBonus * (lvOf(k) - 1)) * condMul() * (1 + b) * (tri ? TRAIN.triMul : 1) * gmul(fr) * pen, o: PartialStats = {};
  for (const s of statsOf(g0)) {
    const v = (g0[s] as number) * m * G.m.g[s] * APT[G.pos][s] * (s === 'ATH' && tr('야식 중독') ? TRAIN.nightATH : 1) * capF(G.s[s], rel);
    o[s] = exact ? v : Math.max(G.s[s] >= 99 ? 0 : 1, Math.round(v));
  }
  return o;
}

/* ---------- 대사 ---------- */
export const fill = (t: string, o: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (_, k: string) => (o[k] !== undefined ? String(o[k]) : ''));
export const vo = (k: MgKey, key: keyof Voice, o?: Record<string, string | number>) => {
  const v = VO[k] && VO[k][key];
  if (!v) return '';
  return fill(Array.isArray(v) ? pick(v) : v, o || {});
};
export const lead = (): MgKey | null => (G.deck.length ? G.deck[0] : null);
export const nameOf = (k: MgKey | null) => (k ? MG[k].n : '코치');

/* ---------- 특성 획득·해제 (훈련 중에도 쓰임) ---------- */
export async function gainT(n: string, _why: string, g?: 'UR' | 'T' | 'P') {
  if (G.gt.includes(n) || G.pen.includes(n)) return;
  (PEN.includes(n) ? G.pen : G.gt).push(n);
  record({ t: 'tr', n });
  hud();
  await cutin({ kind: PEN.includes(n) ? '페널티 특성' : '육성 특성', name: n, desc: tdesc(n), g: g || (PEN.includes(n) ? 'P' : 'T'), mgs: ['me'], id: 'tr-' + n });
}
export async function loseT(n: string, why: string) {
  if (!G.pen.includes(n) && !G.gt.includes(n)) return;
  G.pen = G.pen.filter((x) => x !== n);
  G.gt = G.gt.filter((x) => x !== n);
  hud();
  await say(why, '');
}

/* ---------- 스킬 후보 (훈련·외출에서 전수) ---------- */
export const mgSkillList = (k: MgKey) => Object.keys(SK).filter((n) => SK[n].mg.includes(k));

/* ---------- 행동 ---------- */
export function skillChance(n: MgKey, tri: boolean) {
  return SKP[gOf(n)] * SKMUL * ((G.bond[n] || 0) >= 100 ? TRAIN.skillBond100 : 1) * (tri ? TRAIN.skillTri : 1) * skDamp();
}
export const skDamp = () => (G.skills.length >= TRAIN.skillDampAt ? TRAIN.skillDamp : 1);

type LearnFn = (name: string, src: string, opt?: { kind?: string }) => Promise<boolean>;
type PickFn = (m: MgKey) => string | null;
let learnHook: LearnFn = async () => false;
let pickHook: PickFn = () => null;
let dreamHook: () => Promise<void> = async () => {};
/** progression·events가 연결해 준다 (순환 참조 방지) */
export const wireTraining = (l: LearnFn, p: PickFn, dream: () => Promise<void>) => {
  learnHook = l;
  pickHook = p;
  dreamHook = dream;
};

export async function doTrain(k: TrainKey) {
  const Tk = TR[k], sup = G.sup[k] || [], tri = sup.length === 3;
  const fr = failOf(tri);
  const cost = Math.round(costOf(k) * (tri ? TRAIN.triCost : 1)), lv0 = lvOf(k);
  setScene({ bg: Tk.bg, pose: Tk.pose, npcs: sup, npose: 'idle', zz: 0 });
  if (tri) await cutin({ kind: '매니저 3명이 한자리에', name: '트리플 트레이닝', desc: '능력치 1.4배 · 체력 소모 절반 · 실패 확률 절반 · 스킬 확률 2배', g: 'UR', mgs: [...sup], id: 'tri' });
  G.trainStreak++;
  G.outStreak = 0;
  let failed = rand() * 100 < fr;
  if (DEV.fail) failed = DEV.fail === 'fail';
  if (failed && G.clock > 0) {
    const c = await choose(T.clockAsk, T.clockOpts, '');
    if (c === 0) {
      G.clock--;
      chip('되감기권 -1');
      await say(T.clockUse, '');
      failed = false;
    }
  }
  G.stairs = false;
  if (failed) {
    const m = mainStatOf(k);
    G.fails++;
    addSta(-Math.round(cost / 2));
    addStat(m, tr('오뚝이') ? TRAIN.failStatTough : TRAIN.failStat);
    addCond(TRAIN.failCond);
    patchScene({ pose: 'idle' });
    const inj = fr >= TRAIN.injuryAt && rand() < TRAIN.injuryP;
    if (inj) addStat('ATH', TRAIN.injuryATH);
    hud();
    await say(inj ? pick(LN.injury) : pick(LN.fail), '');
    if (G.sta <= 0) G.forced = true;
    return;
  }
  const gain = calc(k, false, true);
  G.cnt[k] = (G.cnt[k] || 0) + 1;
  G.effT[k] = Math.min(TRAIN.effTMax, (G.effT[k] || 0) + 1);
  for (const s of statsOf(gain)) addStat(s, sround(gain[s] as number), 0, 1);
  addSta(-cost);
  sup.forEach((n) => addBond(n, tri ? TRAIN.triBond : TRAIN.bond, 1));
  addHype(fr >= TRAIN.hypeGambleAt ? TRAIN.hypeGamble : TRAIN.hype, 1);
  addW(Tk.dw, 1);
  if (G.boost[k]) delete G.boost[k];
  if (G.pen.includes('흐트러진 생활') && ++G.messy >= TRAITC.messyFix) await loseT('흐트러진 생활', T.messyFix);
  hud();
  const sp = sup[0], line = fr ? (sp ? vo(sp, 'gamble') : pick(LN.gamble)) : sp ? vo(sp, 'train') : pick(LN.ok);
  await say(line, sp ? MG[sp].n : '', sup.length ? [`함께: ${sup.map((n) => MG[n].n).join(', ')}`] : []);
  if (fr >= TRAITC.miracle && !G.gt.includes('기적의 사나이')) {
    G.gt = G.gt.filter((x) => x !== '오뚝이');
    await gainT('기적의 사나이', `실패 확률 ${fr}%에서 성공`, 'UR');
  }
  if (lvOf(k) > lv0) await say(fill(pick(LN.lv), { t: trName(k) }), '', [`${trName(k)} Lv.${lvOf(k)}`]);
  for (const n of sup)
    if (MG[n].sp === k && rand() < skillChance(n, tri)) {
      const s = pickHook(n);
      if (s) {
        patchScene({ npcs: [n] });
        await say(vo(n, 'teach'), MG[n].n);
        await learnHook(s, n);
      } else {
        addBond(n, 5);
        await say(vo(n, 'none'), MG[n].n);
      }
    }
}

export function restRange(): [number, number] {
  let mn = REST.base + G.deck.reduce((a, k) => a + REST_MIN[gOf(k)], 0) + (tr('오뚝이') ? REST.tough : 0) + (G.rmin || 0) + (tr('야식 중독') ? REST.night : 0);
  let mx = REST.max + (sk('철인') ? REST.iron : 0) + (G.m.tank >= 1.2 ? REST.heavy : 0) + (G.rmax || 0) + (tr('번아웃') ? REST.burn : 0);
  mn = Math.min(REST.minCap, mn);
  mx = Math.min(REST.maxCap, mx);
  if (mn > mx) mn = mx;
  return [Math.round(mn), Math.round(mx)];
}
export async function doRest(forced?: boolean) {
  setScene({ bg: 'dorm', pose: 'idle', npcs: [], zz: 1 });
  const [mn, mx] = restRange(), v = forced ? REST.forced : mn + Math.floor(rand() * (mx - mn + 1));
  addSta(v);
  addW(REST.w, 1);
  G.trainStreak = 0;
  G.outStreak = 0;
  if (!forced && rand() < REST.condP) addCond(1);
  if (G.pen.includes('번아웃') && ++G.burnRest >= TRAITC.burnFix) {
    hud();
    await loseT('번아웃', T.burnFix);
  }
  hud();
  if (forced) {
    const fk: MgKey | null = G.deck.includes('ha') ? 'ha' : lead();
    await say(fk ? vo(fk, 'forced') : pick(LN.forced), fk ? MG[fk].n : '');
    if (rand() < REST.dreamP) await dreamHook();
    return;
  }
  await say(fill(pick(LN.rest), { lead: nameOf(lead()) }), '');
}
export async function doOut() {
  G.outs++;
  G.outStreak++;
  G.trainStreak = 0;
  if (G.pen.includes('야식 중독')) addW(TRAITC.nightOut);
  if (!G.deck.length) {
    setScene({ bg: 'city' });
    addCond(G.cond === 0 ? 2 : 1);
    addSta(OUT.sta);
    hud();
    await say(pick(LN.outSolo), '');
    return;
  }
  setScene({ bg: 'city' });
  const c = G.deck.length > 1 ? await choose(T.outWho, G.deck.map((k) => T.outText(MG[k].n)), '') : 0, n = G.deck[c], m = MG[n];
  setScene({ bg: 'city', npcs: [n], npose: 'idle' });
  addCond(G.cond === 0 ? 2 : 1);
  addSta(OUT.sta);
  addBond(n, OUT.bond);
  hud();
  await say(vo(n, 'out'), m.n);
  if (rand() < SKP[gOf(n)] * SKMUL * skDamp()) {
    const s = pickHook(n);
    if (s) {
      await say(vo(n, 'teach'), m.n);
      await learnHook(s, n);
    }
  }
}
export async function bondCheck() {
  for (const n of G.deck) {
    const m = MG[n], k = mainStatOf(m.sp);
    if ((G.bond[n] || 0) >= 50 && !G.b50[n]) {
      G.b50[n] = 1;
      setScene({ bg: 'gym', npcs: [n] });
      addStat(k, BOND.b50);
      hud();
      await say(vo(n, 'b50'), m.n);
    }
    if ((G.bond[n] || 0) >= 100 && !G.b100[n]) {
      G.b100[n] = 1;
      setScene({ bg: 'gym', npcs: [n] });
      addStat(k, BOND.b100);
      hud();
      await say(vo(n, 'b100'), m.n);
    }
  }
}

/* ---------- 지원 매니저 배치 ---------- */
export function rollSup() {
  G.sup = {};
  if (G.deck.length === 3 && rand() < SUPPORT.triP) {
    G.sup[rnd(TRAININGS)] = [...G.deck];
    return;
  }
  for (const m of G.deck) {
    const r = rand();
    if (r < SUPPORT.skip) continue;
    const k = r < SUPPORT.spec ? MG[m].sp : rnd(TRAININGS);
    (G.sup[k] = G.sup[k] || []).push(m);
  }
}

/* ---------- 주간 목표: 내 포지션 핵심 능력치 훈련은 평균보다 7.5%p 높게 ---------- */
export function setGoal() {
  const ks = TRAININGS, pri = primary(G.pos), rel = ks.map((k) => pri.includes(mainStatOf(k))), R = rel.filter(Boolean).length;
  const pR = 1 / ks.length + GOAL.up, pO = (1 - R * pR) / (ks.length - R), w = rel.map((x) => (x ? pR : pO));
  let r = rand() * w.reduce((a, b) => a + b, 0), k: TrainKey = ks[0];
  for (let i = 0; i < ks.length; i++) {
    r -= w[i];
    if (r <= 0) {
      k = ks[i];
      break;
    }
  }
  const s = mainStatOf(k);
  G.goal = { k, stat: s, n: Math.max(GOAL.min, Math.round(GOAL.mult * (calc(k, true)[s] as number))), start: G.s[s] };
}
export async function announceGoal() {
  const g = G.goal, l = lead();
  if (!g) return;
  hud();
  await cutin({ kind: '이번 주 목표', name: `${SN[g.stat]} +${g.n}`, desc: T.goalDesc, g: 'Q', mgs: l ? [l] : ['me'] });
  await say(l ? vo(l, 'goal', { s: SN[g.stat], n: g.n }) : T.goalSelf(SN[g.stat], g.n), nameOf(l), [`목표: ${SN[g.stat]} +${g.n}`]);
}
export async function checkGoal() {
  const g = G.goal;
  if (!g) return;
  const d = G.s[g.stat] - g.start;
  G.goal = null;
  hud();
  if (d >= g.n) {
    G.goals = (G.goals || 0) + 1;
    const opts = [T.goalBonus(SN[g.stat]), ...G.deck.map((k) => T.goalDinner(MG[k].n))];
    const c = await choose(pick(LN.goalOK), opts, '');
    if (c === 0) addStat(g.stat, GOAL.stat);
    else addBond(G.deck[c - 1], GOAL.bond);
    hud();
    await say(T.goalNext, '');
  } else await say(pick(LN.goalNo), '', [`${SN[g.stat]} ${d >= 0 ? '+' : ''}${d} / 목표 +${g.n}`]);
}

/** 키·몸무게가 바뀌면 생기거나 사라지는 신체 특성 */
export function traitDiff(dh: number, dw: number) {
  if (!G) return '';
  const b = { ...G.b, h: G.b.h + dh, w: G.b.w + dw }, a = bodyTraits(G.b, G.pos), n = bodyTraits(b, G.pos);
  const lost = a.filter((x) => !n.includes(x)), got = n.filter((x) => !a.includes(x));
  return [lost.length ? `특성 ${lost.join(', ')} 사라짐` : '', got.length ? `특성 ${got.join(', ')} 생김` : ''].filter(Boolean).join(', ');
}
export const sceneNow = () => scene;
export type { Stats };
