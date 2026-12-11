/* 도트 캔버스: 화면 전체가 requestAnimationFrame 하나를 같이 쓴다.
   React 상태가 바뀌어도 다시 그리지 않고, 그리기 함수는 ref로 최신 것만 읽는다. */
import { useEffect, useRef, type CSSProperties } from 'react';
import { loadAssets, type Ctx } from './sprites';

export type DrawFn = (c: Ctx, t: number, now: number) => void;
interface View { c: Ctx; fn: { current: DrawFn } }
const views = new Set<View>();
let T = 0, lastT = 0, running = false;
function loop(now: number) {
  if (now - lastT >= 125) {
    T++;
    lastT = now;
  }
  views.forEach((v) => {
    if (v.c.canvas.offsetParent) v.fn.current(v.c, T, now);
  });
  if (views.size) requestAnimationFrame(loop);
  else running = false;
}
function start() {
  if (running) return;
  running = true;
  requestAnimationFrame(loop);
}

interface Props { draw: DrawFn; width?: number; height?: number; className?: string; style?: CSSProperties; label?: string; id?: string }
export function PixelCanvas({ draw, width = 192, height = 108, className = 'px', style, label, id }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const fn = useRef(draw);
  fn.current = draw;
  useEffect(() => {
    loadAssets();
    const c = ref.current?.getContext('2d');
    if (!c) return;
    const v: View = { c, fn };
    views.add(v);
    start();
    return () => {
      views.delete(v);
    };
  }, []);
  return <canvas ref={ref} id={id} className={className} style={style} width={width} height={height} aria-label={label} role={label ? 'img' : undefined} />;
}

/** 한 번만 그려 이미지 주소로 (카드 썸네일 등) */
export function snapshot(w: number, h: number, draw: (c: Ctx) => void) {
  if (typeof document === 'undefined') return '';
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d') as Ctx);
  return c.toDataURL();
}
