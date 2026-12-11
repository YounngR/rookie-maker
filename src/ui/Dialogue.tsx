/* 대사창: 글자가 타이핑되듯 나오고, 수치 변화 칩과 선택지를 보여 준다. 경기 중에는 중계 로그 */
import { useEffect, useRef, useState } from 'react';
import { useAccount } from '../store/accountStore';
import { useGame, type DialogState } from '../store/gameStore';
import { MatchLog } from '../views/Match';
import { BoldN } from './Icon';
import s from './Dialogue.module.css';

function useTyping(d: DialogState) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (d.fast || d.kind === 'match') {
      setN(d.text.length);
      return;
    }
    setN(0);
    const tm = setInterval(() => {
      setN((v) => {
        if (v + 2 >= d.text.length) clearInterval(tm);
        return Math.min(d.text.length, v + 2);
      });
    }, 16);
    return () => clearInterval(tm);
  }, [d.id, d.text, d.fast, d.kind]);
  return [n >= d.text.length, n, () => setN(d.text.length)] as const;
}

export function Dialogue({ className = '' }: { className?: string }) {
  const d = useGame((x) => x.dialog), match = useGame((x) => x.match), advance = useGame((x) => x.advance), pick = useGame((x) => x.pick), skipMatch = useGame((x) => x.skipMatch);
  const auto = useAccount((x) => x.set.auto);
  const [done, n, finish] = useTyping(d);
  const nx = useRef<HTMLButtonElement>(null);
  /* 자동 넘김 */
  useEffect(() => {
    if (d.kind !== 'say' || !(d.fast || auto) || !done) return;
    const tm = setTimeout(advance, d.fast ? 450 : Math.min(2400, 900 + d.text.length * 30));
    return () => clearTimeout(tm);
  }, [d.id, d.kind, d.fast, auto, done, advance, d.text.length]);
  useEffect(() => {
    if (d.kind === 'say') nx.current?.focus({ preventScroll: true });
  }, [d.id, d.kind]);
  const next = () => {
    if (d.kind !== 'say') return;
    if (!done) finish();
    else advance();
  };
  const inMatch = d.kind === 'match' && !!match;
  return (
    <div className={`${s.dlg} ${inMatch ? s.inMatch : ''} ${className}`} onClick={(e) => !(e.target as Element).closest('button') && next()} data-dialog>
      <div className={s.who} hidden={!d.who}>{d.who}</div>
      {inMatch ? (
        <MatchLog m={match} />
      ) : (
        <>
          <div className={s.txt}>{d.text.slice(0, n)}</div>
          {d.chips.length > 0 && (
            <div className={s.dch}>
              {d.chips.map(([t, dn], i) => (
                <span key={i} className={`${s.dc}${dn ? ' ' + s.dn : ''}`}><BoldN t={t} /></span>
              ))}
            </div>
          )}
        </>
      )}
      <div className={s.opts}>
        {d.kind === 'say' && (
          <button ref={nx} className={`${s.ob} ${s.nx}`} aria-label="다음" data-next onClick={(e) => { e.stopPropagation(); next(); }}>▼</button>
        )}
        {d.kind === 'choose' &&
          d.opts.map((o, i) => (
            <button key={i} className={`${s.ob} ${s.c}`} data-choice={i} onClick={() => { finish(); pick(i); }}>{o}</button>
          ))}
        {inMatch && <button className={s.ob} data-skip onClick={(e) => { e.stopPropagation(); skipMatch(); }}>결과까지 건너뛰기</button>}
      </div>
    </div>
  );
}
export const dialogStyles = s;
