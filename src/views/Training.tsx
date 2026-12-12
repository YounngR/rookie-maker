/* 육성 화면: 일정·체력 판, 도트 모니터, 대사창, 훈련 자석, 선수 카드 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CMD_STYLE, COND, GR, JER, OUT, POS, SN, SNS, TN, TR, bondB } from '../data/balance';
import { MG } from '../data/managers';
import { TRAININGS, type CmdKey, type TrainKey } from '../data/types';
import { G } from '../engine/ctx';
import { calc, costOf, failOf, gOf, gmul, lvOf, restRange, traitDiff, traits, trName } from '../engine/training';
import { week } from '../engine/progression';
import { drawActor } from '../render/sprites';
import { drawBg, faceURL, stage } from '../render/scenes';
import { drawHLfx } from '../render/highlight';
import { PixelCanvas } from '../render/PixelCanvas';
import { useAccount } from '../store/accountStore';
import { useGame } from '../store/gameStore';
import { Cutin, CutinBand } from '../ui/Cutin';
import { AnimatePresence, motion } from 'motion/react';
import { SaveBadge } from '../ui/SaveBadge';
import { Dialogue } from '../ui/Dialogue';
import { Chip } from '../ui/Icon';
import { StatBar } from '../ui/StatBar';
import { ask, modalOpen } from '../ui/Modal';
import { scoreText } from './Match';
import s from './Training.module.css';

const cx = (...a: (string | false | undefined)[]) => a.filter(Boolean).join(' ');
const PCW = () => window.innerWidth >= 1024;

function drawScene(c: CanvasRenderingContext2D, t: number, now: number) {
  const sc = stage.scene, me = stage.me;
  if (stage.hl && me && stage.mate) {
    drawHLfx(c, t, now, stage.hl, me, stage.mate);
    return;
  }
  drawBg(c, sc.bg, t);
  sc.npcs.forEach((k, i) => drawActor(c, MG[k].look, [40, 146, 20][i], 100, sc.npose || 'idle', t + i * 3, k));
  if (me) drawActor(c, me, 94, 100, sc.pose, t);
  if (sc.zz) {
    c.fillStyle = '#fff';
    c.font = '8px monospace';
    c.fillText('z'.repeat(1 + (t % 3)), 102, 58);
  }
}

/** 이번 주 목표 칸: 새 목표면 튀어나오고, 다 채우면 '달성'으로 바뀐다 */
function GoalChip({ stat, n, now, fresh }: { stat: string; n: number; now: number; fresh: boolean }) {
  const done = now >= n;
  return (
    <motion.span className={cx(s.goal, done && s.goalDone)} layout initial={fresh ? { scale: 0, rotate: -8, y: 40 } : false}
      animate={{ scale: 1, rotate: 0, y: 0, backgroundColor: fresh ? ['#fff3c4', '#ffffff', '#fff3c4', '#ffffff'] : undefined }}
      exit={{ scale: 0.6, opacity: 0, transition: { duration: 0.2 } }} transition={{ type: 'spring', stiffness: 420, damping: 16, backgroundColor: { duration: 1.6, delay: 0.3 } }}>
      목표 <b>{stat} +{n}</b> · 지금{' '}
      <motion.b key={now} className={s.gnum} initial={{ scale: 1.8, color: '#c22a20' }} animate={{ scale: 1, color: '#222428' }} transition={{ type: 'spring', stiffness: 500, damping: 14 }}>+{now}</motion.b>
      <AnimatePresence>
        {done && (
          <motion.span className={s.gok} initial={{ scale: 3, opacity: 0, rotate: -20 }} animate={{ scale: 1, opacity: 1, rotate: -6 }} transition={{ type: 'spring', stiffness: 500, damping: 14 }}>
            달성!
          </motion.span>
        )}
      </AnimatePresence>
    </motion.span>
  );
}

