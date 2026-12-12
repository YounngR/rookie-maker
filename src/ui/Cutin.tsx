/* 컷인: 스킬·특성 획득, 새로운 주, 이번 주 목표. 누르거나 시간이 지나면 닫힌다.
   연출은 Motion(motion/react)으로: 띠가 열리고, 빛이 지나가고, 이름이 한 글자씩 튀어나온다 */
import { useEffect } from 'react';
import { motion } from 'motion/react';
import { GR, TURNS } from '../data/balance';
import { MG } from '../data/managers';
import { SK } from '../data/skills';
import { BT, TD } from '../data/traits';
import { drawActor } from '../render/sprites';
import { stage } from '../render/scenes';
import { PixelCanvas } from '../render/PixelCanvas';
import { useGame, type CutView } from '../store/gameStore';
import { BoldN, Icon } from './Icon';
import s from './Cutin.module.css';

const COLOR = (g: string) =>
  g === 'P' ? { c: '#5d626b', bg: '#eceef1' } : g === 'W' ? { c: '#1F57D6', bg: '#e6edff' } : g === 'Q' ? { c: '#b8860b', bg: '#fff3c4' } : GR[g as keyof typeof GR] || GR.SSR;
const LABEL = (g: string) => (g === 'T' ? '특성' : g === 'P' ? '페널티' : g === 'W' ? '일정' : g === 'Q' ? '목표' : g);
const pop = { type: 'spring', stiffness: 520, damping: 18 } as const;

/** 이름을 한 글자씩 튀어나오게 */
function Letters({ t, delay = 0, step = 0.035 }: { t: string; delay?: number; step?: number }) {
  return (
    <>
      {[...t].map((ch, i) => (
        <motion.span key={i} className={s.ch} initial={{ y: 18, opacity: 0, scale: 0.4 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ ...pop, delay: delay + i * step }}>
          {ch === ' ' ? ' ' : ch}
        </motion.span>
      ))}
    </>
  );
}

/** 희귀 등급 반짝이 */
const SPARKS = [...Array(14)].map((_, i) => ({ a: (i / 14) * Math.PI * 2, d: 70 + (i % 3) * 30, z: 6 + (i % 4) * 2 }));
function Sparks({ col }: { col: string }) {
  return (
    <div className={s.sparks} aria-hidden="true">
      {SPARKS.map((p, i) => (
        <motion.i key={i} style={{ background: i % 2 ? col : '#fff3c4', width: p.z, height: p.z }} initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
          animate={{ x: Math.cos(p.a) * p.d * 2.2, y: Math.sin(p.a) * p.d, opacity: 0, scale: 0.2 }} transition={{ duration: 0.9, delay: 0.25 + (i % 5) * 0.03, ease: 'easeOut' }} />
      ))}
    </div>
  );
}

function Actors({ cut }: { cut: CutView }) {
  const n = cut.mgs.length;
  return (
    <PixelCanvas className={s.cv} width={96} height={40} draw={(c, t) => {
      c.clearRect(0, 0, 96, 40);
      cut.mgs.forEach((k, i) => {
        const o = k === 'me' ? stage.me : MG[k].look;
        if (o) drawActor(c, o, n === 1 ? 48 : 18 + i * 30, 38, k === 'me' ? 'shoot' : 'idle', t + i * 2, k === 'me' ? null : k);
      });
    }} />
  );
}

/* ---------- 새로운 주: 사선 띠가 양쪽에서 들어오고 큰 글자가 미끄러져 온다 ---------- */
function WeekCut({ cut }: { cut: CutView }) {
  const w = parseInt(cut.name) || 1;
  return (
    <>
      <motion.div className={`${s.stripe} ${s.st1}`} initial={{ x: '-110%' }} animate={{ x: 0 }} exit={{ x: '110%' }} transition={{ type: 'spring', stiffness: 260, damping: 26 }} />
      <motion.div className={`${s.stripe} ${s.st2}`} initial={{ x: '110%' }} animate={{ x: 0 }} exit={{ x: '-110%' }} transition={{ type: 'spring', stiffness: 260, damping: 26, delay: 0.06 }} />
      <div className={s.wk}>
        <motion.div className={s.wkBig} initial={{ x: 240, skewX: -20, opacity: 0 }} animate={{ x: 0, skewX: -8, opacity: 1 }} exit={{ x: -240, opacity: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 20, delay: 0.12 }}>
          {cut.name}
        </motion.div>
        <div className={s.pips} aria-hidden="true">
          {[...Array(8)].map((_, i) => (
            <motion.i key={i} className={i < w - 1 ? s.pd : i === w - 1 ? s.pn : ''} initial={{ scale: 0, y: 8 }} animate={{ scale: i === w - 1 ? [0, 1.6, 1] : 1, y: 0 }} transition={{ delay: 0.25 + i * 0.04, duration: i === w - 1 ? 0.5 : 0.2 }} />
          ))}
        </div>
        <motion.div className={s.wkSub} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.55 }}>
          {cut.desc}
        </motion.div>
        {w === 8 && <motion.div className={s.last} initial={{ scale: 3, opacity: 0, rotate: -12 }} animate={{ scale: 1, opacity: 1, rotate: -6 }} transition={{ ...pop, delay: 0.7 }}>FINAL WEEK</motion.div>}
      </div>
      <span className={s.sr}>{TURNS}턴 중 {cut.kind}</span>
    </>
  );
}

