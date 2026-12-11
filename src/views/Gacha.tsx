/* 매니저 채용(뽑기) */
import { useRef, useState } from 'react';
import { GR, GRS, PULL, RATE, TR } from '../data/balance';
import { MG } from '../data/managers';
import { mgSkills } from '../data/skills';
import type { MgKey } from '../data/types';
import { drawActor } from '../render/sprites';
import { drawBg } from '../render/scenes';
import { PixelCanvas, snapshot } from '../render/PixelCanvas';
import { useAccount } from '../store/accountStore';
import type { MgCard } from '../state/save';
import s from './Gacha.module.css';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const mgSprite = (k: MgKey) => snapshot(32, 36, (c) => drawActor(c, MG[k].look, 16, 34, 'idle', 1, k));

export function Gacha() {
  const gold = useAccount((x) => x.gold), pull = useAccount((x) => x.pull);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [cards, setCards] = useState<(MgCard | null)[]>([]);
  const [last, setLast] = useState<MgCard[]>([]);
  const [fx, setFx] = useState<MgCard | null>(null);
  const fxRes = useRef<(() => void) | null>(null);
  const special = (c: MgCard) =>
    new Promise<void>((r) => {
      setFx(c);
      const end = () => {
        clearTimeout(tm);
        fxRes.current = null;
        setFx(null);
        r();
      };
      fxRes.current = end;
      const tm = setTimeout(end, c.g === 'UR' ? 4200 : 3000);
    });
  async function doPull(n: number) {
    if (busy) return;
    const cost = n * PULL;
    if (gold < cost) {
      setMsg(`골드가 부족해요. ${cost - gold}골드가 더 필요해요.`);
      return;
    }
    const res = pull(n);
    if (!res) return;
    setBusy(true);
    setLast(res);
    setCards(res.map(() => null));
    setMsg('채용 결과');
    for (let i = 0; i < res.length; i++) {
      const c = res[i];
      if (c.g === 'SSR' || c.g === 'UR') {
        await sleep(250);
        await special(c);
      } else await sleep(n > 1 ? 140 : 300);
      setCards((cs) => cs.map((x, j) => (j === i ? c : x)));
    }
    const best = res.reduce((a, c) => (GRS.indexOf(c.g) < GRS.indexOf(a) ? c.g : a), 'N' as MgCard['g']);
    setMsg(`${n}명 채용 완료. 최고 등급 ${best}. 보관함에서 확인할 수 있어요.`);
    setBusy(false);
  }
  const fg = fx ? GR[fx.g] : null;
  return (
    <section className={s.gacha}>
      <div className="monitor">
        <div className="screen">
          <PixelCanvas
            label="채용 사무실"
            draw={(c, t) => {
              drawBg(c, 'film', t);
              last.slice(-3).forEach((m, i) => drawActor(c, MG[m.k].look, [60, 96, 132][i], 100, 'idle', t + i * 3, m.k));
            }}
          />
          {fx && fg && (
            <div className={`${s.gfx} ${fx.g === 'UR' ? s.ur : ''}`} onClick={() => fxRes.current?.()} style={{ '--gc': fg.c, '--r1': fx.g === 'UR' ? '#D9352B' : '#f2c14a', '--r2': fx.g === 'UR' ? '#1F57D6' : '#fff2cc' } as React.CSSProperties}>
              <div className={s.gcard}>
                <PixelCanvas className="" width={32} height={36} draw={(c, t) => { c.clearRect(0, 0, 32, 36); drawActor(c, MG[fx.k].look, 16, 34, t % 16 < 8 ? 'idle' : 'shoot', t, fx.k); }} />
                <div>
                  <div className={s.gg}>{fx.g}</div>
                  <div className={s.gn}>{MG[fx.k].n} · {MG[fx.k].role}</div>
                  <div className={s.gd}>★{TR[MG[fx.k].sp].n} 전문 · 스킬 {mgSkills(fx.k).join(', ')}</div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      <div className="board gwb">
        <h2 className="pen">매니저 채용</h2>
        <div className={s.rates}>{GRS.map((g) => <span key={g} style={{ color: GR[g].c }}>{g} {Math.round(RATE[g] * 100)}%</span>)}</div>
        <div className={s.gbtns}>
          <button className="go" disabled={busy || gold < PULL} onClick={() => doPull(1)}>1회 채용 · {PULL}골드</button>
          <button className="go" disabled={busy || gold < PULL * 10} onClick={() => doPull(10)}>10회 채용 · {(PULL * 10).toLocaleString()}골드 (SR 이상 1장 보장)</button>
        </div>
        <p className={s.msg} role="status">{msg}</p>
        <div className={s.cardsg}>
          {cards.map((c, i) =>
            c ? (
              <div key={i} className="mcard flip" style={{ '--gc': GR[c.g].c, '--gbg': GR[c.g].bg } as React.CSSProperties}>
                <span className="gr" style={{ color: GR[c.g].c, background: '#fff' }}>{c.g}</span>
                <img className="sp" alt="" src={mgSprite(c.k)} />
                <b>{MG[c.k].n}</b>
                <span>{MG[c.k].role}</span>
              </div>
            ) : (
              <div key={i} className="mcard back" />
            ),
          )}
        </div>
      </div>
    </section>
  );
}
