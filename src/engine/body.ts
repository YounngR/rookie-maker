/* 신체: 체형 뽑기, 신체 특성, 성장 보정, 초기 능력치, 이름 */
import { APT, BODY, PB, POS, TH } from '../data/balance';
import { BT, HEAVY, STT, idealW } from '../data/traits';
import { FNM, GNM, LNM, NAMES, SUR } from '../data/dialogue';
import { STATS, type Pos, type StatKey, type Stats } from '../data/types';
import type { Body, Mods } from './types';
import { clamp, gauss, rand, rnd } from './rng';
import { isBig } from '../data/skills';

export const zeroStats = (): Stats => ({ TPT: 0, MID: 0, INS: 0, DRB: 0, PAS: 0, REB: 0, DEF: 0, ATH: 0, IQ: 0 });

export function rollBody(pos: Pos): Body {
  const h = Math.round(clamp(gauss(POS[pos].ih, BODY.hSd), BODY.hMin, BODY.hMax));
  const w = Math.round(clamp(idealW(h) + gauss(0, BODY.wSd), BODY.wMin, BODY.wMax));
  const r = rand();
  const plate = BODY.plate.find((p) => r < p[0]) || BODY.plate[BODY.plate.length - 1];
  const tal = zeroStats();
  STATS.forEach((k) => (tal[k] = Math.round(gauss(0, BODY.talSd))));
  return { h, w, h0: h, plate: plate[1], grow: plate[2], tal };
}

export function bodyTraits(b: { h: number; w: number }, pos: Pos): string[] {
  const ih = POS[pos].ih, big = isBig(pos), gd = pos === 'PG' || pos === 'SG', wf = (b.w - idealW(b.h)) / 10, t: string[] = [];
  if (big && b.h <= ih - 14) t.push('스몰빅');
  if (gd && b.h >= ih + 12) t.push('타워 가드');
  if (gd && b.h <= ih - 6) t.push('미니 가드');
  if (pos === 'SF' && b.h >= ih + 8) t.push('장신 윙');
  if (b.h > 200) t.push('거인');
  if (b.h < 170) t.push('언더독');
  if (wf >= 3) t.push(big ? '골밑 불도저' : gd ? '불도저 가드' : '불도저');
  else if (wf >= 1.5) t.push('탱크');
  if (wf <= -2.5) t.push(big ? '차징 유도 장인' : gd ? '번개 가드' : '깃털');
  else if (wf <= -1.2) t.push('슬림');
  return t;
}

/* 체형 보정: 전체 키(hf)·체중(wf) + 포지션 기준 키 차이(pr) */
export function mods(b: { h: number; w: number }, pos: Pos): Mods {
  const hf = (b.h - 185) / 10, wf = (b.w - idealW(b.h)) / 10, pr = (b.h - POS[pos].ih) / 10, tr = bodyTraits(b, pos), gd = pos === 'PG' || pos === 'SG';
  const g: Stats = { TPT: 1 - Math.max(0, hf) * 0.03, MID: 1, INS: 1 + hf * 0.04 + wf * 0.04, DRB: 1 - hf * 0.05 - wf * 0.02, PAS: 1 - hf * 0.01, REB: 1 + hf * 0.05, DEF: 1 + hf * 0.01, ATH: 1 + wf * 0.03, IQ: 1 };
  if (gd) { g.DEF += pr * 0.05; g.PAS += pr * 0.03; g.DRB -= pr * 0.02; g.ATH -= Math.max(0, wf) * 0.03; }
  else if (pos === 'SF') { g.REB += pr * 0.04; g.DEF += pr * 0.03; g.ATH -= Math.max(0, wf) * 0.03; g.INS += Math.max(0, wf) * 0.02; }
  else { g.REB += pr * 0.03; g.DEF += pr * 0.04; g.INS += wf * 0.02; g.ATH -= Math.max(0, wf) * 0.04; g.DRB -= Math.max(0, wf) * 0.02; g.DEF += Math.max(0, -wf) * 0.03; }
  tr.forEach((n) => {
    const bg = BT[n].g;
    for (const k of STATS) if (bg[k]) g[k] += bg[k] as number;
  });
  STATS.forEach((k) => (g[k] = +clamp(g[k], 0.7, 1.45).toFixed(2)));
  return { g, tr, tank: tr.some((n) => HEAVY.includes(n)) ? 1.2 : tr.includes('탱크') ? 1.1 : 1, hf, wf };
}

export function initStats(b: Body, pos: Pos): Stats {
  const { hf, wf } = mods(b, pos);
  const s: Stats = { TPT: 30 - Math.max(0, hf) * 3 - Math.max(0, wf) * 2, MID: 32, INS: 30 + hf * 4 + wf * 4, DRB: 31 - hf * 4 - Math.max(0, wf) * 3, PAS: 30 - hf * 1.5, REB: 28 + hf * 6 + wf * 2, DEF: 30 + hf * 1.5, ATH: 33 + wf * 2 - Math.max(0, hf) * 1.5, IQ: 30 };
  STATS.forEach((k) => (s[k] = Math.round(clamp(s[k] + b.tal[k] + (PB[pos][k] || 0), 8, 60))));
  return s;
}
export const aptitude = (pos: Pos) => APT[pos];

/** 포지션 핵심 능력치 (가중치 상위 3개) */
export const primary = (pos: Pos): StatKey[] => STATS.map((k, i): [StatKey, number] => [k, POS[pos].w[i]]).sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0]);
export function statTraitName(k: StatKey, pos: Pos) {
  const a = STT[k];
  if (!a[1]) return a[0];
  if (k === 'TPT' || k === 'DRB' || k === 'PAS') return isBig(pos) ? a[1] : a[0];
  return pos === 'PG' || pos === 'SG' ? a[1] : a[0];
}
export const thr = (k: StatKey, pos: Pos) => (k === 'ATH' ? TH.ATH : k === 'PAS' ? TH.PAS[pos] : primary(pos).includes(k) ? TH.P : TH.O);
export const ovrOf = (s: Stats, p: Pos) => Math.round(STATS.reduce((a, k, i) => a + s[k] * POS[p].w[i], 0));

/* 랜덤 이름: 최근 나온 이름은 다시 안 나옴 */
const RECENT: string[] = [];
export function randName() {
  for (let i = 0; i < 30; i++) {
    const n = rand() < 0.72 ? rnd(SUR) + rnd(GNM) : rnd(FNM) + ' ' + rnd(LNM);
    if (/(.)\1/.test(n.replace(' ', '')) || RECENT.includes(n)) continue;
    RECENT.push(n);
    if (RECENT.length > 40) RECENT.shift();
    return n;
  }
  return rnd(NAMES);
}
