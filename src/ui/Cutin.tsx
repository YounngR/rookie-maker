/* 컷인: 스킬·특성·주차·목표 알림. 누르거나 시간이 지나면 닫힌다 */
import { useEffect } from 'react';
import { GR } from '../data/balance';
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

export function Cutin({ cut }: { cut: CutView }) {
  const close = useGame((x) => x.closeCut);
  useEffect(() => {
    const tm = setTimeout(close, cut.dur);
    return () => clearTimeout(tm);
  }, [cut.id2, cut.dur, close]);
  const gr = COLOR(cut.g), n = cut.mgs.length;
  const iconOK = !!(SK[cut.name] || BT[cut.name] || TD[cut.name] || cut.name.endsWith('한계 돌파'));
  return (
    <div className={s.cut} data-cut onClick={close} role="dialog" aria-label={cut.kind} style={{ '--gc': gr.c, '--gbg': gr.bg } as React.CSSProperties}>
      <div className={s.bandw}>
        <PixelCanvas
          className={s.cv}
          width={96}
          height={40}
          draw={(c, t) => {
            c.clearRect(0, 0, 96, 40);
            cut.mgs.forEach((k, i) => {
              const o = k === 'me' ? stage.me : MG[k].look;
              if (o) drawActor(c, o, n === 1 ? 48 : 18 + i * 30, 38, k === 'me' ? 'shoot' : 'idle', t + i * 2, k === 'me' ? null : k);
            });
          }}
        />
        <div>
          <span className="gr" style={{ color: gr.c }}>{LABEL(cut.g)}</span> <span className={s.k}>{cut.kind}</span>
          <div className={s.nm}>{iconOK && <><Icon n={cut.name} big /> </>}{cut.name}</div>
          <div className={s.ds}><BoldN t={cut.desc} /></div>
        </div>
      </div>
    </div>
  );
}
