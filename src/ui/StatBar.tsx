/* 능력치 9줄 */
import { GC, SN, grade } from '../data/balance';
import { STATS, type Stats } from '../data/types';

export function StatBar({ s }: { s: Stats }) {
  return (
    <div className="stats">
      {STATS.map((k) => {
        const v = s[k], g = grade(v);
        return (
          <div className="st" key={k}>
            <span>{SN[k]}</span>
            <b className="g" style={{ color: GC[g] }}>{g}</b>
            <div className="bar"><i style={{ width: v + '%', '--c': GC[g] } as React.CSSProperties} /></div>
            <span className="n">{v}</span>
          </div>
        );
      })}
    </div>
  );
}
