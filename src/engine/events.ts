/* 이벤트 실행: 추첨, 주말, 특별 이벤트 */
import { ALLSTAR_P, TURNS } from '../data/balance';
import { T } from '../data/dialogue';
import { SPT, buildEvents, type EvDef, type EventApi } from '../data/events';
import type { Game } from './types';
import { G, chip, choose, cutin, hud, mark, record, say, setScene } from './ctx';
import { pick, rand, rnd } from './rng';
import {
  addBond, addCond, addHype, addSta, addStat, addW, allBond, growBody, lead, mainStatOf, sk, trName, traitDiff,
} from './training';
import { checkSkills, checkTraits, eventCandidates, hiK, learn, loK, mainK, pickLegend, posWeighted, top2 } from './progression';

/** 이벤트 대본이 보는 G: 항상 지금 판을 가리킨다 */
const liveG = new Proxy({} as Game, {
  get: (_t, k) => (G as unknown as Record<string | symbol, unknown>)[k],
  set: (_t, k, v) => {
    (G as unknown as Record<string | symbol, unknown>)[k] = v;
    return true;
  },
});
const fin = async (t: string, who?: string) => {
  hud();
  await say(t, who || '');
};
async function opt(e: EvDef, t: string, who?: string, labels?: string[]) {
  const i = await choose(t, labels || e.o.map((x) => x[0]), who || '');
  record({ t: 'evOpt', n: e.id, i });
  const tag = e.o[i] && e.o[i][2];
  if (tag === 'p') G.provoke++;
  if (tag === 'c') G.care++;
  return i;
}
const api: EventApi = {
  G: liveG, rand, rnd, pick, say, fin, choose, opt, chip, hud, record, cutin,
  sc: (bg, pose, npcs) => setScene({ bg, pose: pose || 'idle', npcs: npcs || [] }),
  addStat, addSta, addCond, addHype, addBond, addW, allBond, growBody, lead, mainStatOf, trName, traitDiff, sk,
  /* progression과 서로 참조하므로 부를 때 찾는다 */
  mainK: () => mainK(), top2: () => top2(), hiK: () => hiK(), loK: () => loK(),
  eventCandidates: (f) => eventCandidates(f), posWeighted: (l) => posWeighted(l), pickLegend: () => pickLegend(),
  learn: (n, src, o) => learn(n, src, o),
  skillEv: async (name, src, kind) => (name ? learn(name, src || 'free', { kind: kind || '특별 이벤트 · 스킬 획득' }) : false),
};
export const EV: EvDef[] = buildEvents(api);
export const EVI: Record<string, EvDef> = Object.fromEntries(EV.map((e) => [e.id, e]));
export const eventList = () => EV;

export async function runEv(id: string) {
  const e = EVI[id];
  G.used.push(id);
  record({ t: 'ev', n: id });
  if (!G.seenEv.includes(id)) G.seenEv.push(id);
  mark('ev-' + id);
  await e.f(e);
  mark(null);
  await checkTraits();
  await checkSkills();
}
export function pickEv(kind: EvDef['kind']): string | null {
  const pool = EV.filter((e) => e.kind === kind && !G.used.includes(e.id) && (!e.ok || e.ok()) && e.id !== 'allstar');
  if (!pool.length) return null;
  const fresh = pool.filter((e) => !G.seenEv.includes(e.id));
  return rnd(fresh.length ? fresh : pool).id;
}
export async function encounter() {
  const id = pickEv('n');
  if (id) await runEv(id);
}
export async function weekend() {
  setScene({ bg: 'dorm' });
  const c = await choose(pick(T.weekend), T.weekendOpts, '');
  if (!c) {
    addSta(20);
    await fin(pick(T.weekendRest));
    return;
  }
  const id = rand() < ALLSTAR_P && !G.used.includes('allstar') ? 'allstar' : pickEv('w');
  if (id) await runEv(id);
}
/* 특별 이벤트: 시작할 때 50% 추첨 */
export function rollSpecial(): { id: string; turn: number } | null {
  let r = rand() * 100;
  for (const [id, w] of SPT) {
    if ((r -= w) < 0) {
      const turns = [...Array(TURNS - 1)].map((_, i) => i + 1).filter((t) => t % 6 && t > 1);
      return { id, turn: rnd(turns) };
    }
  }
  return null;
}
export async function specialEv(id: string) {
  if (id === 'dream') {
    if (!G.used.includes('dream')) await runEv('dream');
    return;
  }
  const e = EVI[id];
  if (e.ok && !e.ok()) {
    const alt = SPT.map((x) => x[0]).filter((x) => !G.used.includes(x) && (!EVI[x].ok || EVI[x].ok?.()));
    if (!alt.length) return;
    id = rnd(alt);
  }
  await runEv(id);
}
