/* 툴팁: data-tip이 붙은 요소에 마우스·포커스·탭하면 뜬다.
   "mg:매니저:훈련"이면 매니저 툴팁, 아니면 스킬·특성 툴팁 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { GR, SKMUL, SKP, TR, bondB } from '../data/balance';
import { MG, isMg } from '../data/managers';
import { SK } from '../data/skills';
import type { MgKey, TrainKey } from '../data/types';
import { G, hasGame } from '../engine/ctx';
import { gOf, skDamp, tdesc, trName } from '../engine/training';
import { mgCandidates } from '../engine/progression';
import { kindOf, isRare } from '../render/icons';
import { faceURL } from '../render/scenes';
import { mgSkills } from '../data/skills';
import { BoldN, Icon } from './Icon';
import s from './Tooltip.module.css';

const LAB = { sk: '스킬', body: '신체 특성 · 키·몸무게가 바뀌면 사라질 수 있음', stat: '능력치 특성', rare: '희귀 특성', grow: '육성 특성', pen: '페널티 특성 · 특성 개수·골드·평가 점수에 안 들어감' };

function NameTip({ n }: { n: string }) {
  const inc = hasGame() && G.inc.includes(n), k = kindOf(n);
  return (
    <>
      <div className={s.th}>
        <Icon n={n} big inc={inc} />
        <div>
          <b>{n}</b>
          {isRare(n) && <> <b className="rr">희귀</b></>}
          <br />
          <small>{LAB[k]}{SK[n] ? ' · ' + SK[n].s + ' 계열' : ''}</small>
        </div>
      </div>
      <div><BoldN t={SK[n] ? SK[n].d : tdesc(n)} /></div>
      {inc && <div className={s.tw}><b>미완성</b>: 더 성장하면 완성돼요. 지금은 효과 절반</div>}
    </>
  );
}
function MgTip({ k, tk }: { k: MgKey; tk: TrainKey | null }) {
  const m = MG[k], inGame = hasGame() && !G.done, gr = inGame ? gOf(k) : 'N', g = GR[gr], b = inGame ? G.bond[k] || 0 : 0, spec = tk ? m.sp === tk : false, box = Math.round(b / 10);
  let body = <div>스킬: {mgSkills(k).join(', ')}</div>;
  if (inGame) {
    const tb = tk ? (spec ? g.sp : g.tb) + bondB(b) : 0;
    let sk = null;
    if (spec || !tk) {
      const tri = !!tk && (G.sup[tk] || []).length === 3, p = Math.min(1, SKP[gr] * SKMUL * (b >= 100 ? 2 : 1) * (tri ? 2 : 1) * skDamp()), ok = mgCandidates(k);
      sk = (
        <>
          <div>스킬 확률 <b>{Math.round(p * 100)}%</b>{ok.length ? ': ' + ok.join(', ') : ''}</div>
          {!ok.length && <div className="tno">지금 배울 수 있는 스킬이 없어요</div>}
        </>
      );
    }
    body = (
      <>
        <div>인연 <b>{b}</b> <span className="bbar">{'■'.repeat(box)}<span className="off">{'□'.repeat(10 - box)}</span></span></div>
        {tk ? <div>훈련 효과 <b>+{Math.round(tb * 100)}%</b></div> : <div>전문 훈련 <b>+{Math.round((g.sp + bondB(b)) * 100)}%</b> · 그 외 <b>+{Math.round((g.tb + bondB(b)) * 100)}%</b></div>}
        {sk}
      </>
    );
  }
  return (
    <>
      <div className={s.th}>
        <img className="fimg" alt="" src={faceURL(k)} />
        <div>
          <b>{m.n}</b> · <b style={{ color: g.c }}>{gr}</b> · {m.role}
          <br />
          <small>전문: {m.sp === 'defense' ? trName('defense') : TR[m.sp].n}</small>
        </div>
      </div>
      {spec && <div className="tsp">★ 전문 훈련</div>}
      {body}
    </>
  );
}

export function Tooltip() {
  const [tip, setTip] = useState<{ v: string; el: HTMLElement } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const cur = useRef<HTMLElement | null>(null), shownAt = useRef(0);
  useEffect(() => {
    const show = (el: HTMLElement) => {
      cur.current = el;
      shownAt.current = Date.now();
      setTip({ v: el.dataset.tip || '', el });
    };
    const hide = () => {
      cur.current = null;
      setTip(null);
    };
    const find = (t: EventTarget | null) => (t instanceof Element ? (t.closest('[data-tip]') as HTMLElement | null) : null);
    const over = (e: MouseEvent) => {
      const el = find(e.target);
      if (el && el !== cur.current) show(el);
      else if (!el && cur.current) hide();
    };
    const fin = (e: FocusEvent) => {
      const el = find(e.target);
      if (el) show(el);
    };
    const click = (e: MouseEvent) => {
      const el = find(e.target);
      if (el) {
        e.stopPropagation();
        e.preventDefault();
        if (cur.current === el && Date.now() - shownAt.current > 400) hide();
        else show(el);
      } else if (cur.current) hide();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && cur.current) hide();
    };
    document.addEventListener('mouseover', over);
    document.addEventListener('focusin', fin);
    document.addEventListener('focusout', hide);
    document.addEventListener('click', click, true);
    document.addEventListener('keydown', key);
    window.addEventListener('scroll', hide, { passive: true });
    return () => {
      document.removeEventListener('mouseover', over);
      document.removeEventListener('focusin', fin);
      document.removeEventListener('focusout', hide);
      document.removeEventListener('click', click, true);
      document.removeEventListener('keydown', key);
      window.removeEventListener('scroll', hide);
    };
  }, []);
  useLayoutEffect(() => {
    const t = ref.current;
    if (!t || !tip) return;
    const r = tip.el.getBoundingClientRect(), w = t.offsetWidth, h = t.offsetHeight;
    const x = Math.min(window.innerWidth - w - 8, Math.max(8, r.left));
    let y = r.bottom + 6;
    if (y + h > window.innerHeight - 8) y = r.top - h - 6;
    t.style.left = x + 'px';
    t.style.top = Math.max(8, y) + 'px';
  }, [tip]);
  if (!tip) return null;
  let content;
  if (tip.v.startsWith('mg:')) {
    const [k, tk] = tip.v.slice(3).split(':');
    content = isMg(k) ? <MgTip k={k} tk={(tk || null) as TrainKey | null} /> : null;
  } else content = <NameTip n={tip.v} />;
  return (
    <div className={s.tip} ref={ref} role="tooltip">
      {content}
    </div>
  );
}
