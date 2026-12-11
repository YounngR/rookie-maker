/* 캠프 입소 준비: 프로필 → 포지션 → 체형 → 매니저 편성 */
import { useEffect, useMemo, useState } from 'react';
import { APT, BODY_ROLLS, GR, GRS, HAIRC, HAIRS, JER, POS, RECRUIT_HINT_GOLD, SKIN, SN, TR } from '../data/balance';
import { MG } from '../data/managers';
import { mgSkills } from '../data/skills';
import { idealW } from '../data/traits';
import { STATS, type MgKey, type Pos } from '../data/types';
import { initStats, mods, randName, rollBody } from '../engine/body';
import type { Body } from '../engine/types';
import { drawActor } from '../render/sprites';
import { DEFB, drawBg, look } from '../render/scenes';
import { PixelCanvas } from '../render/PixelCanvas';
import { sortedMgs, useAccount } from '../store/accountStore';
import { useGame } from '../store/gameStore';
import type { Draft } from '../state/save';
import { Chip } from '../ui/Icon';
import { StatBar } from '../ui/StatBar';
import { ask } from '../ui/Modal';
import s from './Setup.module.css';

const cx = (...a: (string | false | undefined)[]) => a.filter(Boolean).join(' ');
const ftin = (h: number) => {
  const i = h / 2.54;
  let f = Math.floor(i / 12), r = Math.round(i - f * 12);
  if (r === 12) { f++; r = 0; }
  return `${f}'${r}"`;
};
export { ftin };
const NEW: Draft = { P: { name: '', pos: 'SF', skin: 2, hairC: 0, hair: 0, jer: 0 }, B: null, rolls: BODY_ROLLS, rolled: false, STEP: 1 };

