/* 결과: 선수 카드, 엔딩, 대회 기록, 보상. 카드는 이미 보관함에 저장됨 */
import { GR, JER, POS, SN } from '../data/balance';
import { ENDS } from '../data/endings';
import { G } from '../engine/ctx';
import { drawActor } from '../render/sprites';
import { drawBg, endScene, look } from '../render/scenes';
import { PixelCanvas } from '../render/PixelCanvas';
import { useGame } from '../store/gameStore';
import { Chip } from '../ui/Icon';
import { StatBar } from '../ui/StatBar';
import { ftin } from './Setup';
import { animate, motion, useMotionValue, useTransform } from 'motion/react';
import { useEffect } from 'react';
import s from './Result.module.css';

/** 골드가 0부터 올라가는 숫자 */
function CountUp({ to, delay = 0 }: { to: number; delay?: number }) {
  const v = useMotionValue(0), t = useTransform(v, (x) => Math.round(x).toLocaleString());
  useEffect(() => {
    const a = animate(v, to, { duration: 1.2, delay, ease: 'easeOut' });
    return () => a.stop();
  }, [to, delay, v]);
  return <motion.span>{t}</motion.span>;
}

export function Result({ onNew }: { onNew: () => void }) {
  const r = useGame((x) => x.result), go = useGame((x) => x.go);
  if (!r) return null;
  const c = r.card, g = GR[c.rank], E0 = ENDS[r.ending - 1], me = look({ name: c.name, ...c.look }, { h: c.h, w: c.w });
  return (
    <section className={`board ${s.rs}`} data-result>
      <div className={s.cardCol}>
        <motion.div className={s.get} initial={{ y: -30, opacity: 0, scale: 0.6 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 15, delay: 0.9 }}>선수 카드 획득!</motion.div>
        <motion.div className="tcard" style={{ '--jc': JER[c.look.jer][0] } as React.CSSProperties} initial={{ rotateY: 90, scale: 0.6, opacity: 0 }} animate={{ rotateY: 0, scale: 1, opacity: 1, rotate: -1.2 }} transition={{ type: 'spring', stiffness: 160, damping: 16 }}>
          <div className="thead"><span className="no">#{c.num}</span><span style={{ color: g.c, background: g.bg, borderColor: g.c }}>{c.rank} 카드</span></div>
          <div className="in">
            <PixelCanvas draw={(x, t) => { drawBg(x, 'arena', t); drawActor(x, me, 96, 100, t % 32 < 16 ? 'shoot' : 'idle', t); }} label="선수 카드" />
            <div className="tname">{c.name}</div>
            <div className="tbody">{POS[c.pos].n} · {c.h}cm ({ftin(c.h)}) · {c.w}kg · OVR {c.ovr}</div>
            <StatBar s={c.stats} />
            <div style={{ marginTop: 10 }}>{[...c.traits, ...c.skills].length ? [...c.traits, ...c.skills].map((n) => <Chip key={n} n={n} inc={c.inc.includes(n)} />) : <span className="chip">특성·스킬 없음</span>}</div>
          </div>
        </motion.div>
        {(c.rank === 'UR' || c.rank === 'SSR') && <motion.i className={s.burst} style={{ '--gc': g.c } as React.CSSProperties} initial={{ opacity: 0, scale: 0.3 }} animate={{ opacity: [0, 0.9, 0.35], scale: [0.3, 1.2, 1], rotate: 45 }} transition={{ duration: 1.4, delay: 0.5 }} aria-hidden="true" />}
      </div>
      <div>
        <div className={s.head}>
          <motion.div className={s.big} style={{ color: g.c }} initial={{ scale: 4, opacity: 0, rotate: -20 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 12, delay: 0.55 }}>{c.rank}</motion.div>
          <div><div className={`pen ${s.ovrL}`}>종합 OVR</div><div className={s.ovr}><CountUp to={c.ovr} delay={0.4} /></div></div>
        </div>
        <h2 className={`pen ${s.pick}`}>{r.ending >= 16 ? '히든 · ' : ''}{E0[2]}</h2>
        <p className={s.endl}>{E0[3]}</p>
        <PixelCanvas className={`px ${s.endc}`} draw={(x, t) => endScene(x, t, E0, me)} label={E0[2]} />
        <div className={s.tlog}>
          {G && G.games.length ? G.games.map((x, i) => (
            <div key={i}>{x.n}: {x.us}:{x.op} {x.win ? '승' : '패'}{x.mvp ? ' · MVP' : ''} · {x.st.pts}점 {x.st.reb}리바 {x.st.ast}어시 · 자유투 {x.st.ftm}/{x.st.fta} · 스크린 {x.st.sa}{x.out ? ' · 5반칙 퇴장' : ''}{x.mu ? ` · 매치업 ${x.mu}` : ''}</div>
          )) : <div>대회 기록 없음</div>}
        </div>
        <motion.div className={`cc ${s.reward}`} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 16, delay: 1.1 }}><b>육성 보상 +<CountUp to={r.gold} delay={1.2} />골드</b><br />{r.reward.map((x) => `${x[0]} +${x[1]}`).join(' · ')}</motion.div>
        <p className={`pen ${s.scout}`}>스카우트 메모: {SN[r.top]}은(는) 바로 써먹는다. {SN[r.weak]}은(는) 연습하라고 전해 줘요.</p>
        <div className={s.row}>
          <button className="btn" style={{ flex: '1 1 140px' }} onClick={onNew}>새 선수 육성</button>
          <button className="btn" style={{ flex: '1 1 120px' }} onClick={() => go('menu')}>메인 메뉴</button>
        </div>
        <p style={{ marginTop: 8 }}>카드를 보관함에 저장했어요.</p>
      </div>
    </section>
  );
}
