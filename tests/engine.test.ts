import { describe, expect, it, beforeEach } from 'vitest';
import { FAILPT, TR } from '../src/data/balance';
import { STATS, type CmdKey } from '../src/data/types';
import { DEV, G, setIO } from '../src/engine/ctx';
import { botIO, playOne } from '../src/engine/bot';
import { rollBody } from '../src/engine/body';
import { failBase, failOf, calc, doTrain, gmul, mainStatOf } from '../src/engine/training';
import { newGame, resume, run } from '../src/engine/progression';
import { simGame } from '../src/engine/match';
import { EV, pickEv, runEv } from '../src/engine/events';
import { setSeed } from '../src/engine/rng';
import type { Checkpoint, IO } from '../src/engine/types';

/** 화면 없이 엔진만: 선택지는 항상 첫 번째, 훈련은 정해진 순서 */
function quietIO(over: Partial<IO> = {}): IO {
  const base = botIO(() => 0.5, 'SF', 50);
  return { ...base, choose: async () => 0, ...over };
}
function start(seed = 1, deck: { k: 'ca' | 'mo' | 'ha'; g: 'N' | 'UR' }[] = []) {
  setIO(quietIO());
  setSeed(seed);
  const b = rollBody('SF');
  return newGame({ P: { name: '테스트', skin: 0, hair: 0, hairC: 0, jer: 0 }, pos: 'SF', b, deck, seenEv: [], seed });
}

beforeEach(() => {
  DEV.fail = null;
});

describe('훈련', () => {
  it('체력이 충분하면 실패하지 않고 능력치가 오른다', async () => {
    start(3);
    G.sta = 100;
    expect(failOf()).toBe(0);
    const before = G.s.TPT;
    await doTrain('three');
    expect(G.s.TPT).toBeGreaterThan(before);
    expect(G.fails).toBe(0);
    expect(G.cnt.three).toBe(1);
    expect(G.sta).toBeLessThan(100);
  });
  it('실패하면 주 능력치가 5 떨어지고 실패 횟수가 늘어난다', async () => {
    start(4);
    DEV.fail = 'fail';
    G.sta = 40;
    const before = G.s.TPT;
    await doTrain('three');
    expect(G.s.TPT).toBe(before - 5);
    expect(G.fails).toBe(1);
    expect(G.cnt.three).toBeUndefined();
  });
  it('훈련의 주 능력치는 데이터에 처음 적힌 능력치', () => {
    start(2);
    const want = { three: 'TPT', mid: 'MID', post: 'INS', drive: 'DRB', defense: 'DEF', weight: 'ATH', film: 'PAS' };
    for (const [k, v] of Object.entries(want)) expect(mainStatOf(k as 'three')).toBe(v);
    expect(Object.keys(calc('mid'))[0]).toBe('MID');
  });
  it('예상치는 모든 오르는 능력치를 1 이상으로 보여 준다', () => {
    start(5);
    const ex = calc('three');
    for (const k of Object.keys(TR.three.g)) expect(ex[k as 'TPT']).toBeGreaterThanOrEqual(1);
  });
});

describe('체력별 실패 확률', () => {
  it('기준점에서 표와 같은 값', () => {
    for (const [sta, f] of FAILPT) expect(failBase(sta)).toBe(f);
  });
  it('기준점 사이는 직선으로 이어진다', () => {
    expect(failBase(75)).toBe(4);
    expect(failBase(45)).toBeCloseTo(35.5);
  });
  it('체력이 낮을수록 실패 확률이 높다', () => {
    start(6);
    let prev = -1;
    for (let s = 100; s >= 0; s -= 5) {
      G.sta = s;
      const f = failOf();
      expect(f).toBeGreaterThanOrEqual(prev);
      prev = f;
    }
  });
  it('트리플 트레이닝은 실패 확률 절반', () => {
    start(7);
    G.sta = 30;
    expect(failOf(true)).toBe(Math.round(failOf() / 2));
  });
  it('실패할 뻔한 훈련의 배수는 5를 넘지 않는다', () => {
    expect(gmul(0)).toBe(1);
    expect(gmul(30)).toBeGreaterThan(1);
    expect(gmul(95)).toBe(5);
  });
});