function Top() {
  useGame((x) => x.tick);
  const pulse = useGame((x) => x.goalPulse), quit = useGame((x) => x.quit);
  const set = useAccount((x) => x.set), setSettings = useAccount((x) => x.setSettings);
  const [open, setOpen] = useState(false);
  const [pk, setPk] = useState(0);
  useEffect(() => {
    if (pulse) setPk((v) => v + 1);
  }, [pulse]);
  const W = week(), tm = ['', '★', '◆', '★', '●'], p = G.sta, c = COND[G.cond], gl = G.goal;
  const doQuit = async () => {
    if (await ask('진짜 포기하겠습니까? 보상을 받으실 수 없습니다.', '예', '아니요')) quit();
  };
  return (
    <div className={cx('board', s.gtop)}>
      <div className={s.gt1}>
        <h2 className="pen">{G.inTour ? TN[G.tour]?.n : `${W}주차 · ${((G.turn - 1) % 3) + 1}턴째`}</h2>
        <span className={s.left}>남은 {Math.max(0, 25 - G.turn)}턴</span>
        <SaveBadge />
        <AnimatePresence mode="popLayout">
          {gl && <GoalChip key={pk} stat={SN[gl.stat]} n={gl.n} now={Math.max(0, G.s[gl.stat] - gl.start)} fresh={pk > 0} />}
        </AnimatePresence>
        <button className={cx('btn', s.gear)} aria-expanded={open} onClick={() => setOpen(!open)}>설정</button>
        <div className={cx(s.tools, open && s.toolsOpen)}>
          <button className={cx(set.auto && s.on)} aria-label={`대사 자동 넘김 ${set.auto ? '켬' : '끔'}`} onClick={() => setSettings({ auto: !set.auto })}>자동 {set.auto ? '켬' : '끔'}</button>
          <button className={cx(set.skip && s.on)} aria-label={`본 이벤트 빠르게 ${set.skip ? '켬' : '끔'}`} onClick={() => setSettings({ skip: !set.skip })}>빠르게 {set.skip ? '켬' : '끔'}</button>
          <button onClick={() => setSettings({ spd: set.spd === 1 ? 2 : set.spd === 2 ? 0 : 1 })}>경기 {set.spd === 0 ? '결과만' : '×' + set.spd}</button>
          <button className={cx(set.lite && s.on)} aria-label={`연출 간소화 ${set.lite ? '켬' : '끔'}`} onClick={() => setSettings({ lite: !set.lite })}>간소화 {set.lite ? '켬' : '끔'}</button>
          <button className={s.quit} onClick={doQuit}>포기</button>
        </div>
      </div>
      <div className={s.prog} aria-label="육성 진행">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((w) => (
          <span key={w} className={s.pw}>
            {w === W && <motion.span layoutId="nowWeek" className={s.nowBox} transition={{ type: 'spring', stiffness: 380, damping: 28 }} />}
            <span className={cx(s.pwl, w === W && s.pwOn)}>{w}주</span>
            <span className={s.cs}>
              {[1, 2, 3].map((i) => {
                const t = (w - 1) * 3 + i;
                return <motion.i key={i + (t < G.turn ? 'd' : t === G.turn ? 'c' : '')} className={cx(t < G.turn && s.d, t === G.turn && s.c, t % 6 === 0 && s.tr)} initial={t <= G.turn ? { scale: 0.2 } : false} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 600, damping: 15 }} />;
              })}
            </span>
          </span>
        ))}
      </div>
      <div className={s.gt2}>
        <div className={s.cal} aria-label="8주 일정">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((w) => (
            <i key={w} className={cx(w < W && s.done, w === W && s.now)}>{w}주{w % 2 === 0 && <small>{tm[w / 2]} 대회</small>}</i>
          ))}
        </div>
        <div className={s.gauge}>
          <span className={s.lbl}>체력</span>
          <div className="bar"><i style={{ width: p + '%', '--c': p > 50 ? '#2E9E50' : p > 25 ? '#F07B23' : '#D9352B' } as React.CSSProperties} /></div>
          <b>{Math.round(p)}</b>
        </div>
        <span className={s.lbl}>컨디션 <b className={s.mood} style={{ color: c[1] }}>{c[0]}</b></span>
        <span className={s.lbl}>주목도 <b>{G.hype}</b></span>
      </div>
    </div>
  );
}