/* ---------- 이번 주 목표: 퀘스트 쪽지가 떨어지고 도장이 찍힌다. 닫히면 위쪽 목표 칸으로 날아간다 ---------- */
function QuestCut({ cut }: { cut: CutView }) {
  return (
    <motion.div className={s.quest} initial={{ y: -260, rotate: -8 }} animate={{ y: 0, rotate: -2 }} exit={{ y: -320, x: 60, scale: 0.25, opacity: 0, transition: { duration: 0.35, ease: 'easeIn' } }} transition={{ type: 'spring', stiffness: 340, damping: 16 }}>
      <div className={s.qHead}>
        <motion.span className={s.qNew} initial={{ scale: 0 }} animate={{ scale: [0, 1.4, 1] }} transition={{ delay: 0.35, duration: 0.4 }}>NEW</motion.span>
        <span>{cut.kind}</span>
      </div>
      <div className={s.qName}><Letters t={cut.name} delay={0.3} step={0.05} /></div>
      <div className={s.qDesc}>{cut.desc}</div>
      <motion.div className={s.stamp} initial={{ scale: 3.2, opacity: 0, rotate: 18 }} animate={{ scale: 1, opacity: 1, rotate: 12 }} transition={{ ...pop, delay: 0.75 }}>QUEST</motion.div>
    </motion.div>
  );
}

/* ---------- 획득: 띠가 열리고 빛이 지나간 뒤 아이콘·이름이 튀어나온다 ---------- */
function GetCut({ cut, gr }: { cut: CutView; gr: { c: string } }) {
  const rare = cut.g === 'UR' || cut.g === 'SSR', pen = cut.g === 'P';
  const iconOK = !!(SK[cut.name] || BT[cut.name] || TD[cut.name] || cut.name.endsWith('한계 돌파'));
  return (
    <>
      {rare && <motion.div className={s.rays} aria-hidden="true" initial={{ opacity: 0, scale: 0.4, rotate: 0 }} animate={{ opacity: 0.9, scale: 1, rotate: 90 }} exit={{ opacity: 0 }} transition={{ opacity: { duration: 0.3 }, scale: { duration: 0.4 }, rotate: { duration: 6, ease: 'linear' } }} />}
      <motion.div className={s.bandw} initial={{ scaleY: 0 }} animate={pen ? { scaleY: 1, x: [0, -8, 8, -5, 5, 0] } : { scaleY: 1 }} exit={{ scaleY: 0, opacity: 0, transition: { duration: 0.18 } }}
        transition={{ scaleY: { type: 'spring', stiffness: 420, damping: 24 }, x: { delay: 0.3, duration: 0.4 } }}>
        {!pen && <motion.i className={s.shine} aria-hidden="true" initial={{ x: '-120%' }} animate={{ x: '320%' }} transition={{ delay: 0.2, duration: 0.6, ease: 'easeInOut' }} />}
        <motion.div initial={{ x: -40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.12, type: 'spring', stiffness: 300, damping: 22 }}>
          <Actors cut={cut} />
        </motion.div>
        <div>
          <motion.span className="gr" style={{ color: gr.c, display: 'inline-block' }} initial={{ scale: 2.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ ...pop, delay: 0.18 }}>{LABEL(cut.g)}</motion.span>{' '}
          <motion.span className={s.k} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25 }}>{cut.kind}</motion.span>
          <div className={s.nm}>
            {iconOK && (
              <motion.span className={s.icw} initial={{ scale: 0, rotate: -180 }} animate={{ scale: [0, 1.5, 1], rotate: 0 }} transition={{ delay: 0.28, duration: 0.5 }}>
                <Icon n={cut.name} big />
              </motion.span>
            )}
            <Letters t={cut.name} delay={0.32} />
          </div>
          <motion.div className={s.ds} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}><BoldN t={cut.desc} /></motion.div>
        </div>
      </motion.div>
      {rare && <Sparks col={gr.c} />}
    </>
  );
}

export function Cutin({ cut }: { cut: CutView }) {
  const close = useGame((x) => x.closeCut);
  useEffect(() => {
    const tm = setTimeout(close, cut.dur);
    return () => clearTimeout(tm);
  }, [cut.id2, cut.dur, close]);
  const gr = COLOR(cut.g);
  return (
    <motion.div className={`${s.cut} ${cut.g === 'W' ? s.cutW : ''}`} data-cut onClick={close} role="dialog" aria-label={`${cut.kind} ${cut.name}`}
      style={{ '--gc': gr.c, '--gbg': gr.bg } as React.CSSProperties} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.25, delay: 0.1 } }} transition={{ duration: 0.15 }}>
      {(cut.g === 'UR' || cut.g === 'SSR') && <motion.div className={s.flash} aria-hidden="true" initial={{ opacity: 0.9 }} animate={{ opacity: 0 }} transition={{ duration: 0.45 }} />}
      {cut.g === 'W' ? <WeekCut cut={cut} /> : cut.g === 'Q' ? <QuestCut cut={cut} /> : <GetCut cut={cut} gr={gr} />}
    </motion.div>
  );
}
