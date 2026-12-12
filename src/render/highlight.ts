/* 경기 하이라이트: 횡스크롤 도트 연출 */
import type { Look, Pose } from '../data/types';
import { OPP } from '../data/managers';
import type { Highlight } from '../engine/types';
import { clamp } from '../engine/rng';
import { ballAt, drawActor, hoop, type ActorOpt, type Ctx } from './sprites';
import { drawBg } from './scenes';

/** fx: 화면 쪽에서 붙이는 연출 계획 (슬로모션 구간 등). 엔진 이벤트 구조는 그대로 */
export interface HlState extends Highlight { t0: number; D: number; fx?: HlFx }
export interface HlFx { slowAt: number | null; slowMs: number }
/** 하이라이트 한 장면 길이 (경기 속도 1배 기준, ms) */
export const HL_MS = 2600;

export const RIM: [number,number]=[163,38],seg2=(p: number,a: number,b: number)=>clamp((p-a)/(b-a),0,1);
export const arc=(a: number[],b: number[],h: number,t: number): [number,number]=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-h*4*t*(1-t)];
export const jmp=(p: number,a: number,b: number,h: number)=>Math.sin(seg2(p,a,b)*Math.PI)*h;
function shotBall(c: Ctx,p: number,from: number[],t0: number,t1: number,h: number,make: number|boolean){
 if(p<t0)return;if(p<t1){const q=seg2(p,t0,t1);const [x,y]=arc(from,RIM,h,q);ballAt(c,x,y);return}
 const q=seg2(p,t1,1);if(make){ballAt(c,RIM[0],RIM[1]+2+q*58>98?98:RIM[1]+2+q*58)}else{const [x,y]=arc([RIM[0]-2,RIM[1]-2],[128,98],22,q);ballAt(c,x,y)}}
