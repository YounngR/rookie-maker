/* 보관함: 선수 카드(등번호·유니폼·판매), 매니저 카드(판매·중복 정리) */
import { useState } from 'react';
import { GR, GRS, JER, POS, PSELL, TR } from '../data/balance';
import { MG } from '../data/managers';
import { SK, mgSkills } from '../data/skills';
import { BT, TD } from '../data/traits';
import type { Grade, MgKey } from '../data/types';
import type { PlayerCard } from '../engine/types';
import { drawActor } from '../render/sprites';
import { look } from '../render/scenes';
import { snapshot } from '../render/PixelCanvas';
import { myMgs, useAccount } from '../store/accountStore';
import { Chip } from '../ui/Icon';
import { mgSprite } from './Gacha';
import s from './Storage.module.css';

const cardSpr = (c: PlayerCard) => snapshot(32, 48, (x) => drawActor(x, look({ name: '', ...c.look }, { h: c.h, w: c.w }), 16, 46, 'idle', 1));
const known = (n: string) => !!(SK[n] || BT[n] || TD[n] || String(n).endsWith('한계 돌파'));

export function Storage() {
  const [tab, setTab] = useState<'p' | 'm'>('p');
  const [arm, setArm] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const sw = (t: 'p' | 'm') => { setTab(t); setArm(null); setMsg(''); };
  return (
    <section className="board gwb">
      <h2 className="pen">보관함</h2>
      <div className={s.tabs}>
        <button className={`btn${tab === 'p' ? ' on' : ''}`} onClick={() => sw('p')}>선수 카드</button>
        <button className={`btn${tab === 'm' ? ' on' : ''}`} onClick={() => sw('m')}>매니저 카드</button>
      </div>
      <p className={s.msg} role="status">{msg}</p>
      {tab === 'p' ? <Players arm={arm} setArm={setArm} setMsg={setMsg} /> : <Managers arm={arm} setArm={setArm} setMsg={setMsg} />}
    </section>
  );
}

