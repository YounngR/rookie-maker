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
import { AnimatePresence, motion } from 'motion/react';
import s from './Gacha.module.css';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const mgSprite = (k: MgKey) => snapshot(32, 36, (c) => drawActor(c, MG[k].look, 16, 34, 'idle', 1, k));

export function Gacha() {
  const gold = useAccount((x) => x.gold), pull = useAccount((x) => x.pull);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [cards, setCards] = useState<(MgCard | null)[]>([]);
  const [batch, setBatch] = useState(0);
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
    setBatch((b) => b + 1);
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
          <AnimatePresence>
            {fx && fg && (
              <motion.div key={fx.id} className={`${s.gfx} ${fx.g === 'UR' ? s.ur : ''}`} onClick={() => fxRes.current?.()} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.2 } }}
                style={{ '--gc': fg.c, '--r1': fx.g === 'UR' ? '#D9352B' : '#f2c14a', '--r2': fx.g === 'UR' ? '#1F57D6' : '#fff2cc' } as React.CSSProperties}>
                <motion.div className={s.flash} initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.5, delay: 0.1 }} />
                <motion.div className={s.gcard} initial={{ scale: 0.1, rotate: -25, y: 120 }} animate={{ scale: 1, rotate: 0, y: 0 }} exit={{ scale: 1.3, opacity: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 14, delay: 0.25 }}>
                  <PixelCanvas className="" width={32} height={36} draw={(c, t) => { c.clearRect(0, 0, 32, 36); drawActor(c, MG[fx.k].look, 16, 34, t % 16 < 8 ? 'idle' : 'shoot', t, fx.k); }} />
                  <div>
                    <motion.div className={s.gg} initial={{ scale: 4, opacity: 0, rotate: 15 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 520, damping: 13, delay: 0.6 }}>{fx.g}</motion.div>
                    <motion.div className={s.gn} initial={{ x: 30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.8 }}>{MG[fx.k].n} · {MG[fx.k].role}</motion.div>
                    <motion.div className={s.gd} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }}>★{TR[MG[fx.k].sp].n} 전문 · 스킬 {mgSkills(fx.k).join(', ')}</motion.div>
                  </div>
                </motion.div>
                {[...Array(16)].map((_, i) => {
                  const a = (i / 16) * Math.PI * 2;
                  return <motion.i key={i} className={s.spark} style={{ background: i % 2 ? fg.c : '#fff3c4' }} initial={{ x: 0, y: 0, scale: 1, opacity: 1 }} animate={{ x: Math.cos(a) * 260, y: Math.sin(a) * 150, scale: 0.2, opacity: 0 }} transition={{ duration: 1, delay: 0.55 + (i % 4) * 0.04, ease: 'easeOut' }} />;
                })}
              </motion.div>
            )}
          </AnimatePresence>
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
          {cards.map((c, i) => <FlipCard key={batch + '-' + i} c={c} i={i} />)}
        </div>
      </div>
    </section>
  );
}

/** 뽑은 카드: 뒷면이 차례로 깔리고, 공개되면 뒤집힌다. SR 이상은 빛나고, SSR·UR은 크게 튄다 */
function FlipCard({ c, i }: { c: MgCard | null; i: number }) {
  const big = c && (c.g === 'SSR' || c.g === 'UR'), shine = c && c.g !== 'N' && c.g !== 'R';
  return (
    <motion.div className={s.slot} initial={{ y: -60, opacity: 0, rotate: -10 }} animate={{ y: 0, opacity: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 22, delay: i * 0.04 }}>
      <motion.div className={s.flipper} initial={false} animate={{ rotateY: c ? 0 : 180, scale: big ? [1, 1.18, 1] : 1 }} transition={{ rotateY: { type: 'spring', stiffness: 260, damping: 20 }, scale: { duration: 0.5, delay: 0.2 } }}>
        <div className={`mcard ${s.face}`} style={c ? ({ '--gc': GR[c.g].c, '--gbg': GR[c.g].bg } as React.CSSProperties) : undefined}>
          {c && (
            <>
              <span className="gr" style={{ color: GR[c.g].c, background: '#fff' }}>{c.g}</span>
              <img className="sp" alt="" src={mgSprite(c.k)} />
              <b>{MG[c.k].n}</b>
              <span>{MG[c.k].role}</span>
            </>
          )}
        </div>
        <div className={`mcard back ${s.face} ${s.backf}`} aria-hidden="true" />
      </motion.div>
      {shine && <motion.i className={s.glow} style={{ '--gc': GR[c.g].c } as React.CSSProperties} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: [0, 1, 0.5], scale: [0.8, 1.15, 1] }} transition={{ duration: 0.8, delay: 0.15 }} aria-hidden="true" />}
    </motion.div>
  );
}
