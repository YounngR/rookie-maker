/* 도감: 엔딩, 조우 이벤트, 스킬, 특성. 얻기 전엔 힌트만, 숫자 대신 방향만 */
import { useEffect, useRef, useState } from 'react';
import { SN } from '../data/balance';
import { allTraits } from '../data/catalog';
import { ENDCOND, ENDS, KINDN, URIDS } from '../data/endings';
import { LEG, SK } from '../data/skills';
import { BT, PEN, STT, TCOND, TRH } from '../data/traits';
import { STATS } from '../data/types';
import { EV, EVI } from '../engine/events';
import type { EvDef } from '../data/events';
import { condText } from '../engine/progression';
import { tdesc } from '../engine/training';
import { isRare, LIMK } from '../render/icons';
import { DEFB, endScene, legSil, look } from '../render/scenes';
import { PixelCanvas } from '../render/PixelCanvas';
import { useAccount } from '../store/accountStore';
import { BoldN, EvIcon, Icon } from '../ui/Icon';
import s from './Codex.module.css';

type Tab = 'end' | 'ev' | 'sk' | 'tr';
const cx = (...a: (string | false | undefined)[]) => a.filter(Boolean).join(' ');
const evKind = (e: EvDef) => (e.kind === 'sp' && URIDS.includes(e.id) ? 'ur' : e.kind);
/* 한국어 조사 */
const jo = (w: string, a: string, b: string) => {
  const c = w.charCodeAt(w.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return w + b;
  return w + ((c - 0xac00) % 28 ? a : b);
};
const lvW = (v: number) => (v >= 90 ? '끝까지 가깝게' : v >= 82 ? '아주 높게' : v >= 72 ? '높게' : v >= 62 ? '꽤' : '조금');
export function skHint(n: string) {
  const sk = SK[n], c = sk.c, p: string[] = [];
  if (sk.auto) return '3점을 끝까지 키우면 저절로 익혀요';
  if (c.r) p.push((Object.keys(c.r) as (keyof typeof SN)[]).map((k) => `${jo(SN[k], '을', '를')} ${lvW(c.r?.[k] as number)}`).join(', ') + ' 키우면');
  if (c.alt) {
    const lv = lvW(Math.min(...c.alt.map((o) => Math.max(...(Object.values(o) as number[])))));
    p.push(`${c.alt.map((o) => (Object.keys(o) as (keyof typeof SN)[]).map((k) => SN[k]).join('·')).join('이나 ')} 중 하나를 ${lv} 키우면`);
  }
  if (c.xd) {
    if (c.xd.includes('키')) p.push('키가 커야 해요');
    else if (c.xd.includes('체중')) p.push('몸이 무거워야 해요');
    else if (c.xd.includes('센터')) p.push('빅맨만 배울 수 있어요');
    else if (c.xd.includes('웨이트')) p.push('웨이트 훈련을 자주 하면');
    else p.push('포지션마다 키울 능력치가 달라요');
  }
  let h = p.join(' · ');
  if (sk.up) h = `${jo(sk.up, '을', '를')} 익힌 뒤 더 갈고닦으면 · ` + h;
  return h;
}
export function trHint(n: string) {
  if (TRH[n]) return TRH[n];
  if (BT[n]) return '키와 몸무게, 포지션에 따라 생기고 사라져요';
  const lk = LIMK(n);
  if (lk) return `${jo(SN[lk], '을', '를')} 끝까지 키우면`;
  const k = STATS.find((x) => STT[x].includes(n));
  if (k) return `${jo(SN[k], '을', '를')} 아주 높게 키우면${STT[k][1] === n ? ' (특정 포지션만)' : STT[k][1] ? ' (특정 포지션은 다른 특성)' : ''}`;
  return '?';
}
function trCond(n: string) {
  if (BT[n]) return '키·몸무게와 포지션';
  if (TCOND[n]) return TCOND[n];
  if (n.endsWith('한계 돌파')) return n.replace(' 한계 돌파', '') + ' 99';
  const k = STATS.find((x) => STT[x].includes(n));
  if (!k) return '';
  if (n === '괴물 피지컬') return '운동능력 95';
  if (n === '야전사령관') return '패스 92(PG) / 88(SG·SF)';
  if (n === '포인트 포워드') return '센터·파워포워드, 패스 85';
  return `${SN[k]} 88(포지션 핵심) / 85`;
}
/** 이벤트 결과는 숫자 없이 방향만 */
export function vague(t: string) {
  const luck = /(^|\s)\d+%\s/.test(t) && !t.includes('/');
  let x = String(t).replace(/(^|[\s/])\d+%\s+/g, '$1');
  x = x.replace(/\s*\+\d+(?:\.\d+)?\s*(?:kg|cm|%p|%)?/g, '↑').replace(/\s*-\d+(?:\.\d+)?\s*(?:kg|cm|%p|%)?/g, '↓').replace(/\s*×\s*\d+(?:\.\d+)?/g, '↑');
  x = x.replace(/ 상승/g, '↑').replace(/ 하락/g, '↓').replace(/\s*\/\s*/g, ' 또는 ').replace(/\s{2,}/g, ' ').trim();
  return luck ? '운이 좋으면 ' + x : x;
}

interface Item { k: string; name: string; got: boolean; rare: boolean; pen?: boolean; ic?: string; ev?: string; no?: number }
export function Codex() {
  const dex = useAccount((x) => x.dex), open = useAccount((x) => x.dexOpen), draft = useAccount((x) => x.draft);
  const [tab, setTab] = useState<Tab>('end');
  const [sel, setSel] = useState<string | null>(null);
  const items = (t: Tab): Item[] => {
    if (t === 'end') return ENDS.map((e) => ({ k: String(e[0]), name: e[2], got: !!dex.end[e[0]], rare: e[0] >= 16, no: e[0] }));
    if (t === 'ev') return EV.map((e) => ({ k: e.id, name: e.n, got: !!dex.ev[e.id], rare: e.kind === 'sp' || e.kind === 'cond', ev: evKind(e) }));
    if (t === 'sk') return Object.keys(SK).map((n) => ({ k: n, name: n, got: !!dex.sk[n], rare: SK[n].rare, ic: n }));
    return allTraits().map((n) => ({ k: n, name: n, got: !!dex.tr[n], rare: isRare(n), pen: PEN.includes(n), ic: n }));
  };
  const tabs: [Tab, string][] = [['end', '엔딩'], ['ev', '조우 이벤트'], ['sk', '스킬'], ['tr', '특성']];
  const cnt = (t: Tab) => items(t).filter((x) => x.got).length, tot = (t: Tab) => items(t).length;
  const sum = tabs.reduce((a, [t]) => a + cnt(t), 0), all = tabs.reduce((a, [t]) => a + tot(t), 0);
  const me = look({ name: '', skin: draft?.P.skin ?? 2, hair: draft?.P.hair ?? 0, hairC: draft?.P.hairC ?? 0, jer: draft?.P.jer ?? 0 }, draft?.B || DEFB);
  return (
    <section className="board gwb">
      <h2 className="pen">도감</h2>
      <div className={s.top}><b>전체 {sum}/{all}</b><div className={s.dbar}><i style={{ width: (sum / all) * 100 + '%' }} /></div></div>
      <div className={s.tabs} role="tablist">
        {tabs.map(([t, n]) => <button key={t} className={cx('btn', t === tab && 'on')} role="tab" aria-selected={t === tab} onClick={() => { setTab(t); setSel(null); }}>{n} {cnt(t)}/{tot(t)}</button>)}
      </div>
      <div className={s.sub}>발견 {cnt(tab)}/{tot(tab)}<div className={s.dbar}><i style={{ width: (cnt(tab) / tot(tab)) * 100 + '%' }} /></div></div>
      <div className={s.grid}>
        {items(tab).map((x) =>
          x.got ? (
            <button key={x.k} className={cx(s.dx, x.rare && s.rare, x.pen && s.pen)} onClick={() => { open(tab + ':' + x.k); setSel(x.k); }}>
              {dex.nw.includes(tab + ':' + x.k) && <span className={s.nw}>NEW</span>}
              {x.ic ? <Icon n={x.ic} big /> : x.ev ? <EvIcon kind={x.ev} big /> : <span className={s.dn}>{x.no}</span>}
              <span>{x.name}</span>
            </button>
          ) : (
            <div key={x.k} className={cx(s.dx, s.un)} aria-label="미발견">?</div>
          ),
        )}
      </div>
      {sel && <Detail tab={tab} k={sel} me={me} close={() => setSel(null)} />}
    </section>
  );
}

function Detail({ tab, k, me, close }: { tab: Tab; k: string; me: ReturnType<typeof look>; close: () => void }) {
  const dex = useAccount((x) => x.dex);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    /* 최신 Chrome은 scrollIntoView가 Promise를 돌려준다. effect가 그 값을 돌려주면 React가 정리 함수로 착각해서 멈춘다 */
    box.current?.scrollIntoView({ block: 'nearest' });
  }, [k]);
  let body = null;
  if (tab === 'end') {
    const e = ENDS.find((x) => String(x[0]) === k);
    if (!e) return null;
    body = (
      <>
        <PixelCanvas draw={(c, t) => endScene(c, t, e, me)} label={e[2]} />
        <h3>{e[0]}. {e[2]}</h3>
        <p>{e[3]}</p>
        <small>{ENDCOND[e[0]] ? '히든 엔딩 · ' + ENDCOND[e[0]] + ' · ' : ''}본 횟수 {dex.end[k]}번</small>
      </>
    );
  } else if (tab === 'ev') {
    const e = EVI[k], ch = dex.ev[k]?.c || [];
    body = (
      <>
        <h3><EvIcon kind={evKind(e)} big /> {e.n}</h3>
        <small>{KINDN[e.kind]}</small>
        <p>{e.d}</p>
        {k === 'legend' ? (
          <div className={cx(s.grid, s.leg)}>
            {LEG.map((l) => (dex.leg.includes(l.id) ? <div key={l.id} className={s.dx}><img className={s.sil} alt="" src={legSil(l.id)} /><span>{l.who}</span></div> : <div key={l.id} className={cx(s.dx, s.un)}>?</div>))}
          </div>
        ) : e.o.length ? (
          <ul>{e.o.map((o, i) => (ch.includes(i) ? <li key={i}><b>{o[0]}</b> · {vague(o[1])}</li> : <li key={i}>?</li>))}</ul>
        ) : null}
      </>
    );
  } else if (tab === 'sk') {
    const sk = SK[k];
    body = (
      <>
        <h3><Icon n={k} big /> {k}{sk.rare ? ' ★' : ''}</h3>
        <small>{sk.s} 계열</small>
        <p><BoldN t={sk.d} /></p>
        <small>
          힌트: {skHint(k)}
          {__DEV_PANEL__ && <><br />개발자용 조건: {condText(k)}</>}
          <br />얻은 횟수 {dex.sk[k]}번
          {dex.skf[k] && <><br />처음 얻은 경로: {dex.skf[k]}</>}
        </small>
      </>
    );
  } else {
    body = (
      <>
        <h3><Icon n={k} big /> {k}</h3>
        <p><BoldN t={tdesc(k)} /></p>
        <small>
          힌트: {trHint(k)}
          {__DEV_PANEL__ && trCond(k) && <><br />개발자용 조건: {trCond(k)}</>}
          <br />얻은 횟수 {dex.tr[k]}번
        </small>
      </>
    );
  }
  return (
    <div className={s.detail} ref={box}>
      {body}
      <button className={cx('btn', s.close)} onClick={close}>닫기</button>
    </div>
  );
}
