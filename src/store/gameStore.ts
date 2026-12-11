/* 게임 진행 상태: 화면 이동, 대사창, 컷인, 경기 연출, 이어하기 저장.
   엔진에 꽂는 입출력(IO)을 여기서 만든다. 계산은 엔진이 하고, 여기는 기다렸다가 전달만 한다. */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { SAVE_VER, type Tourney } from '../data/balance';
import { SK } from '../data/skills';
import { allTraits } from '../data/catalog';
import type { CmdKey } from '../data/types';
import { G, hasGame, setIO } from '../engine/ctx';
import { newGame, resume as resumeRun, run as runGame, isReplay, type NewRun } from '../engine/progression';
import type { Checkpoint, Chip, Cutin, IO, MatchResult, RunResult } from '../engine/types';
import { HL_MS } from '../render/highlight';
import { look, mateLook, stage } from '../render/scenes';
import { KEY, persistStorage } from '../state/save';
import { useAccount } from './accountStore';

export type Screen = 'menu' | 'make' | 'game' | 'res' | 'gacha' | 'online' | 'box' | 'dex' | 'set';
export interface DialogState { who: string; text: string; chips: Chip[]; kind: 'none' | 'say' | 'choose' | 'prompt' | 'match'; opts: string[]; fast: boolean; id: number }
export interface MatchView { r: MatchResult; t: Tourney; shown: number; skill: string | null }
export interface CutView extends Cutin { dur: number; id2: number }

interface GameStore {
  run: Checkpoint | null;
  screen: Screen;
  tick: number;
  dialog: DialogState;
  cut: CutView | null;
  cmdOn: boolean;
  match: MatchView | null;
  result: RunResult | null;
  goalPulse: number;
  go(s: Screen): void;
  start(r: NewRun): void;
  resume(): void;
  quit(): void;
  advance(): void;
  pick(i: number): void;
  command(k: CmdKey): void;
  closeCut(): void;
  skipMatch(): void;
}

/* ---------- 엔진이 기다리는 입력 ---------- */
let epoch = 0;
let sayRes: (() => void) | null = null;
let chooseRes: ((i: number) => void) | null = null;
let cmdRes: ((k: CmdKey) => void) | null = null;
let cutRes: (() => void) | null = null;
let matchSkip = false;
let fastKey: string | null = null;
let fast = false;
let dlgId = 0;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const settings = () => useAccount.getState().set;
const seen = (id: string) => useAccount.getState().seen.includes(id);

function refreshStage() {
  if (!hasGame()) return;
  stage.me = look(G.P, G.b);
  stage.mate = mateLook(G.P);
}

/** 스킬·특성 컷인은 "이름 획득/승급/완성" 형태로 */
function cutKind(c: Cutin) {
  if (SK[c.name] || allTraits().includes(c.name)) return c.name + (/승급/.test(c.kind) ? ' 승급' : /스킬 완성/.test(c.kind) ? ' 완성' : ' 획득' + (/미완성/.test(c.kind) ? ' (미완성)' : ''));
  return c.kind;
}