export function drawHL(c: Ctx,t: number,now: number,h: HlState,me: Look,mate: Look){
 const p=clamp((now-h.t0)/h.D,0,1),rimShake=h.t==='dunk'&&p>.74&&p<.86&&t%2;
 drawBg(c,'court',t);if(rimShake)hoop(c,1);
 const A=(o: Look,x: number,pose: Pose,lift: number,op: ActorOpt={})=>drawActor(c,o,x,100,pose,t,null,{...op,lift,noball:1});
 if(h.t==='buzzer'||h.t==='stepback'){const x0=h.t==='buzzer'?24:58,x=x0-(h.t==='stepback'?12*seg2(p,.15,.3):0),l=jmp(p,.3,.6,10);A(OPP,x0+14,p<.3?'guard':'shoot',jmp(p,.32,.55,5),{flip:1});A(me,x,p<.3?'dribble':'shoot',l);
  if(p<.3)ballAt(c,x+5,95-[0,2,4,2][t%4]);else if(p<.4)ballAt(c,x,100-l-31);shotBall(c,p,[x,100-l-31],.4,.82,h.t==='buzzer'?58:46,h.make);
  if(h.t==='buzzer'){const sec=Math.max(0,Math.ceil(3-p*4));c.fillStyle='#f4c430';c.fillRect(8,6,30,11);c.fillStyle='#222428';c.font='bold 9px monospace';c.fillText('0:0'+sec,11,15);if(p>.8&&t%4<2){c.fillStyle='#e04a3a';c.fillRect(0,0,192,3)}}}
 else if(h.t==='ungu'){const x=118-14*seg2(p,.3,.6),l=jmp(p,.28,.62,12);A(OPP,128,p<.3?'guard':'jump',jmp(p,.3,.55,9),{flip:1});A(me,x,p<.28?'dribble':'shoot',l,{flip:p<.28});
  if(p<.28)ballAt(c,x-5,95-[0,2,4,2][t%4]);else if(p<.44)ballAt(c,x,100-l-31);shotBall(c,p,[x,100-l-31],.44,.82,34,h.make)}
 else if(h.t==='sky'||h.t==='dream'){const dr=h.t==='dream',fl=dr?Math.floor(p*10)%2===1&&p<.45:p<.45,l=jmp(p,.45,.75,dr?7:12);A(OPP,dr&&p>.3?158:150,dr&&p>.3?'fall':'guard',jmp(p,.48,.7,dr?0:5),{flip:1});
  A(me,138+(dr?Math.sin(p*30)*3*(p<.45?1:0):0),p<.45?'dribble':'shoot',l,{flip:fl});if(p<.45)ballAt(c,132,95-[0,2,4,2][t%4]);shotBall(c,p,[138,100-l-(dr?31:36)],.5,.82,dr?14:40,h.make)}
 else if(h.t==='floater'||h.t==='clutch'){const run=seg2(p,0,.5),x=54+(h.t==='floater'?78:92)*run,l=jmp(p,.5,.92,h.t==='clutch'?16:9);A(OPP,100+(x-100)*.75+8,p>.6?'jump':'guard',jmp(p,.58,.85,10),{flip:1});
  A(me,x,p<.5?'dribble':'shoot',l,{flip:h.t==='clutch'&&p>.62&&p<.74});if(p<.5)ballAt(c,x+5,95-[0,2,4,2][t%4]);
  else if(h.t==='clutch'&&p<.76)ballAt(c,x+(p<.64?6:p<.7?-4:3),100-l-24);shotBall(c,p,[x,100-l-30],h.t==='floater'?.56:.76,.88,h.t==='floater'?24:8,h.make)}
 else if(h.t==='tip'||h.t==='putback'){const pb=h.t==='putback',l=jmp(p,.38,.7,pb?18:13);A(OPP,166,'jump',jmp(p,.38,.65,8),{flip:1});A(mate,46,p<.2?'shoot':'idle',0);A(me,150,p<.38?'guard':'jump',l);
  if(p<.35){const [x,y]=arc([46,66],RIM,40,seg2(p,0,.35));ballAt(c,x,y)}else if(p<.48){const [x,y]=arc(RIM,[150,34],8,seg2(p,.35,.48));ballAt(c,x,y)}
  else if(p<.6)ballAt(c,150+(RIM[0]-150)*seg2(p,.48,.6),100-l-31);else if(h.make)ballAt(c,RIM[0],Math.min(98,RIM[1]+(p-.6)*150));else{const [x,y]=arc(RIM,[120,98],18,seg2(p,.6,1));ballAt(c,x,y)}
  if(pb&&h.make&&p>.58&&p<.7&&t%2)hoop(c,1)}
 else if(h.t==='lob'||h.t==='alleyoop'){const shooter=h.t==='lob'?mate:me,passer=h.t==='lob'?me:mate,run=seg2(p,.1,.55),sx=70+86*run,l=jmp(p,.45,.85,20);
  A(OPP,96,'guard',0,{flip:1});A(passer,60,p<.25?'dribble':'idle',0);A(shooter,sx,p<.45?'dribble':'jump',l);
  if(p<.25)ballAt(c,65,95-[0,2,4,2][t%4]);else if(p<.6){const [x,y]=arc([60,66],[RIM[0]-4,RIM[1]-8],34,seg2(p,.25,.6));ballAt(c,x,y)}else ballAt(c,RIM[0],Math.min(98,RIM[1]-6+(p-.6)*200));
  if(p>.62&&p<.74&&t%2)hoop(c,1)}
 else if(h.t==='behind'||h.t==='needle'){A(OPP,64,'guard',0,{flip:1});if(h.t==='needle'){A(OPP,50,'guard',0,{flip:1});A(OPP,40,'jump',jmp(p,.2,.4,6),{flip:1})}
  A(me,80,p<.2?'dribble':'idle',0,{flip:h.t==='behind'&&p>.12&&p<.22});const l=jmp(p,.45,.7,8);A(mate,24,p<.45?'idle':'shoot',l);
  if(p<.2)ballAt(c,h.t==='behind'?(p<.12?85:74):85,95-[0,2,4,2][t%4]);else if(p<.42){const q=seg2(p,.2,.42);ballAt(c,80-56*q,74-(h.t==='needle'?0:6*Math.sin(q*Math.PI)))}else if(p<.52)ballAt(c,24,100-l-31);shotBall(c,p,[24,100-l-31],.52,.85,46,1)}
 else if(h.t==='three'||h.t==='deep'){const x=h.t==='deep'?22:46,l=jmp(p,.25,.55,9);A(OPP,x+14,p<.28?'guard':'shoot',jmp(p,.3,.55,5),{flip:1});A(me,x,p<.25?'dribble':'shoot',l);
  if(p<.25)ballAt(c,x+5,95-[0,2,4,2][t%4]);else if(p<.38)ballAt(c,x,100-l-31);shotBall(c,p,[x,100-l-31],.38,.8,h.t==='deep'?56:44,h.make)}
 else if(h.t==='mid'||h.t==='fade'){const x=112-(h.t==='fade'?12*seg2(p,.3,.6):0),l=jmp(p,.28,.6,h.t==='fade'?10:8);A(OPP,124,p<.3?'guard':'shoot',jmp(p,.3,.55,5),{flip:1});A(me,x,p<.28?'dribble':'shoot',l);
  if(p<.28)ballAt(c,x+5,95-[0,2,4,2][t%4]);else if(p<.42)ballAt(c,x,100-l-31);shotBall(c,p,[x,100-l-31],.42,.8,26,h.make)}
 else if(h.t==='layup'||h.t==='dunk'){const run=seg2(p,0,.55),x=54+(h.t==='dunk'?100:92)*run,l=jmp(p,.55,.95,h.t==='dunk'?18:11);
  const dx=h.ankle&&p>.3?104:100+(x-100)*.75;A(OPP,dx,h.ankle&&p>.3?'fall':'guard',0,{flip:1});A(me,x,p<.55?'dribble':'shoot',l);
  if(p<.55)ballAt(c,x+5,95-[0,2,4,2][t%4]);else if(h.t==='dunk'){if(p<.78)ballAt(c,x+(RIM[0]-x)*seg2(p,.55,.78),100-l-31);else ballAt(c,RIM[0],Math.min(98,RIM[1]+(p-.78)*260))}
  else shotBall(c,p,[x,100-l-30],.68,.84,10,h.make)}
 else if(h.t==='post'){const l=jmp(p,.45,.75,7);A(OPP,150,'guard',jmp(p,.48,.7,4),{flip:1});A(me,138,p<.45?'dribble':'shoot',l,{flip:p<.45});
  if(p<.45)ballAt(c,132,95-[0,2,4,2][t%4]);shotBall(c,p,[138,100-l-31],.5,.8,16,h.make)}
 else if(h.t==='reb'){const pw=h.skill==='파워 리바운드',l=jmp(p,.42,.8,pw?16:12),ox=pw&&p>.45?166:158;
  A(OPP,ox,'jump',jmp(p,.42,.75,pw?5:9),{flip:1});A(mate,40,p<.2?'shoot':'idle',0);A(me,146,p<.42?'guard':'jump',l);
  if(p<.35){const [x,y]=arc([40,66],RIM,40,seg2(p,0,.35));ballAt(c,x,y)}else if(p<.58){const [x,y]=arc(RIM,[148,30],14,seg2(p,.35,.58));ballAt(c,x,y)}else ballAt(c,146,100-l-31)}
 else if(h.t==='block'){const l=jmp(p,.28,.6,15);A(OPP,118,p<.25?'dribble':'shoot',jmp(p,.25,.5,6));A(me,132,p<.28?'guard':'jump',l,{flip:1});
  if(p<.42){const [x,y]=arc([118,66],RIM,30,seg2(p,.25,.42)*.4);ballAt(c,p<.25?123:x,p<.25?95:y)}else{const [x,y]=arc([128,56],[30,96],12,seg2(p,.42,.85));ballAt(c,x,y)}}
 else if(h.t==='steal'){const ox=150-40*seg2(p,0,.4),mx=p<.45?100:100-80*seg2(p,.45,1);A(OPP,ox,p<.45?'dribble':'fall',0,{flip:1});A(me,mx,p<.4?'guard':'dribble',0,{flip:p>.45});
  if(p<.4)ballAt(c,ox-5,95-[0,2,4,2][t%4]);else ballAt(c,mx-5,95-[0,2,4,2][t%4])}
 else if(h.t==='assist'){A(OPP,64,'guard',0,{flip:1});A(me,74,p<.2?'dribble':'idle',0);const l=jmp(p,.45,.7,8);A(mate,36,p<.45?'idle':'shoot',l);
  if(p<.2)ballAt(c,79,95-[0,2,4,2][t%4]);else if(p<.42){const [x,y]=arc([74,72],[36,66],8,seg2(p,.2,.42));ballAt(c,x,y)}else if(p<.52)ballAt(c,36,100-l-31);shotBall(c,p,[36,100-l-31],.52,.85,44,1)}
 else if(h.t==='screen'){const mx=40+44*seg2(p,0,.45),l=jmp(p,.5,.75,8);A(me,74,'guard',0,{flip:1});A(OPP,p<.35?40+30*seg2(p,0,.35):70,p<.35?'guard':'fall',0);A(mate,p<.5?mx:84,p<.5?'dribble':'shoot',l);
  if(p<.5)ballAt(c,mx+5,95-[0,2,4,2][t%4]);else if(p<.56)ballAt(c,84,100-l-31);shotBall(c,p,[84,100-l-31],.56,.86,30,1)}
 if(p>.86){const txt=h.t==='buzzer'&&h.make?'BUZZER!':h.t==='alleyoop'||h.t==='lob'?'ALLEY-OOP':h.t==='block'?'BLOCK!':h.t==='steal'?'STEAL!':h.t==='screen'?'SCREEN!':h.t==='reb'?'REBOUND':h.make?'GOOD!':'MISS';c.fillStyle='#fff';c.fillRect(70,12,52,12);c.fillStyle='#222428';c.fillRect(70,23,52,1);c.font='bold 9px monospace';c.textAlign='center';c.fillText(txt,96,21);c.textAlign='start'}
}

