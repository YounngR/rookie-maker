/* 배경, 얼굴, 전설 실루엣, 엔딩 장면, 무대 상태 */
import type { BgKey, Look, MgKey, Pose } from '../data/types';
import { HAIRC, HAIRS, JER, SKIN } from '../data/balance';
import { MG } from '../data/managers';
import type { Ending } from '../data/endings';
import type { Profile, Scene } from '../engine/types';
import { ASSET, drawActor, hoop, type Ctx } from './sprites';
import type { HlState } from './highlight';

export const look = (P: Profile, b: { h: number; w: number }): Look => ({ skin: SKIN[P.skin], hair: HAIRC[P.hairC], hs: HAIRS[P.hair][0], j: JER[P.jer][0], t: JER[P.jer][1], sh: JER[P.jer][0], h: b.h, w: b.w });
export const mateLook = (P: Profile): Look => ({ skin: '#e7b48a', hair: '#5a3a22', hs: 'buzz', j: JER[P.jer][0], t: JER[P.jer][1], sh: JER[P.jer][0], h: 193, w: 88 });
export const DEFB = { h: 185, w: 82 };

/** 육성 화면 모니터가 그리는 것. React 리렌더와 상관없이 rAF가 읽는다 */
export const stage: { scene: Scene; me: Look | null; mate: Look | null; hl: HlState | null } = {
  scene: { bg: 'gym', pose: 'idle', npcs: [], zz: 0 }, me: null, mate: null, hl: null,
};

const hsh=(x: number,y: number)=>((x*73856093)^(y*19349663))>>>0;
export function drawBg(c: Ctx,bg: BgKey,t: number){
 if(ASSET.bg[bg]){c.drawImage(ASSET.bg[bg],0,0,192,108);return}
 const R=(x: number,y: number,w: number,h: number,col: string)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
 if(bg==='gym'){
  R(0,0,192,64,'#2B4C9B');for(let x=0;x<192;x+=24)R(x,30,1,34,'#244283');R(0,0,192,30,'#e9ecef');
  for(let i=0;i<6;i++){R(8+i*31,6,20,14,'#9cc0e4');R(17+i*31,6,2,14,'#e9ecef')}
  R(14,36,36,18,'#F6F7F4');R(17,40,22,1,'#D9352B');R(17,44,28,1,'#1F57D6');R(17,48,16,1,'#222428');
  R(0,62,192,2,'#F07B23');R(0,64,192,44,'#d39758');for(let y=68;y<108;y+=5){R(0,y,192,1,'#c2854a');R((y*13)%60,y-4,1,4,'#c2854a');R((y*13)%60+90,y-4,1,4,'#c2854a')}
  R(148,66,44,42,'#1F57D6');R(148,66,1,42,'#fff');
  R(184,18,4,48,'#555');R(172,22,12,2,'#555');R(167,12,5,24,'#222428');R(168,13,3,22,'#fff');
  R(155,30,13,2,'#F07B23');for(let j=0;j<6;j++)for(let i=0;i<11;i+=2)R(156+i+(j%2),32+j,1,1,'#fff');
 }else if(bg==='weight'){
  R(0,0,192,108,'#4b4f5c');R(8,8,176,38,'#8aa0b4');for(let i=0;i<5;i++)R(20+i*36,10,6,34,'#a9bccc');
  R(0,64,192,44,'#2b2d34');for(let x=0;x<192;x+=16)R(x,64,1,44,'#383b45');for(let y=72;y<108;y+=10)R(0,y,192,1,'#383b45');
  R(8,52,70,4,'#1c1915');for(let i=0;i<6;i++){R(11+i*11,46,3,6,'#222');R(15+i*11,48,2,2,'#777');R(17+i*11,46,3,6,'#222')}
  R(124,84,40,5,'#D9352B');R(128,89,3,10,'#333');R(156,89,3,10,'#333');
 }else if(bg==='film'){
  R(0,0,192,108,'#1a1d29');R(34,6,124,54,'#0d0f16');R(36,8,120,50,'#1F57D6');R(46,16,100,34,'#d39758');
  R(96,16,1,34,'#fff');R(46,16,100,1,'#fff');R(46,49,100,1,'#fff');
  [[60,24],[76,38],[110,28],[126,40],[88,22]].forEach(([x,y],i)=>R(x,y,3,3,i<3?'#D9352B':'#1F57D6'));
  if(t%8<4)R(66,30,24,1,'#F07B23');
  R(0,66,192,42,'#262a38');for(let i=0;i<6;i++){R(6+i*32,84,24,10,'#7a2b2b');R(6+i*32,80,24,4,'#9a3b35')}
 }else if(bg==='dorm'){
  R(0,0,192,108,'#5d6b58');R(16,10,44,32,'#1c1915');R(18,12,40,28,'#1c2340');R(46,16,6,6,'#fff');
  [[24,18],[32,30],[40,14],[28,34]].forEach(([x,y])=>R(x,y,1,1,t%6<3?'#fff':'#9cc0e4'));
  R(80,12,20,28,'#D9352B');R(86,18,8,8,'#F07B23');R(84,32,12,2,'#fff');
  R(0,70,192,38,'#7a5a3c');for(let y=74;y<108;y+=6)R(0,y,192,1,'#6b4d32');
  R(118,62,68,20,'#F6F7F4');R(140,62,46,20,'#1F57D6');R(122,58,16,8,'#fff');R(118,82,3,8,'#3a2a1c');R(183,82,3,8,'#3a2a1c');
 }else if(bg==='city'){
  R(0,0,192,108,'#1c2340');for(let i=0;i<30;i++){const h=hsh(i,7);R(h%192,(h>>8)%40,1,1,'#cfd8ff')}
  [[0,26,34],[28,20,44],[50,30,26],[82,22,50],[106,34,30],[142,24,40],[166,26,52]].forEach(([x,w,h],i)=>{R(x,60-h,w,h,'#2a2f4a');
   for(let yy=64-h;yy<56;yy+=5)for(let xx=x+3;xx<x+w-3;xx+=5)if(hsh(xx,yy+i)%3===0)R(xx,yy,2,2,(hsh(xx,yy)+t)%23===0?'#2a2f4a':'#f2d36b')});
  R(0,60,192,48,'#4d5560');R(0,60,192,1,'#9aa0aa');for(let x=0;x<192;x+=6)R(x,52,1,8,'#7a808a');R(0,52,192,1,'#7a808a');
  R(176,20,2,40,'#333');R(170,18,12,3,'#333');R(171,21,10,2,'#f2d36b');
 }else if(bg==='arena'||bg==='court'){
  R(0,0,192,60,'#1d1f26');const pal=['#D9352B','#1F57D6','#e9ecef','#F07B23','#555'];
  for(let y=12;y<56;y+=3)for(let x=1;x<192;x+=3){const h=hsh(x,y);R(x,y-((h+t)%7===0?1:0),2,2,pal[h%5])}
  R(0,58,192,4,'#000');R(0,62,192,46,'#d9a066');for(let y=66;y<108;y+=5)R(0,y,192,1,'#c48c55');
  if(bg==='court'){R(118,62,74,46,'#c25d3a');R(118,62,1,46,'#fff');R(62,62,1,46,'#fff');hoop(c)}
  else{R(70,1,52,9,'#000');R(72,3,48,5,'#3a0d0a')}
 }
}
const faceCache: Record<string,string>={};
/* 매니저 도트 얼굴: 전신을 그린 뒤 머리 부분만 잘라 쓴다 */
export function faceURL(k: MgKey){if(faceCache[k])return faceCache[k];const c=document.createElement('canvas');c.width=40;c.height=60;const x=c.getContext('2d') as Ctx;
 drawActor(x,MG[k].look,20,58,'idle',1,k);const d=x.getImageData(0,0,40,60).data;let top=0;
 outer:for(let y=0;y<60;y++)for(let i=8;i<32;i++)if(d[(y*40+i)*4+3]>0){top=y;break outer}
 const o=document.createElement('canvas');o.width=12;o.height=12;(o.getContext('2d') as Ctx).drawImage(c,14,top,12,12,0,0,12,12);return faceCache[k]=o.toDataURL()}
