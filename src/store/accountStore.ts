/* 계정 데이터: 골드, 매니저, 선수 카드, 도감, 설정, 입소 준비 */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { GR, GRS, PSELL, PULL, RATE, SAVE_VER } from '../data/balance';
import { MANAGER_KEYS, type Grade } from '../data/types';
import type { DexRec, RunResult } from '../engine/types';
import { KEY, freshAccount, migrateAccount, migrateLegacy, persistStorage, emptyDex, type AccountData, type Draft, type MgCard, type Settings } from '../state/save';

migrateLegacy();

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
/** 매니저 뽑기 (게임 진행 난수와 따로 쓴다) */
function pullOne(): MgCard {
  let r = Math.random(), g: Grade = 'N';
  for (const x of GRS) {
    if (r < RATE[x]) {
      g = x;
      break;
    }
    r -= RATE[x];
  }
  return { id: uid(), k: MANAGER_KEYS[Math.floor(Math.random() * MANAGER_KEYS.length)], g };
}

interface Actions {
  addGold(v: number): void;
  setGold(v: number): void;
  pull(n: number): MgCard[] | null;
  sellCard(id: string): number;
  setCardNum(id: string, v: number): void;
  setCardJer(id: string, j: number): void;
  sellMg(k: string, g: Grade): number;
  sellDup(): [number, number];
  saveDraft(d: Draft | null): void;
  setSettings(s: Partial<Settings>): void;
  record(r: DexRec, replay: boolean): void;
  markSeen(id: string): void;
  dexOpen(key: string): void;
  applyResult(r: RunResult): boolean;
  replaceAll(a: AccountData): void;
  resetDex(): void;
}
export type AccountState = AccountData & Actions;

export const useAccount = create<AccountState>()(
  persist(
    (set, get) => ({
      ...freshAccount(),
      addGold: (v) => set((s) => ({ gold: s.gold + v })),
      setGold: (v) => set({ gold: v }),
      pull(n) {
        const cost = n * PULL;
        if (get().gold < cost) return null;
        const res = Array.from({ length: n }, pullOne);
        if (n === 10 && !res.some((c) => c.g === 'SR' || c.g === 'SSR' || c.g === 'UR')) res[9].g = 'SR';
        set((s) => ({ gold: s.gold - cost, mgs: [...s.mgs, ...res] }));
        return res;
      },
      sellCard(id) {
        const c = get().cards.find((x) => x.id === id);
        if (!c) return 0;
        const v = PSELL[c.rank] || 30;
        set((s) => ({ cards: s.cards.filter((x) => x.id !== id), gold: s.gold + v }));
        return v;
      },
      setCardNum: (id, v) => set((s) => ({ cards: s.cards.map((c) => (c.id === id ? { ...c, num: v } : c)) })),
      setCardJer: (id, j) => set((s) => ({ cards: s.cards.map((c) => (c.id === id ? { ...c, look: { ...c.look, jer: j } } : c)) })),
      sellMg(k, g) {
        const own = [...get().mgs], i = own.findIndex((c) => c.k === k && c.g === g);
        if (i < 0) return 0;
        own.splice(i, 1);
        set((s) => ({ mgs: own, gold: s.gold + GR[g].sell }));
        return GR[g].sell;
      },
      sellDup() {
        const keep: Record<string, 1> = {}, out: MgCard[] = [];
        let sum = 0, cnt = 0;
        get().mgs.forEach((c) => {
          const key = c.k + '|' + c.g;
          if (keep[key]) {
            sum += GR[c.g].sell;
            cnt++;
          } else {
            keep[key] = 1;
            out.push(c);
          }
        });
        set((s) => ({ mgs: out, gold: s.gold + sum }));
        return [cnt, sum];
      },
      saveDraft: (d) => set({ draft: d }),
      setSettings: (p) => set((s) => ({ set: { ...s.set, ...p } })),
      record(r, replay) {
        const dex = structuredClone(get().dex);
        if (r.t === 'sk' || r.t === 'tr') {
          if (r.t === 'sk' && r.how && !dex.skf[r.n]) dex.skf[r.n] = r.how;
          const tab = dex[r.t];
          if (!tab[r.n]) dex.nw.push(r.t + ':' + r.n);
          if (!replay || !tab[r.n]) tab[r.n] = (tab[r.n] || 0) + 1;
        } else if (r.t === 'ev') {
          if (!dex.ev[r.n]) {
            dex.ev[r.n] = { c: [] };
            dex.nw.push('ev:' + r.n);
          }
        } else if (r.t === 'evOpt') {
          if (!dex.ev[r.n]) dex.ev[r.n] = { c: [] };
          if (!dex.ev[r.n].c.includes(r.i)) dex.ev[r.n].c.push(r.i);
        } else if (r.t === 'leg') {
          if (!dex.leg.includes(r.n)) dex.leg.push(r.n);
        }
        set({ dex });
      },
      markSeen: (id) => {
        if (!get().seen.includes(id)) set((s) => ({ seen: [...s.seen, id] }));
      },
      dexOpen: (key) => set((s) => ({ dex: { ...s.dex, nw: s.dex.nw.filter((x) => x !== key) } })),
      /** 육성 결과 반영: 같은 카드는 한 번만 (이어하기로 결과 화면을 다시 열어도 골드가 두 번 들어오지 않게) */
      applyResult(r) {
        if (get().cards.some((c) => c.id === r.card.id)) return false;
        const dex = structuredClone(get().dex), e = String(r.ending);
        if (!dex.end[e]) dex.nw.push('end:' + e);
        dex.end[e] = (dex.end[e] || 0) + 1;
        set((s) => ({ cards: [r.card, ...s.cards], gold: s.gold + r.gold, dex }));
        return true;
      },
      replaceAll: (a) => set({ ...freshAccount(), ...a }),
      resetDex: () => set({ dex: emptyDex(), seen: [] }),
    }),
    {
      name: KEY.account,
      version: SAVE_VER,
      storage: createJSONStorage(() => persistStorage),
      partialize: (s): AccountData => ({ gold: s.gold, mgs: s.mgs, cards: s.cards, dex: s.dex, seen: s.seen, set: s.set, draft: s.draft }),
      migrate: (state, version) => migrateAccount(state, version),
    },
  ),
);

export const accountData = (): AccountData => {
  const s = useAccount.getState();
  return { gold: s.gold, mgs: s.mgs, cards: s.cards, dex: s.dex, seen: s.seen, set: s.set, draft: s.draft };
};
export const myMgs = (s: AccountData) => s.mgs.filter((c) => MANAGER_KEYS.includes(c.k));
export const sortedMgs = (s: AccountData) => [...myMgs(s)].sort((x, y) => GRS.indexOf(x.g) - GRS.indexOf(y.g));