export function Setup() {
  const acc = useAccount();
  const start = useGame((x) => x.start), go = useGame((x) => x.go);
  const [d, setD] = useState<Draft>(() => (acc.draft ? { ...NEW, ...acc.draft, P: { ...NEW.P, ...acc.draft.P } } : NEW));
  const own = useMemo(() => sortedMgs(acc), [acc]);
  /* 처음 열 때: 등급 높은 매니저부터 종류별 1명씩 최대 3명 */
  const [deck, setDeck] = useState<string[]>(() => {
    const ks: MgKey[] = [], ids: string[] = [];
    for (const c of own) if (!ks.includes(c.k) && ids.length < 3) { ks.push(c.k); ids.push(c.id); }
    return ids;
  });
  const save = (nd: Draft) => {
    setD(nd);
    acc.saveDraft(nd);
  };
  useEffect(() => {
    setDeck((dk) => dk.filter((id) => own.some((c) => c.id === id)));
  }, [own]);
  const P = d.P, B = d.B, pos = P.pos;
  const setP = (p: Partial<Draft['P']>) => save({ ...d, P: { ...P, ...p } });
  const ks = deck.map((id) => own.find((c) => c.id === id)?.k);
  const toggle = (id: string) => {
    const c = own.find((x) => x.id === id);
    if (!c) return;
    if (deck.includes(id)) setDeck(deck.filter((x) => x !== id));
    else if (deck.length < 3 && !ks.includes(c.k)) setDeck([...deck, id]);
  };
  const reroll = () => {
    if (d.STEP < 3) return;
    let rolls = d.rolls;
    if (d.rolled) {
      if (!rolls) return;
      rolls--;
    }
    save({ ...d, rolls, rolled: true, B: rollBody(pos) });
  };
  const begin = async () => {
    if (!B) return;
    const dk = deck.map((id) => own.find((c) => c.id === id)).filter((c): c is NonNullable<typeof c> => !!c);
    if (!dk.length && acc.gold >= RECRUIT_HINT_GOLD) {
      const msg = own.length
        ? '매니저를 한 명도 데려가지 않아요. 매니저가 없으면 훈련 보너스, 스킬 전수, 매니저 이벤트가 없어요. 그대로 입소할까요?'
        : `아직 매니저가 없어요. 매니저가 없으면 훈련 보너스, 스킬 전수, 매니저 이벤트가 없어요. 지금 ${acc.gold.toLocaleString()}골드로 매니저를 먼저 채용할까요?`;
      const recruit = await ask(msg, own.length ? '매니저 고르기' : '매니저 채용하기', '그대로 입소');
      if (recruit) {
        if (!own.length) go('gacha');
        else document.getElementById('mgS')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        return;
      }
    }
    start({ P: { name: P.name.trim(), skin: P.skin, hair: P.hair, hairC: P.hairC, jer: P.jer }, pos, b: B, deck: dk.map((c) => ({ k: c.k, g: c.g })), seenEv: Object.keys(acc.dex.ev) });
  };
  return (
    <section className={s.make}>
      <Preview P={P} B={B} />
      <form className={cx('board', s.form)} onSubmit={(e) => { e.preventDefault(); begin(); }}>
        <h2 className="pen">캠프 입소 준비</h2>
        <div>
          <label className={s.lab} htmlFor="nm">이름</label>
          <div className={s.inl}>
            <input type="text" id="nm" maxLength={12} placeholder="예: 강태풍" autoComplete="off" value={P.name} onChange={(e) => setP({ name: e.target.value })} />
            <button type="button" className="btn" onClick={() => setP({ name: randName() })}>랜덤</button>
          </div>
        </div>
        <div>
          <span className={s.lab}>피부색</span>
          <div className={s.seg}>{SKIN.map((c, i) => <button key={i} type="button" aria-label={`피부색 ${i + 1}`} className={cx('sw', P.skin === i && 'on')} style={{ background: c }} onClick={() => setP({ skin: i })} />)}</div>
        </div>
        <div>
          <span className={s.lab}>헤어</span>
          <div className={s.seg}>{HAIRS.map((h, i) => <button key={i} type="button" className={cx('btn', P.hair === i && 'on')} onClick={() => setP({ hair: i })}>{h[1]}</button>)}</div>
          <div className={s.seg} style={{ marginTop: 8 }}>{HAIRC.map((c, i) => <button key={i} type="button" aria-label={`머리색 ${i + 1}`} className={cx('sw', P.hairC === i && 'on')} style={{ background: c }} onClick={() => setP({ hairC: i })} />)}</div>
        </div>
        <div>
          <span className={s.lab}>유니폼</span>
          <div className={s.seg}>{JER.map((c, i) => <button key={i} type="button" aria-label={`유니폼 ${i + 1}`} className={cx('sw', P.jer === i && 'on')} style={{ background: `linear-gradient(135deg,${c[0]} 62%,${c[1]} 62%)` }} onClick={() => setP({ jer: i })} />)}</div>
        </div>
        {d.STEP === 1 && <button type="button" className={cx('go', s.stepb)} id="okProf" onClick={() => save({ ...d, STEP: 2 })}>프로필 확인</button>}
        {d.STEP >= 2 && (
          <div className={s.step}>
            <span className={s.lab}>포지션 <small>{d.STEP > 2 ? '확정됨' : '포지션에 따라 키가 나올 확률이 달라요'}</small></span>
            <div className={s.seg} id="posS">
              {(['C', 'PF', 'SF', 'SG', 'PG'] as Pos[]).map((k) => (
                <button key={k} type="button" data-v={k} className={cx('btn', pos === k && 'on')} disabled={d.STEP > 2 && pos !== k} onClick={() => d.STEP === 2 && setP({ pos: k })}>{POS[k].n}</button>
              ))}
            </div>
            {d.STEP === 2 && <button type="button" className={cx('go', s.stepb)} id="okPos" style={{ marginTop: 10 }} onClick={() => save({ ...d, STEP: 3 })}>이 포지션으로 확정</button>}
          </div>
        )}
        {d.STEP >= 3 && (
          <div className={s.step}>
            <div>
              <span className={s.lab}>체형 뽑기 <small>{d.rolled ? `다시 뽑기 ${d.rolls}회 남음` : '첫 뽑기는 무료'}</small></span>
              <RollBox B={B} />
              <button type="button" className="btn" id="reroll" disabled={d.rolled && !d.rolls} onClick={reroll}>{d.rolled ? '다시 뽑기' : '체형 뽑기'}</button>
              <p className={s.note}>뽑는 순간 저장돼요. 새로고침해도 결과와 남은 횟수는 그대로예요.</p>
            </div>
            <div>
              <span className={s.lab}>매니저 편성 <small>{deck.length}/3명</small></span>
              <p className={s.help}>보유한 매니저 중 최대 3명. 같은 매니저는 한 명만 데려갈 수 있어요.</p>
              <div className={s.mgs} id="mgS">
                {own.length ? (
                  own.map((c) => {
                    const m = MG[c.k], g = GR[c.g], on = deck.includes(c.id), blocked = !on && (ks.includes(c.k) || deck.length >= 3);
                    return (
                      <button key={c.id} type="button" className={cx(s.mc, on && s.on, blocked && s.blocked)} data-m={c.id} aria-pressed={on} onClick={() => toggle(c.id)}>
                        <span className={s.ck}>{on ? '✓' : ''}</span>
                        <span><span className="gr" style={{ color: g.c, background: g.bg }}>{c.g}</span></span>
                        <b>{m.n}</b>
                        <small>{m.role} · ★{TR[m.sp].n} 전문</small>
                        <small>전문 훈련 +{Math.round(g.sp * 100)}% · 그 외 +{Math.round(g.tb * 100)}%</small>
                        <span className="chips">{mgSkills(c.k).map((n) => <Chip key={n} n={n} />)}</span>
                      </button>
                    );
                  })
                ) : (
                  <p className={s.empty}>보유한 매니저가 없어요. 메인 메뉴의 매니저 뽑기에서 채용할 수 있어요. 매니저 없이도 입소할 수 있어요.</p>
                )}
              </div>
            </div>
            <button type="submit" className="go" id="start" disabled={!B}>캠프 입소하기</button>
          </div>
        )}
      </form>
    </section>
  );
}