/* ================= 연출 효과: 슬로모션 · 흔들림 · 파티클 =================
   하이라이트 그림(drawHL)은 그대로 두고, 시간을 늦추고 화면을 흔들고 위에 도트 파티클을 얹는다.
   파티클은 시간에서 바로 계산해서(상태 없음) 정수 픽셀로만 그린다. */

/** 공이 림에 닿는 순간 (진행률 0~1). 슬로모션·림 흔들림 기준 */
const SCORE_AT: Record<string, number> = {
  three: 0.8, deep: 0.8, buzzer: 0.82, stepback: 0.82, mid: 0.8, fade: 0.8, post: 0.8, sky: 0.82, dream: 0.82, ungu: 0.82,
  floater: 0.88, clutch: 0.88, layup: 0.84, dunk: 0.78, tip: 0.6, putback: 0.6, lob: 0.62, alleyoop: 0.62, behind: 0.85, needle: 0.85, assist: 0.85, screen: 0.86,
};
/** 블록·스틸처럼 득점이 아닌 결정적 순간 */
const IMPACT_AT: Record<string, number> = { block: 0.42, steal: 0.4, reb: 0.58 };
/** 화면 흔들림: [시작, 끝] */
const SHAKE: Record<string, [number, number]> = { dunk: [0.78, 0.88], block: [0.42, 0.52], putback: [0.58, 0.68], alleyoop: [0.62, 0.72] };
const isMakeShot = (h: Highlight) => h.t in SCORE_AT && !!h.make && h.t !== 'reb';