function Commands() {
  useGame((x) => x.tick);
  const on = useGame((x) => x.cmdOn), command = useGame((x) => x.command);
  const mag = (k: CmdKey, col: string, bg2: string, r: string) => ({ '--mc': col, '--mbg': bg2, '--r': r }) as React.CSSProperties;
  const [mn, mx] = restRange(), tdRest = traitDiff(0, 0.3);
  return (
    <div className={cx('magnets', s.cmds)} data-cmds>
      {TRAININGS.map((k: TrainKey) => {
        const T = TR[k], sup = G.sup[k] || [], tri = sup.length === 3, fr = failOf(tri), ex = calc(k), td = traitDiff(0, T.dw), nm = trName(k);
        return (
          <button key={k} className={cx('mag', tri && on && s.tri)} style={mag(k, T.col, T.bg2, T.r)} data-k={k} disabled={!on} onClick={() => command(k)}>
            <span className={s.nm}><b>{nm.split('·').map((p, i, a) => <span key={i}>{p}{i < a.length - 1 && <>·<wbr /></>}</span>)}</b><span className="lv">Lv{lvOf(k)}</span></span>
            <small className={s.gn}>{Object.keys(ex).map((st) => `${SNS[st as keyof typeof SNS]}+${ex[st as keyof typeof ex]}`).join(' ')}</small>
            <small className={s.cr}>
              체력 -{Math.round(costOf(k) * (tri ? 0.5 : 1))}{tri ? ' 트리플' : ''}
              <span className={s.faces}>
                {sup.map((n) => (
                  <i key={n} className={cx('face', MG[n].sp === k && 'sp')} data-tip={`mg:${n}:${k}`} tabIndex={0} role="img" aria-label={`${MG[n].n}${MG[n].sp === k ? ' 전문 훈련' : ''}`} style={{ '--fc': GR[gOf(n)].c, backgroundImage: `url(${faceURL(n)})` } as React.CSSProperties} />
                ))}
              </span>
            </small>
            {fr > 0 && <small className="fr">실패 {fr}% · 성공 ×{gmul(fr).toFixed(1)}</small>}
            {td && <small className="fr">주의: {td}</small>}
          </button>
        );
      })}
      <button className="mag" style={mag('rest', CMD_STYLE.rest.col, CMD_STYLE.rest.bg2, CMD_STYLE.rest.r)} data-k="rest" disabled={!on} onClick={() => command('rest')}>
        <span className={s.nm}><b>휴식</b></span><small>체력 +{mn}~{mx}</small><small>가끔 컨디션↑</small>{tdRest && <small className="fr">주의: {tdRest}</small>}
      </button>
      <button className="mag" style={mag('out', CMD_STYLE.out.col, CMD_STYLE.out.bg2, CMD_STYLE.out.r)} data-k="out" disabled={!on} onClick={() => command('out')}>
        <span className={s.nm}><b>외출</b></span><small>컨디션↑ 체력+10</small><small>인연 +12</small><small className="fr">{G.outs >= OUT.warnAt ? `외출 ${G.outs}번째. 너무 잦으면 페널티` : ''}</small>
      </button>
    </div>
  );
}

function Side() {
  useGame((x) => x.tick);
  const [open, setOpen] = useState(false);
  const [pc, setPc] = useState(PCW());
  useEffect(() => {
    const r = () => setPc(PCW());
    window.addEventListener('resize', r);
    return () => window.removeEventListener('resize', r);
  }, []);
  const P = G.P, b = G.b, tl = traits();
  return (
    <aside className={cx('board', s.side)}>
      <details className={s.sd} open={open || pc} onToggle={(e) => !pc && setOpen((e.target as HTMLDetailsElement).open)}>
        <summary>능력치 · 특성 · 스킬 · 매니저</summary>
        <div className={s.sdb}>
          <div className={s.mini} style={{ '--jc': JER[P.jer][0] } as React.CSSProperties}>
            <div className="in">
              <div className="tname">{P.name}</div>
              <div className="tbody">{POS[G.pos].n} · {b.h}cm · {b.w}kg · 성장판 {b.h - b.h0 < b.grow ? b.plate : '닫힘'}</div>
              <StatBar s={G.s} compact />
            </div>
          </div>
          <div>
            <div className={cx('pen', s.note)}>특성</div>
            <div>{tl.length ? tl.map((n) => <Chip key={n} n={n} />) : <span className="chip">아직 없음</span>}</div>
          </div>
          {G.clock > 0 && <div className="chip">되감기권 {G.clock}장</div>}
          <div>
            <div className={cx('pen', s.note)}>스킬</div>
            <div>{G.skills.length ? G.skills.map((n) => <Chip key={n} n={n} inc={G.inc.includes(n)} />) : <span className="chip">아직 없음</span>}</div>
          </div>
          <div>
            <div className={cx('pen', s.note)}>매니저 인연</div>
            {!G.deck.length && <span className="chip">매니저 없이 입소</span>}
            {G.deck.map((k) => {
              const m = MG[k], g = GR[gOf(k)], v = G.bond[k] || 0;
              return (
                <div key={k}>
                  <div className={s.bond}>
                    <span className={s.bmg} data-tip={`mg:${k}:`} tabIndex={0}>
                      <i className="face sm" style={{ '--fc': g.c, backgroundImage: `url(${faceURL(k)})` } as React.CSSProperties} />
                      <span className="gr" style={{ color: g.c, background: g.bg }}>{gOf(k)}</span> {m.n}
                    </span>
                    <div className="bar"><i style={{ width: v + '%', '--c': g.c } as React.CSSProperties} /></div>
                    <span>{v}</span>
                  </div>
                  <div className={s.bnote}>함께 훈련 시 +{Math.round(bondB(v) * 100)}%{v >= 100 ? ' (최고)' : ''}</div>
                </div>
              );
            })}
          </div>
        </div>
      </details>
    </aside>
  );
}