function RollBox({ B }: { B: Body | null }) {
  if (!B)
    return (
      <div className={s.roll} id="rollBox">
        <div>키<b>?</b>170~200cm</div><div>몸무게<b>?</b>키에 맞춰 랜덤</div><div>성장판<b>?</b>열림·조금·닫힘</div>
      </div>
    );
  const iw = idealW(B.h);
  return (
    <div className={s.roll} id="rollBox">
      <div>키<b>{B.h}cm</b>{ftin(B.h)}</div>
      <div>몸무게<b>{B.w}kg</b>{B.w < iw - 12 ? '마른 편' : B.w > iw + 12 ? '육중한 편' : '표준'}</div>
      <div>성장판<b>{B.plate}</b>{B.grow ? `최대 +${B.grow}cm` : '성장 없음'}</div>
    </div>
  );
}

function Preview({ P, B }: { P: Draft['P']; B: Body | null }) {
  const pos = P.pos;
  const info = useMemo(() => (B ? { m: mods(B, pos), s: initStats(B, pos) } : null), [B, pos]);
  const ap = APT[pos], up = STATS.filter((k) => ap[k] > 1), dn = STATS.filter((k) => ap[k] < 1);
  return (
    <div className="tcard" id="pvCard" style={{ '--jc': JER[P.jer][0] } as React.CSSProperties}>
      <div className="thead"><span>{POS[pos].n}</span><span>{B ? `성장판 ${B.plate}` : '체형 미정'}</span></div>
      <div className="in">
        <PixelCanvas
          label="선수 미리보기"
          draw={(c, t) => {
            drawBg(c, 'gym', t);
            drawActor(c, look(P, B || DEFB), 96, 100, (['idle', 'dribble', 'shoot'] as const)[Math.floor(t / 24) % 3], t);
          }}
        />
        <div className="tname">{P.name.trim() || '이름 없는 루키'}</div>
        <div className="tbody">{B ? `${B.h}cm (${ftin(B.h)}) · ${B.w}kg · ${POS[pos].n} 평균보다 ${B.h >= POS[pos].ih ? '+' : ''}${B.h - POS[pos].ih}cm` : '체형을 뽑으면 초기 능력치와 특성이 나와요.'}</div>
        {info && <StatBar s={info.s} />}
        {info && (
          <div className="chips" style={{ marginTop: 10, gap: 6 }}>
            <span className="chip" style={{ background: '#e6edff' }}>
              {POS[pos].n} 적성: {up.map((k) => `${SN[k]} +${Math.round((ap[k] - 1) * 100)}%`).join(', ')}{dn.length ? ' / ' + dn.map((k) => `${SN[k]} ${Math.round((ap[k] - 1) * 100)}%`).join(', ') : ''}
            </span>
            {info.m.tr.map((n) => <Chip key={n} n={n} />)}
            {STATS.map((k) =>
              info.m.g[k] >= 1.05 ? <span key={k} className="chip up">{SN[k]} 성장 +{Math.round((info.m.g[k] - 1) * 100)}%</span> : info.m.g[k] <= 0.95 ? <span key={k} className="chip dn">{SN[k]} 성장 -{Math.round((1 - info.m.g[k]) * 100)}%</span> : null,
            )}
          </div>
        )}
      </div>
    </div>
  );
}
export { GRS };