/** 슬로모션을 어디에 걸지 정한다. 득점 순간, 블록·스틸, 희귀 스킬 장면. 간소화면 없음 */
export function hlPlan(h: Highlight, rare: boolean, lite: boolean, spd: number): HlFx {
  if (lite) return { slowAt: null, slowMs: 0 };
  const at = isMakeShot(h) ? SCORE_AT[h.t] : IMPACT_AT[h.t] ?? (rare && h.t in SCORE_AT ? SCORE_AT[h.t] : null);
  return { slowAt: at === null ? null : Math.max(0, at - 0.03), slowMs: 300 / (spd || 1) };
}
const SLOW_K = 0.35; // 슬로모션 구간 재생 속도
/** 슬로모션 때문에 늘어나는 실제 시간(ms) */
export const hlExtra = (fx?: HlFx) => (fx && fx.slowAt !== null ? fx.slowMs * (1 - SLOW_K) : 0);
/** 실제 시각 → 그림에 쓸 시각 */
function virtualNow(h: HlState, now: number) {
  const fx = h.fx, e = now - h.t0;
  if (!fx || fx.slowAt === null) return now;
  const vs = fx.slowAt * h.D;
  if (e < vs) return now;
  if (e < vs + fx.slowMs) return h.t0 + vs + (e - vs) * SLOW_K;
  return now - fx.slowMs * (1 - SLOW_K);
}
export const slowing = (h: HlState, now: number) => {
  const fx = h.fx, e = now - h.t0;
  return !!fx && fx.slowAt !== null && e >= fx.slowAt * h.D && e < fx.slowAt * h.D + fx.slowMs;
};

