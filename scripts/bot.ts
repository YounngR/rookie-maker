/* 자동 플레이 봇으로 밸런스 측정
   사용: npm run bot -- --n 1000 --pos SF --deck UR,N,N [--mgs ca,mo,ha] [--seed 1] [--limit 0] */
import { playOne } from '../src/engine/bot';
import { POS } from '../src/data/balance';
import { ENDS } from '../src/data/endings';
import type { Grade, MgKey, Pos } from '../src/data/types';

const DECK: Record<Pos, MgKey[]> = { PG: ['so', 'da', 'mo'], SG: ['mo', 'da', 'le'], SF: ['ca', 'mo', 'ha'], PF: ['ot', 'br', 'ha'], C: ['ot', 'br', 'ha'] };
const SPEC: Record<Pos, 'PAS' | 'TPT' | 'DEF' | 'INS'> = { PG: 'PAS', SG: 'TPT', SF: 'DEF', PF: 'INS', C: 'INS' };
const arg = (k: string, d: string) => {
  const i = process.argv.indexOf('--' + k);
  return i > 0 ? process.argv[i + 1] : d;
};
const n = +arg('n', '200'), posArg = arg('pos', 'ALL'), deckArg = arg('deck', 'NONE'), seed0 = +arg('seed', String(Date.now() % 100000)), limit = +arg('limit', '0');
const poss = (posArg === 'ALL' ? Object.keys(POS) : [posArg]) as Pos[];

async function main() {
  const t0 = Date.now();
  const cards: Record<string, number> = {}, ends: Record<number, number> = {};
  let max = 0, spec99 = 0, s90 = 0, skills = 0, gold = 0;
  const byPos: Record<string, number[]> = {};
  for (let i = 0; i < n; i++) {
    const pos = poss[i % poss.length], mgs = (arg('mgs', '') ? arg('mgs', '').split(',') : DECK[pos]) as MgKey[];
    const gs = deckArg === 'NONE' ? [] : deckArg.includes(',') ? deckArg.split(',') : [deckArg, deckArg, deckArg];
    const deck = gs.map((g, j) => ({ k: mgs[j], g: g as Grade }));
    const r = await playOne({ pos, deck, seed: seed0 + i * 7919, failLimit: limit });
    cards[r.card.rank] = (cards[r.card.rank] || 0) + 1;
    ends[r.ending] = (ends[r.ending] || 0) + 1;
    const vals = Object.values(r.card.stats);
    max += Math.max(...vals);
    s90 += vals.filter((v) => v >= 90).length;
    if (r.card.stats[SPEC[pos]] >= 99) spec99++;
    skills += r.card.skills.length;
    gold += r.gold;
    (byPos[pos] = byPos[pos] || []).push(r.score);
  }
  const pct = (v: number) => ((v / n) * 100).toFixed(1) + '%';
  console.log(`${n}판 · 포지션 ${posArg} · 덱 ${deckArg} · ${((Date.now() - t0) / 1000).toFixed(1)}초`);
  console.log('카드 등급:', ['UR', 'SSR', 'SR', 'R', 'N'].map((g) => `${g} ${pct(cards[g] || 0)}`).join(' / '));
  console.log(`최고 능력치 평균 ${(max / n).toFixed(1)} · 90 이상 능력치 ${(s90 / n).toFixed(2)}개/판 · 전문 능력치 99 ${pct(spec99)} · 스킬 ${(skills / n).toFixed(2)}개 · 보상 ${(gold / n).toFixed(0)}골드`);
  console.log('포지션별 평가 점수:', Object.entries(byPos).map(([p, a]) => `${p} ${(a.reduce((x, y) => x + y, 0) / a.length).toFixed(1)}`).join(' / '));
  console.log('엔딩:', Object.entries(ends).sort((a, b) => +a[0] - +b[0]).map(([e, c]) => `${e}.${ENDS[+e - 1][2]} ${pct(c)}`).join(', '));
}
main();
