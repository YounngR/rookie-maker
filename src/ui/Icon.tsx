/* 스킬·특성 아이콘과 칩 */
import { evIconStyle, iconStyle, isPen, isRare } from '../render/icons';

export function Icon({ n, big, inc }: { n: string; big?: boolean; inc?: boolean }) {
  return <i className={`ic${big ? ' big' : ''}${inc ? ' inc' : ''}`} aria-hidden="true" style={iconStyle(n, !!inc)} />;
}
export function EvIcon({ kind, big }: { kind: string; big?: boolean }) {
  return <i className={`ic${big ? ' big' : ''}`} aria-hidden="true" style={evIconStyle(kind)} />;
}
/** 마우스를 올리거나 누르면 설명이 뜨는 칩 */
export function Chip({ n, inc }: { n: string; inc?: boolean }) {
  return (
    <span className={`cx${isRare(n) ? ' rare' : ''}${isPen(n) ? ' pen' : ''}${inc ? ' inc' : ''}`} data-tip={n} tabIndex={0}>
      <Icon n={n} inc={inc} />
      {n}
      {isRare(n) && <b className="rr">희귀</b>}
    </span>
  );
}
/** 숫자만 굵게 */
export function BoldN({ t }: { t: string }) {
  const parts = String(t).split(/([+\-]?\d+(?:\.\d+)?(?:%|cm|kg)?)/g);
  return <>{parts.map((p, i) => (i % 2 ? <b key={i}>{p}</b> : p))}</>;
}