/* 정수 픽셀 사각형 */
const px = (c: Ctx, x: number, y: number, w: number, hh: number, col: string) => {
  c.fillStyle = col;
  c.fillRect(Math.round(x), Math.round(y), w, hh);
};
/** 시간에 따라 같은 값이 나오는 작은 난수 */
const hr = (i: number, k: number) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** 먼지: 바닥에서 옆으로 퍼지며 가라앉는다 */
function dust(c: Ctx, x: number, y: number, q: number, n = 12) {
  if (q <= 0 || q >= 1) return;
  for (let i = 0; i < n; i++) {
    const dir = i % 2 ? 1 : -1, sp = 8 + hr(i, 1) * 18, up = 3 + hr(i, 2) * 8, z = q < 0.35 ? 3 : q < 0.7 ? 2 : 1;
    const dx = dir * sp * q, dy = -up * Math.sin(q * Math.PI);
    px(c, x + dx - 1, y + dy - z, z, z, ['#f6ecd6', '#8a5a3a', '#e8d2b0'][i % 3]);
  }
}
/** 충격: 짧은 방사선 + 별 */
function impact(c: Ctx, x: number, y: number, q: number) {
  if (q <= 0 || q >= 1) return;
  const r0 = 3 + q * 10, r1 = r0 + 6 - q * 4;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    for (let r = r0; r < r1; r += 1) px(c, x + Math.cos(a) * r, y + Math.sin(a) * r, i % 2 ? 1 : 2, i % 2 ? 1 : 2, i % 2 ? '#f4c430' : '#e04a3a');
  }
  if (q < 0.45) { px(c, x - 2, y - 2, 5, 5, '#f4c430'); px(c, x - 1, y - 1, 3, 3, '#ffffff'); px(c, x, y, 1, 1, '#e04a3a'); }
}
/** 림 흔들림 + 그물 튀는 도트 */
function rimHit(c: Ctx, q: number, t: number) {
  if (q <= 0 || q >= 1) return;
  if (t % 2) hoop(c, 1);
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (1.05 + 0.9 * (i / 8)), r = 3 + q * 12, z = q < 0.5 ? 2 : 1;
    px(c, RIM[0] - 3 + Math.cos(a) * r, RIM[1] + Math.sin(a) * r * 0.7, z, z, ['#f4c430', '#ffffff', '#e04a3a'][i % 3]);
  }
}
/** 3점 궤적 잔상: 같은 포물선의 조금 전 위치들 */
function trail(c: Ctx, h: Highlight, p: number) {
  const P: Record<string, { from: [number, number]; t0: number; t1: number; hh: number }> = {
    three: { from: [46, 60], t0: 0.38, t1: 0.8, hh: 44 }, deep: { from: [22, 60], t0: 0.38, t1: 0.8, hh: 56 },
    buzzer: { from: [24, 60], t0: 0.4, t1: 0.82, hh: 58 }, stepback: { from: [46, 60], t0: 0.4, t1: 0.82, hh: 46 },
  };
  const o = P[h.t];
  if (!o || p < o.t0 + 0.02 || p > o.t1) return;
  const cols = ['#F07B23', '#F07B23', '#f2a65a', '#f2a65a', '#f6c896', '#f9e2c8'];
  for (let k = 1; k <= 6; k++) {
    const q = seg2(p - k * 0.018, o.t0, o.t1);
    if (q <= 0) continue;
    const [x, y] = arc(o.from, RIM, o.hh, q), z = k < 3 ? 3 : k < 5 ? 2 : 1;
    px(c, x - z / 2, y - z / 2, z, z, cols[k - 1]);
  }
}
const SHAKE_PX = [[2, 0], [-2, 1], [1, -1], [-1, 0], [2, 1], [0, -1]];

/** 효과까지 붙여서 하이라이트 그리기 */
export function drawHLfx(c: Ctx, t: number, now: number, h: HlState, me: Look, mate: Look) {
  const vnow = virtualNow(h, now), p = clamp((vnow - h.t0) / h.D, 0, 1), sh = SHAKE[h.t];
  const shake = sh && p >= sh[0] && p < sh[1] && (h.make || h.t === 'block');
  c.save();
  if (shake) {
    const [dx, dy] = SHAKE_PX[t % SHAKE_PX.length];
    c.fillStyle = '#222428';
    c.fillRect(0, 0, 192, 108);
    c.translate(dx, dy);
  }
  drawHL(c, t, vnow, h, me, mate);
  /* 파티클 */
  if (h.t === 'three' || h.t === 'deep' || h.t === 'buzzer' || h.t === 'stepback') trail(c, h, p);
  const at = SCORE_AT[h.t];
  if (at !== undefined && h.make && h.t !== 'dunk' && h.t !== 'putback' && h.t !== 'alleyoop' && h.t !== 'lob') rimHit(c, seg2(p, at, at + 0.1), t);
  if (h.t === 'dunk') { if (h.make) rimHit(c, seg2(p, 0.78, 0.9), t); dust(c, 154, 100, seg2(p, 0.93, 1), 10); }
  if (h.t === 'putback') dust(c, 150, 100, seg2(p, 0.68, 0.82));
  if (h.t === 'alleyoop' || h.t === 'lob') dust(c, 156, 100, seg2(p, 0.84, 0.98));
  if (h.t === 'layup') dust(c, 146, 100, seg2(p, 0.93, 1), 5);
  if (h.t === 'block') impact(c, 130, 52, seg2(p, 0.42, 0.56));
  if (h.t === 'steal') impact(c, 106, 92, seg2(p, 0.4, 0.52));
  c.restore();
}
