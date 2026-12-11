/* 자동 플레이 봇: 화면 없이 엔진만 돌려 밸런스를 잰다 */
import { POS } from '../data/balance';
import { STATS, TRAININGS, type CmdKey, type Grade, type MgKey, type Pos } from '../data/types';
import { MG } from '../data/managers';
import { G, setIO } from './ctx';
import { calc, failOf } from './training';
import { newGame, run } from './progression';
import { rollBody } from './body';
import { setSeed } from './rng';
import type { IO, RunResult } from './types';

/** 봇 전용 난수 (게임 난수와 섞이지 않게 따로) */
function mulberry(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface BotOptions {
  pos: Pos;
  deck: { k: MgKey; g: Grade }[];
  seed: number;
  /** 이 실패 확률(%)보다 높으면 훈련 안 함. 0이면 판마다 30/30/50/85 중 랜덤 */
  failLimit?: number;
}

export function botIO(br: () => number, pos: Pos, limit: number): IO {
  const w = POS[pos].w;
  return {
    say: async () => {},
    cutin: async () => {},
    match: async () => {},
    prompt: () => {},
    scene: () => {},
    update: () => {},
    record: () => {},
    mark: () => {},
    checkpoint: () => {},
    choose: async (t, opts) => {
      let i = Math.floor(br() * opts.length);
      if (opts[0] === '나간다') i = br() < 0.85 ? 0 : 1;
      if (t.includes('주말') || t.includes('토요일')) i = br() < 0.5 ? 0 : 1;
      if (t.includes('한 번 더')) i = br() < 0.6 ? 0 : 1;
      return i;
    },
    command: async (): Promise<CmdKey> => {
      if (G.cond <= 1 && G.sta >= 55 && br() < 0.7) return 'out';
      let best: CmdKey = 'rest', bv = -1;
      for (const k of TRAININGS) {
        const sup = G.sup[k] || [], tri = sup.length === 3, f = failOf(tri), ex = calc(k);
        let v = 0;
        for (const s of STATS) v += (ex[s] || 0) * w[STATS.indexOf(s)] * 10;
        v = v * (1 - f / 100) - (f / 100) * 12;
        v += (sup.some((n) => MG[n].sp === k) ? 3 : 0) + (G.goal && G.goal.k === k ? 4 : 0) + br();
        if (f > limit) v = -1;
        if (v > bv) {
          bv = v;
          best = k;
        }
      }
      return best;
    },
  };
}

/** 한 판을 끝까지 자동으로 돌린다 */
export async function playOne(o: BotOptions): Promise<RunResult> {
  const br = mulberry(o.seed ^ 0x51ed270b);
  const limit = o.failLimit || [30, 30, 50, 85][Math.floor(br() * 4)];
  setIO(botIO(br, o.pos, limit));
  setSeed(o.seed);
  const b = rollBody(o.pos);
  newGame({ P: { name: '봇', skin: 2, hair: 0, hairC: 0, jer: 0 }, pos: o.pos, b, deck: o.deck, seenEv: [], seed: o.seed });
  return run();
}