describe('경기', () => {
  it('한 경기를 끝까지 치르고 기록이 맞는다', () => {
    start(8);
    const r = simGame(50);
    expect(r.us).not.toBe(r.op);
    expect(r.win).toBe(r.us > r.op);
    expect(r.st.fgm).toBeLessThanOrEqual(r.st.fga);
    expect(r.st.ftm).toBeLessThanOrEqual(r.st.fta);
    expect(r.st.pts).toBe((r.st.fgm - r.st.tpm) * 2 + r.st.tpm * 3 + r.st.ftm);
    expect(r.ev.length).toBeGreaterThan(4);
    expect(r.ev.filter((e) => e.hl).length).toBeLessThanOrEqual(8);
  });
  it('같은 시드면 같은 경기', () => {
    start(9);
    const a = JSON.stringify(simGame(55));
    start(9);
    const b = JSON.stringify(simGame(55));
    expect(a).toBe(b);
  });
});

describe('이벤트', () => {
  it('70개 이벤트, 아이디가 겹치지 않는다', () => {
    expect(EV.length).toBe(70);
    expect(new Set(EV.map((e) => e.id)).size).toBe(70);
  });
  it('추첨은 종류가 맞고 안 본 이벤트를 먼저 뽑는다', () => {
    start(10);
    const ns = EV.filter((e) => e.kind === 'n').map((e) => e.id);
    G.seenEv = ns.filter((id) => id !== 'troll');
    for (let i = 0; i < 20; i++) expect(pickEv('n')).toBe('troll');
    G.seenEv = [];
    for (let i = 0; i < 50; i++) expect(ns).toContain(pickEv('n'));
  });
  it('실행한 이벤트는 다시 안 나온다', async () => {
    start(11);
    await runEv('troll');
    expect(G.used).toContain('troll');
    for (let i = 0; i < 50; i++) expect(pickEv('n')).not.toBe('troll');
  });
  it('조건이 안 맞는 이벤트는 안 나온다', () => {
    start(12);
    G.deck = [];
    for (let i = 0; i < 50; i++) expect(pickEv('n')).not.toBe('mgtalk');
  });
});

describe('한 판 전체', () => {
  it('매니저 없이도 끝까지 돌고 카드가 나온다', async () => {
    const r = await playOne({ pos: 'C', deck: [], seed: 21 });
    expect(r.card.rank).toMatch(/^(UR|SSR|SR|R|N)$/);
    expect(r.ending).toBeGreaterThanOrEqual(1);
    expect(r.ending).toBeLessThanOrEqual(19);
    expect(G.turn).toBe(25);
    for (const k of STATS) expect(r.card.stats[k]).toBeLessThanOrEqual(99);
  });
  it('같은 시드면 같은 결과', async () => {
    const a = await playOne({ pos: 'PG', deck: [{ k: 'so', g: 'UR' }], seed: 33 });
    const b = await playOne({ pos: 'PG', deck: [{ k: 'so', g: 'UR' }], seed: 33 });
    expect(JSON.stringify(a.card.stats)).toBe(JSON.stringify(b.card.stats));
    expect(a.ending).toBe(b.ending);
  });
  it('중간 저장에서 이어하면 같은 결과', async () => {
    const order: CmdKey[] = ['three', 'defense', 'rest', 'weight', 'out', 'mid'];
    const cks: Checkpoint[] = [];
    const io = (): IO => quietIO({ command: async () => order[G.turn % order.length], checkpoint: (c) => void cks.push(JSON.parse(JSON.stringify(c))) });
    setIO(io());
    setSeed(40);
    newGame({ P: { name: '이어하기', skin: 0, hair: 0, hairC: 0, jer: 0 }, pos: 'SG', b: rollBody('SG'), deck: [{ k: 'mo', g: 'SR' }, { k: 'da', g: 'R' }], seenEv: [], seed: 40 });
    const full = await run();
    const mid = [...cks].reverse().find((c) => c.phase === 'turn' && c.turn === 10 && c.log.length > 0) as Checkpoint;
    expect(mid).toBeTruthy();
    setIO(io());
    const again = await resume(mid);
    expect(JSON.stringify(again.card.stats)).toBe(JSON.stringify(full.card.stats));
    expect(again.ending).toBe(full.ending);
  });
});
