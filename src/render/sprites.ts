/* 캐릭터 도트: Aseprite 스프라이트가 있으면 쓰고, 없으면 코드로 그린다 */
import type { Look, MgKey, Pose } from '../data/types';
import { MANAGER_KEYS } from '../data/types';
import { clamp } from '../engine/rng';

export type Ctx = CanvasRenderingContext2D;
export interface ActorOpt { lift?: number; flip?: number | boolean; noball?: number }
interface Frame { frame: { x: number; y: number; w: number; h: number }; duration?: number }
interface Sprite { img: HTMLImageElement; fr: Frame[]; tags: Record<string, Frame[]>; cache: Record<string, HTMLCanvasElement> }
const KEY: [number, number, number, string][] = [[255, 0, 255, 'skin'], [192, 0, 192, 'skin2'], [0, 255, 255, 'hair'], [255, 0, 0, 'j'], [0, 255, 0, 't'], [0, 0, 255, 'sh']];
export const ASSET: { spr: Record<string, Sprite>; bg: Record<string, HTMLImageElement> } = { spr: {}, bg: {} };
const hex = (h: string) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const BASE = import.meta.env.BASE_URL + 'assets/images/';
async function loadAse(name: string) {
  try {
    const r = await fetch(`${BASE}${name}.json`);
    if (!r.ok) return;
    const j = await r.json(), img = new Image();
    img.src = BASE + (j.meta.image || name + '.png').split('/').pop();
    await img.decode();
    const fr: Frame[] = Array.isArray(j.frames) ? j.frames : Object.values(j.frames), tags: Record<string, Frame[]> = {};
    (j.meta.frameTags || []).forEach((t: { name: string; from: number; to: number }) => (tags[t.name] = fr.slice(t.from, t.to + 1)));
    ASSET.spr[name] = { img, fr, tags, cache: {} };
  } catch { /* 없으면 코드 도트 */ }
}
async function loadBg(n: string) {
  try { const img = new Image(); img.src = `${BASE}bg_${n}.png`; await img.decode(); ASSET.bg[n] = img; } catch { /* 없으면 코드 배경 */ }
}
let loaded = false;
/** 에셋은 있을 때만 쓴다. public/assets/images 에 넣으면 자동으로 바뀐다 */
export function loadAssets() {
  if (loaded || typeof document === 'undefined') return;
  loaded = true;
  ['player_s', 'player_m', 'player_l', ...MANAGER_KEYS.map((k) => 'npc_' + k)].forEach(loadAse);
  ['gym', 'weight', 'film', 'dorm', 'city', 'arena', 'court'].forEach(loadBg);
}
function recolor(a: Sprite,o: Look): HTMLCanvasElement {const id=[o.skin,o.hair,o.j,o.t,o.sh].join();if(a.cache[id])return a.cache[id];
 const c=document.createElement('canvas');c.width=a.img.width;c.height=a.img.height;const x=c.getContext('2d') as CanvasRenderingContext2D;x.drawImage(a.img,0,0);
 const d=x.getImageData(0,0,c.width,c.height),p=d.data,sk=hex(o.skin),val: Record<string,number[]>={skin:sk,skin2:sk.map(v=>v*.78|0),hair:hex(o.hair),j:hex(o.j),t:hex(o.t),sh:hex(o.sh||o.j)};
 for(let i=0;i<p.length;i+=4)for(const k of KEY)if(p[i]===k[0]&&p[i+1]===k[1]&&p[i+2]===k[2]){const v=val[k[3]];p[i]=v[0];p[i+1]=v[1];p[i+2]=v[2];break}
 x.putImageData(d,0,0);return a.cache[id]=c}
export function drawActor(c: Ctx,o: Look,cx: number,fy: number,pose: Pose|'run',t: number,key?: MgKey|null,op: ActorOpt={}){
 const a: Sprite|undefined=key?ASSET.spr['npc_'+key]:ASSET.spr[o.h<190?'player_s':o.h<=205?'player_m':'player_l'];
 if(a){const seq=a.tags[pose]||a.tags.idle||a.fr,dur=seq[0].duration||125,f=seq[Math.floor(t*125/dur)%seq.length].frame,y=fy-(op.lift||0);
  c.save();if(op.flip){c.translate(cx*2,0);c.scale(-1,1)}c.drawImage(recolor(a,o),f.x,f.y,f.w,f.h,Math.round(cx-f.w/2),y-f.h,f.w,f.h);c.restore();return}
 drawChar(c,o,cx,fy,pose,t,op);
}