/** 도트 화면은 정수 배율로만 키운다 */
function useFit(game: React.RefObject<HTMLElement>, inMatch: boolean) {
  useLayoutEffect(() => {
    const fit = () => {
      const g = game.current;
      if (!g) return;
      const q = (sel: string) => {
        const e = g.querySelector(sel) as HTMLElement | null;
        return e && getComputedStyle(e).display !== 'none' ? e.offsetHeight : 0;
      };
      let sc: number;
      const setV = (v: number) => {
        g.style.setProperty('--sw', 192 * v + 'px');
        g.style.setProperty('--sh', 108 * v + 'px');
      };
      if (window.innerWidth >= 1024) {
        const gtop = q('[data-gtop]'), dlg = q('[data-dialog]'), cmds = q('[data-cmds]');
        void dlg;
        /* 오른쪽 칸 폭(--rw)만 빼고 남는 자리를 전부 연출 화면에 */
        const rw = Math.min(400, Math.max(300, window.innerWidth * 0.24));
        const res = gtop + (inMatch ? 0 : cmds) + 48, colW = window.innerWidth - rw - 14 - 40;
        sc = Math.max(2, Math.floor(Math.min(colW / 192, (window.innerHeight - res) / 108)));
        for (; sc > 2; sc--) {
          setV(sc);
          if (document.documentElement.scrollHeight <= window.innerHeight + 2) break;
        }
        setV(sc);
      } else {
        const w = document.documentElement.clientWidth - 6;
        sc = Math.floor(w / 192);
        if (sc < 2) {
          g.style.setProperty('--sw', '100%');
          g.style.setProperty('--sh', Math.round((w * 108) / 192) + 'px');
          return;
        }
        setV(sc);
      }
    };
    /* 머리말이 숨겨진 뒤(ingame) 한 번 더 맞춘다 */
    let busy = false;
    const later = () => {
      if (busy) return;
      busy = true;
      requestAnimationFrame(() => {
        busy = false;
        fit();
      });
    };
    document.body.classList.add('ingame');
    fit();
    later();
    window.addEventListener('resize', later);
    return () => window.removeEventListener('resize', later);
  }, [game, inMatch]);
}

export function Training() {
  const cut = useGame((x) => x.cut), match = useGame((x) => x.match), band = useGame((x) => x.band), toast = useGame((x) => x.toast);
  const dlgKind = useGame((x) => x.dialog.kind);
  const ref = useRef<HTMLElement>(null);
  const inMatch = dlgKind === 'match' && !!match;
  useFit(ref, inMatch);
  /* 단축키: 1~9 선택지(없으면 훈련), 스페이스·엔터 다음, 컷인 닫기 */
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest('input,textarea')) return;
      if (modalOpen()) return;
      const st = useGame.getState();
      if (e.key === 'Escape') {
        if (st.cut) st.closeCut();
        return;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        if (st.cut) {
          e.preventDefault();
          st.closeCut();
        } else if (st.dialog.kind === 'say') {
          e.preventDefault();
          (document.querySelector('[data-next]') as HTMLButtonElement | null)?.click();
        }
        return;
      }
      if (/^[1-9]$/.test(e.key)) {
        const i = +e.key - 1;
        if (st.dialog.kind === 'choose') {
          if (i < st.dialog.opts.length) {
            e.preventDefault();
            (document.querySelector(`[data-choice="${i}"]`) as HTMLButtonElement | null)?.click();
          }
          return;
        }
        if (st.cmdOn) {
          const bs = [...document.querySelectorAll('[data-cmds] button:not([disabled])')] as HTMLButtonElement[];
          if (bs[i]) {
            e.preventDefault();
            bs[i].click();
          }
        }
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  return (
    <section className={cx(s.game, inMatch && s.match)} ref={ref}>
      <div data-gtop style={{ gridArea: 'top' }}><Top /></div>
      <div className={cx('monitor', s.gscene)}>
        <div className="screen">
          <PixelCanvas className={cx('px', s.cv)} draw={drawScene} label="육성 장면" />
          {match && <div className={s.sb}>{scoreText(match)}</div>}
          {band && <CutinBand cut={band} key={band.id2} />}
          {toast && <div className={s.toast} key={toast.id} role="status">{toast.text}</div>}
          <AnimatePresence mode="wait">{cut && <Cutin cut={cut} key={cut.id2} />}</AnimatePresence>
        </div>
      </div>
      <Dialogue />
      <Commands />
      <Side />
    </section>
  );
}