interface P { arm: string | null; setArm: (v: string | null) => void; setMsg: (v: string) => void }
function Players({ arm, setArm, setMsg }: P) {
  const cards = useAccount((x) => x.cards), acc = useAccount.getState();
  if (!cards.length) return <p>아직 선수 카드가 없어요. 선수 육성을 끝내면 카드가 자동으로 저장돼요.</p>;
  return (
    <div className={s.bxl}>
      {cards.map((c) => {
        const g = GR[c.rank] || GR.N, price = PSELL[c.rank] || 30, list = [...(c.traits || []), ...(c.skills || [])].filter(known);
        return (
          <div className={s.pc} key={c.id}>
            <div className={s.hd}>
              <img className={s.pimg} alt="" src={cardSpr(c)} />
              <div>
                <span className="gr" style={{ color: g.c, background: g.bg }}>{c.rank}</span> <b>#{c.num} {c.name}</b>
                <div>{POS[c.pos] ? POS[c.pos].n : c.pos} · {c.h}cm · {c.w}kg · OVR {c.ovr}</div>
                <div>{c.draft}</div>
              </div>
            </div>
            <div className="chips">{list.length ? list.map((n) => <Chip key={n} n={n} inc={(c.inc || []).includes(n)} />) : '특성·스킬 없음'}</div>
            <div className={s.jrow}>
              <label className={s.numl}>등번호
                <input key={c.id + c.num} type="number" inputMode="numeric" min={0} max={99} className={s.numi} defaultValue={c.num} aria-label={`${c.name} 등번호`}
                  onChange={(e) => {
                    const t = e.target, v = Math.round(+t.value);
                    if (t.value === '' || isNaN(v) || v < 0 || v > 99) { setMsg('등번호는 0~99 사이로 정해 주세요.'); return; }
                    acc.setCardNum(c.id, v);
                    setMsg(`${c.name} 등번호를 ${v}번으로 바꿨어요.`);
                  }}
                  onBlur={(e) => { const v = Math.round(+e.target.value); if (e.target.value === '' || isNaN(v) || v < 0 || v > 99) e.target.value = String(c.num); }}
                />
              </label>
            </div>
            <div className={s.jrow}>유니폼 {JER.map((j, ji) => (
              <button key={ji} type="button" className={`sw${c.look.jer === ji ? ' on' : ''}`} aria-label={`유니폼 ${ji + 1}`} style={{ background: `linear-gradient(135deg,${j[0]} 62%,${j[1]} 62%)` }}
                onClick={() => { acc.setCardJer(c.id, ji); setMsg(`${c.name} 유니폼을 바꿨어요.`); }} />
            ))}</div>
            <div className={s.act}>
              <button className="btn" onClick={async (e) => {
                const b = e.currentTarget;
                try { await navigator.clipboard.writeText(JSON.stringify(c, null, 2)); b.textContent = '복사됨'; } catch { b.textContent = '복사할 수 없음'; }
              }}>데이터 복사</button>
              <button className="btn" onClick={() => {
                if (arm !== 'p' + c.id) { setArm('p' + c.id); return; }
                const v = acc.sellCard(c.id);
                setArm(null);
                setMsg(`${c.name} 카드를 ${v}골드에 판매했어요.`);
              }}>{arm === 'p' + c.id ? `한 번 더 누르면 판매 (+${price})` : `판매 ${price}골드`}</button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Managers({ arm, setArm, setMsg }: P) {
  const acc = useAccount(), own = myMgs(acc), grp: Record<string, number> = {};
  own.forEach((c) => (grp[c.k + '|' + c.g] = (grp[c.k + '|' + c.g] || 0) + 1));
  const keys = Object.keys(grp).sort((a, b) => GRS.indexOf(a.split('|')[1] as Grade) - GRS.indexOf(b.split('|')[1] as Grade) || a.localeCompare(b));
  const dup = keys.reduce((a, k) => a + grp[k] - 1, 0), dupG = keys.reduce((a, k) => a + (grp[k] - 1) * GR[k.split('|')[1] as Grade].sell, 0);
  return (
    <>
      <p style={{ margin: '0 0 10px' }}>매니저 {own.length}장 · 판매가 N {GR.N.sell} / R {GR.R.sell} / SR {GR.SR.sell} / SSR {GR.SSR.sell} / UR {GR.UR.sell}골드</p>
      {!own.length && <p>아직 매니저가 없어요. 메인 메뉴의 매니저 뽑기에서 채용할 수 있어요.</p>}
      {own.length > 0 && (
        <button className={`btn ${s.dup}`} disabled={!dup} onClick={() => {
          if (arm !== 'dup') { setArm('dup'); return; }
          const [cnt, sum] = acc.sellDup();
          setArm(null);
          setMsg(`중복 ${cnt}장을 ${sum}골드에 판매했어요.`);
        }}>{arm === 'dup' ? `한 번 더 누르면 ${dup}장 판매 (+${dupG}골드)` : `중복 정리: 등급별 1장만 남기고 판매 (${dup}장, +${dupG}골드)`}</button>
      )}
      <div className={s.bxl}>
        {keys.map((k) => {
          const [mk, g] = k.split('|') as [MgKey, Grade], m = MG[mk], G2 = GR[g];
          return (
            <div key={k} className={`mcard ${s.mc}`} style={{ '--gc': G2.c, '--gbg': G2.bg } as React.CSSProperties}>
              <div className={s.hd}>
                <img className="sp" alt="" src={mgSprite(mk)} />
                <div>
                  <span className="gr" style={{ color: G2.c, background: '#fff' }}>{g}</span> <b>{m.n}</b> ×{grp[k]}
                  <div>{m.role} · ★{TR[m.sp].n} 전문</div>
                </div>
              </div>
              <div className="chips">{mgSkills(mk).map((n) => <Chip key={n} n={n} />)}</div>
              <div className={s.act}>
                <button className="btn" onClick={() => {
                  if (arm !== 'm' + k) { setArm('m' + k); return; }
                  const v = acc.sellMg(mk, g);
                  setArm(null);
                  setMsg(`${m.n}(${g}) 1장을 ${v}골드에 판매했어요.`);
                }}>{arm === 'm' + k ? `한 번 더 누르면 판매 (+${G2.sell})` : `1장 판매 ${G2.sell}골드`}</button>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