function makeIO(set: (p: Partial<GameStore>) => void, get: () => GameStore): IO {
  const my = epoch;
  const alive = () => my === epoch;
  const dialog = (p: Partial<DialogState>) => set({ dialog: { ...get().dialog, chips: [], opts: [], ...p, fast, id: ++dlgId } });
  return {
    say: (text, who, _extra, chips) =>
      new Promise<void>((r) => {
        if (!alive()) return;
        sayRes = r;
        dialog({ kind: 'say', text, who, chips });
      }),
    choose: (text, opts, who, chips) =>
      new Promise<number>((r) => {
        if (!alive()) return;
        chooseRes = r;
        dialog({ kind: 'choose', text, who, chips, opts });
      }),
    prompt: (text) => dialog({ kind: 'prompt', text, who: '' }),
    command: () =>
      new Promise<CmdKey>((r) => {
        if (!alive()) return;
        cmdRes = r;
        set({ cmdOn: true });
      }),
    cutin: (c) =>
      new Promise<void>((r) => {
        if (!alive()) return;
        const sk = !!c.id && seen(c.id) && settings().skip;
        if (c.id) useAccount.getState().markSeen(c.id);
        cutRes = r;
        set({ cut: { ...c, kind: cutKind(c), dur: sk ? 1000 : 2800, id2: ++dlgId } });
      }),
    match: async (r, t) => {
      if (!alive()) return;
      matchSkip = settings().spd === 0;
      set({ match: { r, t, shown: 0, skill: null } });
      dialog({ kind: 'match', text: '', who: '경기 중계' });
      for (let i = 0; i < r.ev.length; i++) {
        if (!alive()) return;
        const e = r.ev[i];
        set({ match: { r, t, shown: i + 1, skill: null } });
        if (matchSkip) continue;
        const spd = settings().spd || 1;
        if (e.hl) {
          const h = { ...e.hl, skill: e.hl.skill && G.skills.includes(e.hl.skill) ? e.hl.skill : null };
          const D = HL_MS / spd;
          stage.hl = { ...h, t0: performance.now(), D };
          set({ match: { r, t, shown: i + 1, skill: h.skill } });
          await sleep(D + 250);
          stage.hl = null;
          set({ match: { r, t, shown: i + 1, skill: null } });
        } else await sleep((e.me ? 280 : 160) / spd);
      }
      stage.hl = null;
      set({ match: null });
    },
    scene: (s) => {
      stage.scene = s;
    },
    update: () => {
      refreshStage();
      set({ tick: get().tick + 1 });
    },
    record: (rec) => useAccount.getState().record(rec, isReplay()),
    mark: (k) => {
      if (k) {
        fastKey = k;
        fast = k === 'week' ? settings().skip : settings().skip && seen(k);
        if (k === 'goal') set({ goalPulse: get().goalPulse + 1 });
      } else {
        if (fastKey && fastKey !== 'week') useAccount.getState().markSeen(fastKey);
        fastKey = null;
        fast = false;
      }
    },
    checkpoint: (ck) => {
      if (alive()) set({ run: { ...ck, log: [...ck.log] } });
    },
  };
}

export const useGame = create<GameStore>()(
  persist(
    (set, get) => {
      function begin(play: () => Promise<RunResult>) {
        epoch++;
        sayRes = chooseRes = cmdRes = cutRes = null;
        fast = false;
        fastKey = null;
        setIO(makeIO(set, get));
        const my = epoch;
        set({ screen: 'game', result: null, cut: null, match: null, cmdOn: false, dialog: { who: '', text: '', chips: [], kind: 'none', opts: [], fast: false, id: ++dlgId } });
        play()
          .then((res) => {
            if (my !== epoch) return;
            useAccount.getState().applyResult(res);
            set({ run: null, result: res, screen: 'res', cmdOn: false });
          })
          .catch((e: unknown) => {
            console.error(e);
          });
      }
      return {
        run: null,
        screen: 'menu',
        tick: 0,
        dialog: { who: '', text: '', chips: [], kind: 'none', opts: [], fast: false, id: 0 },
        cut: null,
        cmdOn: false,
        match: null,
        result: null,
        goalPulse: 0,
        go: (s) => set({ screen: s }),
        start(r) {
          useAccount.getState().saveDraft(null);
          begin(() => {
            newGame(r);
            refreshStage();
            return runGame();
          });
        },
        resume() {
          const ck = get().run;
          if (!ck) return;
          const seenEv = Object.keys(useAccount.getState().dex.ev);
          begin(() => {
            const p = resumeRun(ck, seenEv);
            refreshStage();
            return p;
          });
        },
        quit() {
          epoch++;
          sayRes = chooseRes = cmdRes = cutRes = null;
          stage.hl = null;
          set({ run: null, screen: 'menu', cut: null, match: null, cmdOn: false });
        },
        advance() {
          const r = sayRes;
          if (!r) return;
          sayRes = null;
          set({ dialog: { ...get().dialog, kind: 'none' } });
          r();
        },
        pick(i) {
          const r = chooseRes;
          if (!r) return;
          chooseRes = null;
          set({ dialog: { ...get().dialog, kind: 'none', opts: [] } });
          r(i);
        },
        command(k) {
          const r = cmdRes;
          if (!r) return;
          cmdRes = null;
          set({ cmdOn: false });
          r(k);
        },
        closeCut() {
          const r = cutRes;
          cutRes = null;
          set({ cut: null });
          r?.();
        },
        skipMatch() {
          matchSkip = true;
        },
      };
    },
    {
      name: KEY.run,
      version: SAVE_VER,
      storage: createJSONStorage(() => persistStorage),
      partialize: (s) => ({ run: s.run }),
    },
  ),
);
export const SAVE_VERSION = SAVE_VER;
