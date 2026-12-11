/* 경기 중계: 점수판, 내 기록, 플레이 로그 (도트 하이라이트는 render/highlight가 그린다) */
import { useEffect, useRef } from 'react';
import { G } from '../engine/ctx';
import type { MatchView } from '../store/gameStore';
import { dialogStyles as s } from '../ui/Dialogue';

export function MatchLog({ m }: { m: MatchView }) {
  const log = useRef<HTMLDivElement>(null);
  const ev = m.r.ev.slice(0, m.shown), last = ev[ev.length - 1];
  useEffect(() => {
    if (log.current) log.current.scrollTop = 1e5;
  }, [m.shown]);
  return (
    <>
      {last && (
        <div className={s.mbx}>
          <b>{last.a} : {last.b}</b>
          <span>{G.P.name}</span><span>{last.s[0]}점</span><span>{last.s[1]}리바</span><span>{last.s[2]}어시</span><span>{last.s[3]}스틸·블록</span><span>파울 {last.s[4]}</span>
        </div>
      )}
      <div className={s.log} ref={log} aria-live="polite">
        {ev.map((e, i) => (
          <div key={i} className={e.me ? s.me : e.hl === null && !e.me ? s.q : undefined}>{e.txt}</div>
        ))}
      </div>
    </>
  );
}
/** 화면 위 점수판 문구 */
export const scoreText = (m: MatchView) => {
  const last = m.r.ev[m.shown - 1];
  return `HOME ${last ? last.a : 0} : ${last ? last.b : 0} AWAY`;
};