/* 전설 실루엣: 얼굴 없이 검은 몸만 */
const LEGLOOK: Record<string,{h:number;w:number;p:Pose}>={deep:{h:190,w:82,p:'shoot'},putback:{h:212,w:132,p:'jump'},sky:{h:218,w:104,p:'shoot'},dream:{h:208,w:112,p:'dribble'},ungu:{h:198,w:96,p:'shoot'},needle:{h:196,w:100,p:'dribble'}};
const silCache: Record<string,string>={};
export function legSil(id: string){if(silCache[id])return silCache[id];const L=LEGLOOK[id],c=document.createElement('canvas');c.width=40;c.height=60;const x=c.getContext('2d') as Ctx;
 const k='#2a2b31';drawActor(x,{skin:k,hair:k,hs:id==='putback'?'buzz':id==='sky'?'bald':'short',j:k,t:k,sh:k,h:L.h,w:L.w},20,58,L.p,2);
 const d=x.getImageData(0,0,40,60);for(let i=0;i<d.data.length;i+=4)if(d.data[i+3]){d.data[i]=d.data[i+1]=d.data[i+2]=34}x.putImageData(d,0,0);return silCache[id]=c.toDataURL()}
export function endScene(c: Ctx,t: number,e: Ending,me: Look){const id=e[0],R=(x: number,y: number,w: number,h: number,col: string)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};drawBg(c,e[4],t);
 const gray: Look={skin:'#e7b48a',hair:'#b8b8b8',hs:'buzz',j:'#7a7f88',t:'#fff',sh:'#7a7f88',h:178,w:84};
 const tree=(x: number)=>{R(x,62,4,38,'#6b4a2a');R(x-8,44,20,20,'#2f8a3a');R(x-5,40,14,6,'#3ea64b')},bench=(x: number)=>{R(x,90,30,3,'#8a5a2a');R(x+2,93,2,7,'#5a3a1c');R(x+26,93,2,7,'#5a3a1c')},
  car=(x: number,col: string)=>{R(x,86,34,10,col);R(x+6,80,20,7,col);R(x+8,81,7,5,'#bfe3f2');R(x+17,81,7,5,'#bfe3f2');R(x+4,95,6,5,'#16171a');R(x+24,95,6,5,'#16171a')},
  confetti=()=>{for(let i=0;i<24;i++){const x=(i*37+t*3)%192,y=(i*23+t*5)%90;R(x,y,2,2,['#e0a800','#D9352B','#1F57D6','#2fa84f'][i%4])}},
  spot=(x: number)=>{c.fillStyle='rgba(255,236,150,.35)';c.beginPath();c.moveTo(x-4,0);c.lineTo(x+4,0);c.lineTo(x+22,100);c.lineTo(x-22,100);c.fill()};
 let pose: Pose=(['idle','dribble','shoot'] as Pose[])[Math.floor(t/20)%3],mx=96;
 switch(id){
  case 1:tree(30);tree(160);bench(120);R(70,40,2,60,'#5d626b');R(64,38,14,8,'#c9ccd2');pose='dribble';break;
  case 2:R(150,84,14,16,'#1F57D6');R(152,80,10,4,'#c9ccd2');drawActor(c,gray,40,100,'idle',t);drawActor(c,{...gray,hair:'#cfcfcf',hs:'bald'},62,100,'dribble',t+3);break;
  case 3:R(20,30,60,14,'#fff3c4');R(22,34,56,2,'#D9352B');R(22,38,40,2,'#1F57D6');break;
  case 4:for(let i=0;i<3;i++)R(140+i*12,100-12*(i%2+1),11,12*(i%2+1),'#b07a3a');R(20,70,26,30,'#d9a400');R(24,62,4,8,'#16171a');break;
  case 5:car(6,'#D9352B');car(150,'#1F57D6');R(176,40,2,46,'#5d626b');R(170,38,14,8,'#c9ccd2');break;
  case 6:R(8,54,90,40,'#2fa84f');for(let i=0;i<5;i++)R(14+i*16,60,12,12,'#bfe3f2');R(16,90,12,10,'#16171a');R(74,90,12,10,'#16171a');mx=130;pose='idle';break;
  case 7:R(30,88,130,4,'#8a5a2a');R(34,92,3,8,'#5a3a1c');R(152,92,3,8,'#5a3a1c');R(90,74,12,3,'#fff3c4');pose='idle';break;
  case 8:R(20,88,60,4,'#8a5a2a');R(24,92,3,8,'#5a3a1c');R(72,92,3,8,'#5a3a1c');mx=120;pose='dribble';break;
  case 9:R(56,8,80,40,'#16171a');R(60,12,72,32,'#1F57D6');drawActor(c,me,96,44,'idle',0);break;
  case 10:R(140,10,44,14,'#16171a');R(144,14,36,6,'#e0a800');pose='shoot';break;
  case 11:[['#D9352B','#fff3c4'],['#1F57D6','#fff3c4'],['#2fa84f','#d9a400']].forEach(([a,b],i)=>{R(20+i*24,14,16,10,a);R(20+i*24,18,16,2,b);R(19+i*24,14,1,30,'#5d626b')});break;
  case 12:R(120,80,60,14,'#7a3fc0');R(120,76,18,6,'#fff3c4');R(100,62,4,8,'#16171a');R(101,63,2,5,'#5fb3e0');pose='idle';break;
  case 13:R(60,74,72,26,'#16171a');R(64,78,64,4,'#e0a800');R(90,58,12,4,'#16171a');pose='idle';break;
  case 14:R(10,20,30,40,'#fff3c4');R(14,24,22,32,'#D9352B');drawActor(c,{skin:'#6b4128',hair:'#1d1a1a',hs:'short',j:'#1F57D6',t:'#fff',sh:'#1F57D6',h:200,w:100},126,100,'guard',t,null,{flip:1});mx=96;pose='dribble';break;
  case 15:spot(50);spot(140);R(40,92,112,8,'#e0a800');confetti();pose='shoot';break;
  case 16:R(0,0,192,40,'rgba(20,22,40,.55)');R(160,10,8,8,'#fff3c4');R(176,40,2,60,'#5d626b');R(170,38,14,8,'#c9ccd2');pose='dribble';break;
  case 17:R(140,60,14,10,'#16171a');R(146,70,2,30,'#5d626b');R(140,98,14,2,'#5d626b');R(130,52,34,4,'#fff3c4');R(150,63,3,3,'#D9352B');pose='dribble';break;
  case 18:spot(96);R(126,54,2,46,'#5d626b');R(124,50,6,6,'#16171a');R(120,98,14,2,'#5d626b');pose='idle';break;
  case 19:R(120,40,60,40,'#fffdf4');R(118,38,64,2,'#5d626b');R(130,50,4,4,'#D9352B');R(150,60,4,4,'#1F57D6');R(134,52,16,1,'#16171a');R(158,46,1,14,'#16171a');pose='idle';mx=80;break}
 if(id!==9)drawActor(c,me,mx,100,pose,t)}
