/* 컷인 (Motion). 템플릿: 희귀(경기 중 희귀 스킬·육성 중 획득), 일반(경기 중 스킬 띠), 새로운 주, 이번 주 목표.
   누르거나 시간이 지나면 닫힌다. 일반 템플릿은 경기를 멈추지 않는다 */
import { useEffect, useMemo } from 'react';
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

/* ---------- 희귀 템플릿 (경기 중 희귀 스킬, 육성 중 획득) ----------
   어두워짐 → 실루엣 확대 등장 → 이름이 쾅 찍히며 흔들림 → 섬광 → 복귀 (약 2초) */
function Silhouette({ cut, col }: { cut: CutView; col: string }) {
  const off = useMemo(() => (typeof document === 'undefined' ? null : document.createElement('canvas')), []);
  const who = cut.mgs[0] || 'me';
  return (
    <PixelCanvas className={s.sil} width={32} height={48} label="" draw={(c, t) => {
      c.clearRect(0, 0, 32, 48);
      const o = who === 'me' ? stage.me : MG[who].look;
      if (!o || !off) return;
      off.width = 32;
      off.height = 48;
      const x = off.getContext('2d') as CanvasRenderingContext2D;
      drawActor(x, o, 16, 47, 'shoot', t, who === 'me' ? null : who);
      x.globalCompositeOperation = 'source-in';
      /* 테두리 색으로 한 번, 1px씩 밀어서 찍고 그 위에 검은 실루엣 */
      x.fillStyle = col;
      x.fillRect(0, 0, 32, 48);
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) c.drawImage(off, dx, dy);
      x.fillStyle = '#16171a';
      x.fillRect(0, 0, 32, 48);
      c.drawImage(off, 0, 0);
    }} />
  );
}
function RareCut({ cut, gr }: { cut: CutView; gr: { c: string } }) {
  const pen = cut.g === 'P';
  const iconOK = !!(SK[cut.name] || BT[cut.name] || TD[cut.name] || cut.name.endsWith('한계 돌파'));
  return (
    <>
      <motion.div className={s.dark} aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }} />
      {!pen && <motion.div className={s.rays} aria-hidden="true" initial={{ opacity: 0, scale: 0.4, rotate: 0 }} animate={{ opacity: 0.85, scale: 1, rotate: 60 }} transition={{ opacity: { delay: 0.2, duration: 0.3 }, scale: { delay: 0.2, duration: 0.4 }, rotate: { duration: 3, ease: 'linear' } }} />}
      <motion.div className={s.rare} initial={{ x: 0 }} animate={{ x: [0, 0, -7, 7, -4, 4, 0] }} transition={{ duration: 0.35, delay: 0.62, times: [0, 0.01, 0.2, 0.4, 0.6, 0.8, 1] }}>
        <motion.div className={s.silw} initial={{ scale: 0.3, x: 60, opacity: 0 }} animate={{ scale: [0.3, 1.15, 1], x: 0, opacity: 1 }} transition={{ delay: 0.15, duration: 0.45, ease: 'easeOut' }}>
          <Silhouette cut={cut} col={gr.c} />
        </motion.div>
        <motion.div className={s.plate} initial={{ scale: 2.6, opacity: 0, rotate: -6 }} animate={{ scale: 1, opacity: 1, rotate: -2 }} transition={{ type: 'spring', stiffness: 600, damping: 16, delay: 0.55 }}>
          <div className={s.pk}><span className="gr" style={{ color: gr.c }}>{LABEL(cut.g)}</span> {cut.kind}</div>
          <div className={s.nm}>{iconOK && <span className={s.icw}><Icon n={cut.name} big /></span>}{cut.name}</div>
          <div className={s.ds}><BoldN t={cut.desc} /></div>
        </motion.div>
      </motion.div>
      {!pen && <motion.div className={s.flash} aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: [0, 0.95, 0] }} transition={{ delay: 1.15, duration: 0.35, times: [0, 0.3, 1] }} />}
    </>
  );
}

/** 일반 템플릿: 위쪽 띠에 스킬 이름이 옆에서 들어왔다 빠진다 (0.8초, 경기는 계속) */
export function CutinBand({ cut }: { cut: CutView }) {
  const gr = COLOR(cut.g);
  return (
    <motion.div className={s.band} role="status" aria-label={`${cut.kind} ${cut.name}`} style={{ '--gc': gr.c } as React.CSSProperties}
      initial={{ x: '-105%' }} animate={{ x: ['-105%', '0%', '0%', '105%'] }} transition={{ duration: cut.dur / 1000, times: [0, 0.22, 0.78, 1], ease: 'easeOut' }}>
      <span className={s.bandK}>◆</span>
      {SK[cut.name] && <Icon n={cut.name} />}
      <b>{cut.name}</b>
    </motion.div>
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
    <motion.div className={`${s.cut} ${cut.tpl === 'week' ? s.cutW : cut.tpl === 'rare' ? s.cutR : ''}`} data-cut onClick={close} role="dialog" aria-label={`${cut.kind} ${cut.name}`}
      style={{ '--gc': gr.c, '--gbg': gr.bg } as React.CSSProperties} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.25, delay: 0.1 } }} transition={{ duration: 0.15 }}>
      {cut.tpl === 'week' ? <WeekCut cut={cut} /> : cut.tpl === 'quest' ? <QuestCut cut={cut} /> : <RareCut cut={cut} gr={gr} />}
    </motion.div>
  );
}