/* ---------- 코드 도트 (임시 그래픽) ---------- */
function drawChar(c: Ctx,o: Look,cx: number,fy: number,pose: string,t: number,op: ActorOpt={}){
 const M=new Map<string,[number,number,string]>(),P=(x: number,y: number,col: string)=>M.set(x+','+y,[x,y,col]);
 const R=(x0: number,y0: number,w: number,h: number,col: string)=>{for(let i=0;i<w;i++)for(let j=0;j<h;j++)P(x0+i,y0+j,col)};
 const iw=o.h*1.05-115,wf=(o.w-iw)/10,e=clamp(Math.round(wf*.8),0,2),sk=o.skin;
 const legH=clamp(3+Math.round((o.h-165)/12),3,8),torH=o.h>=205?7:6,arm=torH+1;
 const gy=fy;fy-=Math.round(op.lift||0);
 if(pose==='fall'){R(cx-11,fy-5,6,5,sk);R(cx-11,fy-5,6,2,o.hair);R(cx-5,fy-5,8,5,o.j);R(cx+3,fy-4,3,4,o.sh||o.j);R(cx+6,fy-3,7,2,sk);R(cx+13,fy-3,2,3,'#fff')}
 else{
 const sp=pose==='guard'?1:0,lh=legH-(pose==='guard'?1:0),run=pose==='run'&&t%2;
 R(cx-4-sp+(run?-1:0),fy-1,3,1,'#fff');R(cx+1+sp+(run?1:0),fy-1,3,1,'#fff');
 R(cx-3-sp,fy-2,2,1,'#fff');R(cx+1+sp,fy-2,2,1,'#fff');
 R(cx-3-sp,fy-1-lh,2,lh-1,sk);R(cx+1+sp,fy-1-lh,2,lh-1,sk);
 const bx0=cx-3-Math.ceil(e/2),bw=6+e,bx1=bx0+bw-1,y0=fy-1-lh-3;
 R(bx0,y0,bw,3,o.sh||o.j);R(bx0,y0,1,3,o.t);R(bx1,y0,1,3,o.t);
 const yT=y0-torH;R(bx0,yT,bw,torH,o.j);R(cx-1,yT+2,2,2,o.t);R(bx0,yT,1,torH,o.t);R(bx1,yT,1,torH,o.t);
 const bob=(pose==='idle'&&t%8<4)?1:0,ball='#F07B23';
 if(pose==='shoot'||pose==='jump'){R(bx0-1,yT-arm+1,1,arm,sk);R(bx1+1,yT-arm+1,1,arm,sk);if(!op.noball&&(pose==='shoot'||t%6<3))R(cx-2,yT-arm-2+(pose==='shoot'&&t%8>=4?-3:0),4,3,ball)}
 else if(pose==='dribble'||pose==='run'){R(bx0-1,yT,1,arm,sk);R(bx1+1,yT,1,arm-1,sk);if(!op.noball&&pose==='dribble')R(bx1+2,fy-4-[0,2,4,2][t%4],3,3,ball)}
 else if(pose==='guard'){R(bx0-4,yT+1,4,1,sk);R(bx1+1,yT+1,4,1,sk);R(bx0-4,yT,1,1,sk);R(bx1+4,yT,1,1,sk)}
 else if(pose==='lift'){const u=t%6<3?0:2;R(bx0-1,yT-4+u,1,5-u,sk);R(bx1+1,yT-4+u,1,5-u,sk);R(bx0-6,yT-5+u,bw+12,1,'#777');R(bx0-7,yT-8+u,2,6,'#222');R(bx1+6,yT-8+u,2,6,'#222')}
 else{R(bx0-1,yT+bob,1,arm-bob,sk);R(bx1+1,yT+bob,1,arm-bob,sk)}
 R(cx-1,yT-1,2,1,sk);
 const hy=yT-7+bob;R(cx-3,hy,6,6,sk);
 if(t%24!==0){P(cx-2,hy+3,'#222428');P(cx+1,hy+3,'#222428')}
 const hc=o.hair;
 if(o.hs==='short'){R(cx-3,hy,6,2,hc);P(cx-3,hy+2,hc);P(cx+2,hy+2,hc)}
 else if(o.hs==='buzz')R(cx-3,hy,6,1,hc);
 else if(o.hs==='afro'){R(cx-4,hy-3,8,4,hc);R(cx-3,hy-4,6,1,hc);P(cx-4,hy+1,hc);P(cx+3,hy+1,hc)}
 else if(o.hs==='long'){R(cx-3,hy,6,2,hc);R(cx-4,hy+1,1,6,hc);R(cx+3,hy+1,1,6,hc)}
 else if(o.hs==='part'){R(cx-3,hy,6,2,hc);R(cx-4,hy,2,3,hc);P(cx+2,hy+2,hc)}
 else if(o.hs==='band'){R(cx-3,hy,6,1,hc);R(cx-3,hy+1,6,1,'#D9352B')}
 else if(o.hs==='mohawk'){R(cx-1,hy-3,2,4,hc)}
 else if(o.hs==='bun'){R(cx-3,hy,6,2,hc);R(cx-2,hy-3,4,3,hc);P(cx-3,hy+2,hc);P(cx+2,hy+2,hc)}
 }
 const fx=op.flip?(x: number)=>2*cx-x:(x: number)=>x;
 c.fillStyle='rgba(0,0,0,.28)';c.fillRect(cx-6,gy,12+e,2);
 c.fillStyle='#16171a';
 for(const [x,y] of M.values())for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])if(!M.has((x+dx)+','+(y+dy)))c.fillRect(fx(x+dx),y+dy,1,1);
 for(const [x,y,col] of M.values()){c.fillStyle=col;c.fillRect(fx(x),y,1,1)}
}
export function ballAt(c: Ctx,x: number,y: number){x=Math.round(x);y=Math.round(y);c.fillStyle='#16171a';c.fillRect(x-2,y-1,5,3);c.fillRect(x-1,y-2,3,5);c.fillStyle='#F07B23';c.fillRect(x-1,y-1,3,3)}
export function hoop(c: Ctx,shake?: number|boolean){const R=(x: number,y: number,w: number,h: number,col: string)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};const s=shake?1:0;
 R(184,22,4,44,'#555');R(174,26,10,2,'#555');R(170,16,5,26,'#222428');R(171,17,3,24,'#fff');
 R(156,38+s,15,2,'#F07B23');for(let j=0;j<6;j++)for(let i=0;i<13;i+=2)R(157+i+(j%2)-Math.floor(j/2)*0,40+j+s,1,1,'#fff')}
