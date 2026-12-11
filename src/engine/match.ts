/* 경기: 시뮬레이션, 대회 진행 */
import { COND, EXP, MATCH, SN, TN, TOUR, type Tourney } from '../data/balance';
import { HEAVY } from '../data/traits';
import { MG } from '../data/managers';
import { T } from '../data/dialogue';
import { isBig } from '../data/skills';
import type { Pos, StatKey } from '../data/types';
import { G, REPLAY, chip, choose, getIO, hud, say, setScene } from './ctx';
import { clamp, gauss, pick, rand, rnd } from './rng';
import { addAll, addCond, addHype, addSta, addStat, gainT, lead, sk, sv, tr, vo } from './training';
import { mainK } from './progression';
import { runEv } from './events';
import type { Highlight, MatchEvent, MatchResult, MatchStats } from './types';

type Zone = 'out' | 'mid' | 'paint';
type Act = 'three' | 'mid' | 'drive' | 'post';
interface ShotCtx { q: number; cm: number; cs?: boolean; corner?: boolean; buzz?: number; cl?: boolean; flo?: boolean; oop?: number; roll?: number; pop?: number }
const CAP_SHOT = MATCH.capShot, CAP_MATE = MATCH.capMate, CAP_STL = MATCH.capStl;
export const staF = () => (tr('철저한 자기관리') || G.sta >= 50 ? 1 : 1 - ((50 - G.sta) / 50) * 0.25);

export function simGame(str: number): MatchResult {
 const s=G.s,pos=G.pos,big=isBig(pos)&&!tr('스몰빅'),gd=pos==='PG'||pos==='SG',sf=staF(),nm=G.P.name,heavy=HEAVY.some(n=>tr(n)),v=sv;
 const condAt=(q: number)=>{let c=G.cond;if(tr('철저한 자기관리')&&c<2)c=2;if(q===4&&tr('기적의 사나이')&&c<4)c++;let m=COND[c][2];if(tr('기분파')&&(c===4||c<=1))m=1+(m-1)*2;return m};
 let out=false;const ftp=clamp((.45+((s.MID*.4+s.TPT*.3+s.IQ*.3)-40)/150)*sf,.35,.93);
 const L=(k: StatKey)=>tr(SN[k]+' 한계 돌파')?.06:0,all=tr('올라운더')?.02:0;
 const rebM=(tr('보드 지배자')||tr('리바운드 가드')?1.3:1)*(tr('스몰빅')?.7:1)*(tr('거인')?1.3:1)*(tr('차징 유도 장인')||tr('번개 가드')?.85:1)*(tr('골밑 불도저')?1.15:1)*(1+L('REB')*5);
 const st: MatchStats={pts:0,reb:0,ast:0,stl:0,blk:0,tov:0,fgm:0,fga:0,tpm:0,tpa:0,fta:0,ftm:0,pf:0,chg:0,sa:0};
 let us=0,op=0;const ev: MatchEvent[]=[];
 const fts=(n: number)=>{let m=0;for(let j=0;j<n;j++){st.fta++;if(rand()<ftp){m++;st.ftm++;st.pts++;us++}}return m};
 const add=(txt: string,me?: number,hl?: Highlight|null)=>ev.push({txt,me,hl,a:us,b:op,s:[st.pts,st.reb,st.ast,st.stl+st.blk,st.pf]});
 /* 경기 중 상태 */
 let heat=0,threes=0,two=0,fake=0,maes=0,stop=false;
 const own=tr('팀 퍼스트')?.45:.5;
 /* 공격 성향 */
 const w3=s.TPT*(big?(tr('스트레치 빅')?.9:.35):1.1)*(1+.2*Math.max(v('스텝백 3점'),v('딥 3점'))),wM=s.MID*.8,wD=(s.DRB+s.ATH)/2*(big?(tr('핸들러 빅')?.9:.55):1),wP=s.INS*(big?1.05:.4),wA=(s.PAS+s.IQ)/2*(tr('포인트 포워드')||tr('스몰빅')?1.2:.9);
 const avg=(w3+wM+wD+wP)/4,rel=(x: number)=>x*Math.pow(x/avg,2);
 const ZW={out:rel(w3)+wA*(gd?.5:.2)+rel(wD)*.5,mid:rel(wM)+wA*.3,paint:rel(wP)+rel(wD)*.3+(big?s.REB*.1:0)};
 const pickZ=(): Zone=>{let r=rand()*(ZW.out+ZW.mid+ZW.paint);if((r-=ZW.out)<0)return 'out';if((r-=ZW.mid)<0)return 'mid';return 'paint'};
 const ZR: Record<Zone,number>={paint:1,mid:.5,out:.2},ZN: Record<Zone,string>={paint:'골밑',mid:'미드레인지',out:'외곽'};
 const spacing=(z: Zone)=>z==='out'&&s.TPT>=65?(big?.05:.03)*(s.TPT>=80?1.3:1):0;
 const scrQ=clamp((s.INS*.4+s.ATH*.3+s.IQ*.3-40)/400,.02,.12)+(heavy?.02:0)+(big?.02:0),scrP=(big?.45:pos==='SF'?.28:.15)+.15*v('철벽 스크린')+(tr('팀 퍼스트')?.1:0);
 const MU=({C:[['포스트형 센터','paint',.7],['스트레치 빅','out',.3]],PF:[['파워형 빅맨','paint',.55],['스트레치 빅','out',.45]],SF:[['슬래셔 윙','paint',.45],['슈터 윙','out',.55]],SG:[['슈터','out',.7],['슬래셔','paint',.3]],PG:[['볼 핸들러','out',.75],['돌파형 가드','paint',.25]]} as Record<Pos,[string,Zone,number][]>)[pos];
 const mu=rand()<MU[0][2]?MU[0]:MU[1],swt=s.ATH>=70&&s.DEF>=65;
 add(`상대는 ${mu[0]}. ${nm}이(가) ${ZN[mu[1]]}을(를) 맡는다.${big&&mu[1]==='out'?(swt?' 발이 따라간다.':' 골밑을 비우고 끌려 나가야 한다.'):''}`,0,null);
 const SOCK=G.socks?.03:0;G.socks=0;
 /* 슛 보정: 스킬은 종류별 +15%p까지 */
 const mood=()=>(tr('빅마우스')?(us<op?.05:us>op?-.02:0):0);
 const mateB=()=>Math.min(CAP_MATE,(threes>=2?.05*v('그래비티'):0)+(tr('황금 인맥')?.05:0)+(two>=10?.04*v('더블팀 유발'):0)+(maes?.1*v('마에스트로'):0));
 function shot(act: Act,ctx: ShotCtx){
  const stat=({three:s.TPT,mid:s.MID,drive:(s.DRB+s.ATH+s.INS)/3,post:s.INS} as Record<Act,number>)[act];
  const base=({three:.2,mid:.3,drive:.36,post:.38} as Record<Act,number>)[act],div=({three:150,mid:160,drive:150,post:150} as Record<Act,number>)[act];
  let skb=({three:.05*v('캐치앤슛')*(ctx.cs?1:0)+.04*v('스텝백 3점')+(ctx.corner?.12*v('코너 스페셜리스트'):0)+(stop?.08*v('풀업 3점'):0)+heat+.12*v('딥 3점')+(ctx.buzz?.15*v('버저비터'):0)+(ctx.pop?.05*v('픽앤팝'):0),
   mid:.03*v('캐치앤슛')*(ctx.cs?1:0)+(sk('언가더블 페이더웨이')?.13*v('언가더블 페이더웨이'):.07*v('페이더웨이'))+.04*v('턴어라운드 점퍼')+.05*v('뱅크슛')+.03*v('코트 비전')+(ctx.flo?.08*v('플로터'):0)+(ctx.pop?.05*v('픽앤팝'):0),
   drive:.06*v('앵클브레이커')+(ctx.flo?.08:.03)*v('플로터')+.03*v('유로스텝')+.04*v('스핀무브')+(sk('트리플클러치')?.03*v('트리플클러치'):.02*v('더블클러치'))+.04*v('하이플라이어')+(isBig(pos)?0:.04*v('픽앤롤'))+(fake?.12*v('페이크 마스터'):0)+(ctx.oop?.08*v('앨리웁'):0)+(ctx.roll?.05*v('픽앤롤'):0),
   post:.06*v('포스트 마스터')+(sk('스카이훅')?.12*v('스카이훅'):.05*v('훅샷'))+.04*v('업앤언더')+.1*v('드림쉐이크')+.03*v('스핀무브')+.02*v('플로터')} as Record<Act,number>)[act];
  skb=Math.min(CAP_SHOT,skb)+(ctx.cl?.06*v('아이스맨'):0);
  const trb=({three:(tr('스나이퍼')||tr('스트레치 빅')?.04:0)+(tr('스몰빅')?.03:0)+L('TPT'),mid:(tr('미드레인지 마에스트로')?.04:0)+L('MID'),
   drive:(tr('불도저 가드')?.04:0)+(tr('볼 핸들러')||tr('핸들러 빅')?.04:0)+(tr('괴물 피지컬')?.05:0)+L('DRB'),post:(tr('페인트 지배자')?.04:0)+(tr('불도저')||tr('거인')?.04:0)+(tr('골밑 불도저')?.05:0)+L('INS')} as Record<Act,number>)[act];
  const q4=ctx.q===4?(tr('실전 공포증')?-.04:0)+(tr('기적의 사나이')&&G.cond===4?.04:0):0;
  return clamp((base+(stat-40)/div+skb+trb+all+mood()+q4+SOCK-(two>=10?.03*v('더블팀 유발'):0))*ctx.cm,.08,.88)}
 function myShot(act: Act,q: number,cm: number,ctx: {buzz?: number;flo?: boolean;oop?: number;roll?: number;pop?: number}={}){
  const cl=q===4&&sk('아이스맨');let skl: string|null=null,hlT=({three:'three',mid:'mid',drive:'layup',post:'post'} as Record<Act,string>)[act];
  if(act==='post'&&rand()<.25*v('턴어라운드 점퍼')){act='mid';hlT='fade';skl='턴어라운드 점퍼'}
  const cs=(act==='three'||act==='mid')&&!ctx.buzz&&rand()<.4*v('캐치앤슛')*2;
  const corner=act==='three'&&rand()<.35*v('코너 스페셜리스트')*2;
  if(act==='three'){if(ctx.buzz){skl='버저비터';hlT='buzzer'}else if(sk('딥 3점')&&rand()<.4){skl='딥 3점';hlT='deep'}else if(corner)skl='코너 스페셜리스트';else if(cs)skl='캐치앤슛';else if(sk('스텝백 3점')&&rand()<.4){skl='스텝백 3점';hlT='stepback'}else if(stop&&sk('풀업 3점'))skl='풀업 3점';else if(heat>0)skl='히트 체크'}
  if(act==='mid'&&!skl){if(sk('언가더블 페이더웨이')&&rand()<.6){skl='언가더블 페이더웨이';hlT='ungu'}else if(sk('페이더웨이')&&rand()<.6){skl='페이더웨이';hlT='fade'}else if(ctx.flo){skl='플로터';hlT='floater'}else if(sk('뱅크슛')&&rand()<.4)skl='뱅크슛'}
  if(act==='post'){if(sk('드림쉐이크')&&rand()<.5){skl='드림쉐이크';hlT='dream'}else if(sk('스카이훅')&&rand()<.5){skl='스카이훅';hlT='sky'}else if(sk('포스트 마스터')&&rand()<.5)skl='포스트 마스터';else if(sk('훅샷')&&rand()<.5)skl='훅샷';else if(sk('업앤언더')&&rand()<.4)skl='업앤언더'}
  let dunk=false;
  if(act==='drive'){if(ctx.oop){dunk=true;skl='앨리웁';hlT='alleyoop'}else{
   dunk=rand()<(sk('하이플라이어')?.8:s.ATH>=55?.4:.1)+(tr('괴물 피지컬')||tr('거인')?.25:0);
   if(sk('앵클브레이커')&&rand()<.35){skl='앵클브레이커'}else if(sk('유로스텝')&&rand()<.3)skl='유로스텝';else if(sk('스핀무브')&&rand()<.3)skl='스핀무브';else if(sk('플로터')&&!dunk&&rand()<.3){skl='플로터';hlT='floater'}else if(dunk&&sk('하이플라이어'))skl='하이플라이어';else if(ctx.roll)skl='픽앤롤';
   if(dunk&&hlT==='layup')hlT='dunk'}}
  if(!skl&&cl&&rand()<.5)skl='아이스맨';
  const p=shot(act,{q,cm,cs,corner,buzz:ctx.buzz,cl,flo:ctx.flo,oop:ctx.oop,roll:ctx.roll,pop:ctx.pop});
  const val=act==='three'?3:2;let fr=({three:.03+.07*v('4점 플레이'),mid:.06,drive:.18+.05*v('유로스텝'),post:.16+.06*v('업앤언더')+.05*v('드림쉐이크')} as Record<Act,number>)[act]+(heavy&&(act==='drive'||act==='post')?.06:0);
  const fouled=rand()<fr;let ok=rand()<p+(fouled?(act==='three'?.15*v('4점 플레이'):act==='drive'?.1*v('유로스텝'):0):0);
  let clutch=false;if(!ok&&!fouled&&act==='drive'&&rand()<(sk('트리플클러치')?.25*v('트리플클러치'):.12*v('더블클러치'))){ok=true;clutch=true;skl=sk('트리플클러치')?'트리플클러치':'더블클러치';hlT='clutch'}
  st.fga++;if(val===3)st.tpa++;
  const NAME=({three:'3점',mid:'미들슛',drive:dunk?'덩크':'레이업',post:'포스트업 슛'} as Record<Act,string>)[act];
  const hl: Highlight={t:hlT,make:ok?1:0,skill:skl,ankle:skl==='앵클브레이커'};
  if(act==='three'){if(ok){threes++;heat=Math.min(.18,heat+.06*v('히트 체크'))}else heat=0}
  fake=0;if(act==='mid'&&ok&&sk('페이크 마스터'))fake=1;
  if(ok){st.fgm++;if(val===3)st.tpm++;st.pts+=val;us+=val;if(val===2)two+=2;
   const LINES: string[]=clutch?[`${nm}, 공중에서 손을 바꿨다. 들어간다.`]:ctx.buzz?[`종료 버저와 동시에 ${nm}의 3점. 그물만 흔들렸다.`]:({three:[`${nm}, 3점. 들어갔다.`,`${nm}의 3점, 림도 안 건드렸다.`,`${nm}, 던지고 바로 돌아선다. 3점.`],mid:[`${nm}의 미들슛. 깨끗하다.`,`${nm}, 수비 앞에서 그냥 올라가서 넣는다.`],drive:dunk?[`${nm}, 끝까지 가서 내리꽂았다.`,`${nm}의 덩크. 림이 아직 흔들린다.`]:[`${nm}, 끝까지 파고들어 레이업.`,`${nm}, 수비 사이로 비집고 들어가서 올려놨다.`],post:[`${nm}, 등으로 밀고 들어가 포스트업 슛.`,`${nm}의 포스트업 슛. 상대가 한 발 밀렸다.`]} as Record<Act,string[]>)[act];
   if(fouled){const m=fts(1);add(`${pick(LINES)} 파울까지. 앤드원, 자유투는 ${m?'들어갔다':'빗나갔다'}.`,1,hl)}else add(pick(LINES),1,hl)}
  else if(fouled){const m=fts(val);add(`${nm}, ${NAME} 하다 걸렸다. 자유투 ${val}개 중 ${m}개.`,1)}
  else{add(pick([`${nm}의 ${NAME}, 림을 돌아 나온다.`,`${nm}의 ${NAME}. 짧았다.`,`${nm}, ${NAME}. 안 들어간다.`]),1,hl);
   const sz: Zone=act==='three'?'out':act==='mid'?'mid':'paint';
   if(rand()<((s.REB/260)*(big?1.3:.6)+.08*v('파워 리바운드'))*rebM*ZR[sz]){st.reb++;add(`${nm}, 공격 리바운드.`,1,{t:'reb',make:1,skill:sk('파워 리바운드')?'파워 리바운드':null})}
   else if(sz==='out'&&big&&rand()<.3)add(`${nm}이(가) 밖에 나가 있어서 골밑이 비었다. 리바운드는 상대 공.`,1)}
  return ok}
 for(let q=1;q<=4;q++){const cm=condAt(q)*sf;for(let i=0;i<7;i++){
  const z=pickZ(),buzz=(q===2||q===4)&&i===6&&!out&&sk('버저비터');
  if(buzz){myShot('three',q,cm,{buzz:1})}
  else if(!out&&rand()<own){
   const AW: Partial<Record<Act|'pass',number>>=z==='out'?{three:w3,drive:wD,pass:wA}:z==='mid'?{mid:wM,drive:wD*.5,pass:wA*.7}:{post:wP,drive:wD*.4,pass:wA*.4};
   let r=rand()*Object.values(AW).reduce((a: number,b)=>a+(b||0),0),act: Act|'pass'='pass';for(const k of Object.keys(AW) as (Act|'pass')[]){r-=AW[k]||0;if(r<=0){act=k;break}}
   if(rand()<(.1-s.DRB/1300)*(1-.4*v('코트 비전'))*(tr('코트의 두뇌')?.7:1)*(tr('외골수')?1.1:1)*(1+(1-sf)*2)){st.tov++;fake=0;add(pick([`${nm}의 패스가 끊겼다.`,`${nm}, 공을 흘렸다. 상대 공.`,`${nm}, 발이 꼬였다. 턴오버.`]),1)}
   else if(act==='pass'){
    const kill=z==='out'&&rand()<.4*v('킬패스'),oop=rand()<.25*v('앨리웁 패스');
    let p=(.42+((s.PAS+s.IQ)/2-40)/150+.08*v('플로어 제너럴')+.03*v('코트 비전')+.05*v('비하인드 백 패스')+(z==='paint'?.1*v('킥아웃 마스터'):0)+(isBig(pos)?0:.04*v('픽앤롤'))+(oop?.2*v('앨리웁 패스'):0)+(fake?.12*v('페이크 마스터'):0)+(tr('팀 퍼스트')?.04:0)
     +(two>=10?.12*v('더블팀 유발'):0)+(tr('야전사령관')||tr('포인트 포워드')?.05:0)+(tr('타워 가드')?.04:0)+(tr('스몰빅')?.03:0)+L('PAS')+(kill?.15:0))*cm;p=clamp(p,.15,.9);fake=0;
    let ok=rand()<p,needle=false;if(!ok&&rand()<.4*v('니들 패스')){ok=true;needle=true}
    const how=kill?'수비 사이로 찔러 넣는 킬패스':z==='paint'?'골밑에서 밖으로 빼주는 패스':z==='mid'?'컷인하는 동료한테 패스':'반대편으로 넘기는 패스';
    if(ok){const val=kill||oop?2:z==='paint'||rand()<.35?3:2;us+=val;st.ast++;maes=1;
     const skl=needle?'니들 패스':oop?'앨리웁 패스':kill?'킬패스':sk('비하인드 백 패스')&&rand()<.4?'비하인드 백 패스':sk('플로어 제너럴')&&rand()<.4?'플로어 제너럴':z==='paint'&&sk('킥아웃 마스터')?'킥아웃 마스터':null;
     const t=needle?'needle':oop?'lob':skl==='비하인드 백 패스'?'behind':'assist';
     add(needle?`${nm}, 수비 셋 사이로 바늘 꿰듯 패스. 동료 ${val}점.`:oop?`${nm}이(가) 림 위로 띄운다. 동료가 잡아서 꽂았다.`:`${nm}의 ${how}. 동료 ${val}점.`,1,{t,make:1,skill:skl})}
    else add(`${nm}의 패스, 동료가 놓쳤다.`)}
   else myShot(act,q,cm,{flo:act==='drive'&&z==='mid'})
  }else if(!out&&rand()<.12*v('앨리웁')){myShot('drive',q,cm,{oop:1})}
  else{
   let bonus=out?0:spacing(z)+mateB(),scr=false;if(!out&&rand()<scrP){scr=true;bonus+=scrQ+.03*v('철벽 스크린')}
   maes=0;
   if(scr&&rand()<.15*(isBig(pos)?v('픽앤롤'):0)){add(`${nm}, 스크린 걸고 골밑으로 굴러 들어간다.`,1);myShot(s.INS>=s.DRB?'post':'drive',q,cm,{roll:1})}
   else if(scr&&rand()<.15*v('픽앤팝')){add(`${nm}, 스크린 걸고 밖으로 빠졌다. 공이 온다.`,1);myShot(s.TPT>=75?'three':'mid',q,cm,{pop:1})}
   else if(rand()<.41+bonus){const val=rand()<.3?3:2;us+=val;
    if(scr){st.sa++;add(pick([`${nm}이(가) 벽을 세웠다. 동료가 그 틈으로 ${val}점.`,`${nm}의 스크린에 수비가 걸렸다. 동료 ${val}점.`]),1,{t:'screen',make:1,skill:sk('철벽 스크린')&&rand()<.5?'철벽 스크린':null})}
    else if(bonus>0&&rand()<.3)add(`${nm}이(가) 밖에 서 있으니 수비가 따라 나왔다. 동료 ${val}점.`,1)}
   else if(!out){
    const tipP=(z==='paint'?(sk('풋백덩크')?.18*v('풋백덩크'):.12*v('팁인')):z==='mid'?.05*Math.max(v('팁인'),v('풋백덩크')):0);
    if(rand()<tipP){const pb=z==='paint'&&sk('풋백덩크');const wsc=Math.min(99,G.b.w-20);
     const p=pb?Math.min(.85,.6+(s.INS*.5+s.ATH*.4+wsc*.1-80)/150):z==='paint'?.4+(s.INS*.6+s.ATH*.4-60)/150:.3+(s.MID*.6+s.ATH*.4-60)/160;
     const ok=rand()<clamp(p*cm,.1,.9);st.fga++;if(ok){st.fgm++;st.pts+=2;us+=2;two+=2}
     add(ok?(pb?`동료 슛이 튀어나왔다. ${nm}, 그대로 잡아서 꽂는다.`:`${nm}, 튀어나온 공을 손끝으로 밀어 넣었다.`):`${nm}의 팁, 림 위를 굴러 나갔다.`,1,{t:pb?'putback':'tip',make:ok?1:0,skill:pb?'풋백덩크':'팁인'})}
    else if(rand()<(s.REB/300)*(big?1.2:.6)*rebM*ZR[z]){st.reb++;add(`${nm}, 동료 슛이 빗나간 걸 ${ZN[z]}에서 잡아냈다.`,1)}}
  }
  stop=false;
  if(!out&&tr('차징 유도 장인')&&rand()<.05){st.chg++;stop=true;add(`${nm}, 버티고 서 있다가 차징을 얻어냈다.`,1);continue}
  if(!out&&rand()<.045+(s.DEF<50?.02:0)-s.IQ/2500+(heavy?.01:0)+(1-sf)*.03){st.pf++;let m=0;for(let j=0;j<2;j++)if(rand()<.74){m++;op++}
   add(`${nm}의 파울, ${st.pf}개째. 상대 자유투 ${m}개.`,1);if(st.pf>=5){out=true;add(`${nm}, 다섯 번째 파울. 벤치로 걸어 나간다.`,1)}continue}
  if(out){if(rand()<.5+(str-50)/120)op+=rand()<.3?3:2;continue}
  /* 상대 공격: 3점 30% / 미들 25% / 골밑 45% */
  const r0=rand(),ot: Zone=r0<.3?'out':r0<.55?'mid':'paint',mine=ot===mu[1]||(mu[1]==='paint'&&ot==='mid'&&rand()<.5);
  const mis=(big&&ot==='out'&&mine&&!swt?.03:0)+(gd&&ot==='paint'&&mine&&s.DEF<60?.02:0),inv=mine?1.3:.5;
  const stlM=Math.min(CAP_STL,(1+.6*v('픽포켓'))*(1+(ot==='out'?.5:.3)*v('인터셉트'))*(tr('미니 가드')?1.4:1)*(tr('언더독')?1.2:1)*(tr('번개 가드')?1.2:1)*(tr('깃털')?1.15:1))*(tr('불도저 가드')?.7:1);
  if(rand()<(s.DEF/1500+s.ATH/2600)*(ot==='out'?1.3:.8)*inv/1.1*stlM){st.stl++;stop=true;const fb=tr('번개 가드')||rand()<.6;if(fb){us+=2;st.pts+=2}
   add(fb?`${nm}, 패스 길목에서 낚아채서 그대로 달린다. 레이업.`:`${nm}의 스틸.`,1,{t:'steal',make:fb,skill:sk('인터셉트')&&ot==='out'?'인터셉트':sk('픽포켓')?'픽포켓':null});continue}
  if(ot==='paint'&&rand()<(s.DEF/1600+s.ATH/2200)*(big?1.6:.6)*1.3*inv*(1+.6*v('림 프로텍터'))*(tr('거인')?1.5:1)*(tr('괴물 피지컬')?1.3:1)){st.blk++;stop=true;add(pick([`${nm}, 올라오는 공을 쳐냈다.`,`${nm}의 블록. 공이 관중석까지 갔다.`]),1,{t:'block',make:1,skill:sk('림 프로텍터')?'림 프로텍터':null});continue}
  const lastR=(ot!=='paint'?.06*v('최후의 저항'):0);
  if(rand()<.46+(str-50)/120-s.DEF/900*(mine?1.2:.8)-.03*v('락다운')-(tr('수비 앵커')?.03:0)+(tr('미니 가드')?.02:0)-L('DEF')+(1-sf)*.05+mis-lastR){op+=ot==='out'?3:2;
   if(mis&&rand()<.25)add(big?`${nm}이(가) 밖으로 끌려 나간 사이 골밑이 털렸다.`:`${nm}, 골밑에서 덩치에 밀렸다.`,1)}
  else{stop=true;if(rand()<((s.REB/230)*(big?1.4:.7)+.06*v('파워 리바운드'))*rebM*(ot==='paint'?1.25:.55)){st.reb++;
   if(rand()<.12*v('아울렛 패스')){us+=2;st.ast++;add(`${nm}, 리바운드 잡자마자 반대편 끝으로 던졌다. 속공 2점.`,1,{t:'assist',make:1,skill:'아울렛 패스'})}
   else if(sk('파워 리바운드')&&rand()<.3)add(`${nm}, 몸으로 밀어내고 리바운드.`,1,{t:'reb',make:1,skill:'파워 리바운드'})}}
 }add(`${q}쿼터 끝. ${us} 대 ${op}.`,0,null)}
 if(us===op)us+=2;
 const hls=ev.filter(e=>e.hl) as (MatchEvent&{hl:Highlight})[];const keep=new Set<MatchEvent>(hls.filter(e=>e.hl.skill).slice(0,6));
 for(const e of hls.sort(()=>rand()-.5)){if(keep.size>=8)break;if(e.hl.make||rand()<.3)keep.add(e)}
 ev.forEach(e=>{if(e.hl&&!keep.has(e))e.hl=null});
 const eff=st.pts+st.reb*1.2+st.ast*1.5+(st.stl+st.blk)*2+st.chg*1.5+st.sa-st.tov*1.5-(st.fta-st.ftm)*.5-(out?5:0);
 return {ev,st,us,op,win:us>op,eff,mvp:us>op&&eff>=EXP[G.pos]&&!out,out,sf,mu:mu[0]};
}

/** 경기 한 판: 시뮬레이션 → 화면 연출 → 경기 후 한마디 */
export async function playGame(t: Tourney): Promise<MatchResult> {
  if (t.big || t.fin) {
    addSta(TOUR.preSta);
    hud();
    await say(pick(T.preBig), '');
  }
  if (staF() < 1) await say(pick(T.tired), '', [`체력 ${Math.round(G.sta)} · 경기력 -${Math.round((1 - staF()) * 100)}%`]);
  const g = simGame(t.str);
  G.games.push({ n: t.n, ...g });
  setScene({ bg: 'court' });
  if (!REPLAY) await getIO().match(g, t);
  setScene({ bg: 'arena' });
  const sp = G.deck.length ? rnd(G.deck) : null;
  await say(sp ? vo(sp, g.win ? 'win' : 'lose') : g.win ? T.buzzWin : T.buzzLose, sp ? MG[sp].n : '', [
    `${g.us} : ${g.op} ${g.win ? '승' : '패'}`, ...(g.mvp ? ['MVP'] : []), `${g.st.pts}점 ${g.st.reb}리바 ${g.st.ast}어시 ${g.st.stl}스틸 ${g.st.blk}블록`, `자유투 ${g.st.ftm}/${g.st.fta} · 파울 ${g.st.pf}${g.out ? ' 퇴장' : ''}`,
  ]);
  if (!t.big && !t.fin) addSta(TOUR.afterSta);
  hud();
  return g;
}

const fin = async (t: string, who = '') => {
  hud();
  await say(t, who);
};
export async function tourney(i: number) {
  const t = TN[i] as Tourney, l = lead();
  G.inTour = 1;
  G.tour = i;
  hud();
  setScene({ bg: 'arena', npcs: l ? [l] : [] });
  if (t.opt) {
    const c = await choose(T.tourInvite(t.n), T.tourOpts, '');
    if (c === 1) {
      G.skipped = (G.skipped || 0) + 1;
      await runEv('team');
      if (G.skipped >= TOUR.skipPhobia) await gainT('실전 공포증', '선택 대회 2번 모두 불참');
      G.inTour = 0;
      hud();
      return;
    }
  } else await say(t.fin ? pick(T.tourFin) : pick(T.tourBig), '');
  const g = await playGame(t);
  {
    const d = addStat('IQ', TOUR.bq, 1);
    if (d) chip(`BQ +${d} (대회 경험)`);
  }
  if (t.opt) {
    if (g.win) { addAll(TOUR.optWin.all); addHype(TOUR.optWin.hype); await fin(pick(T.optWin)); }
    else { addSta(TOUR.optLose.sta); addCond(TOUR.optLose.cond); await fin(pick(T.optLose)); }
  } else if (t.big) {
    if (g.win) { addAll(TOUR.bigWin.all); addHype(TOUR.bigWin.hype); await fin(T.bigWin); }
    else { addAll(TOUR.bigLose.all); addSta(TOUR.bigLose.sta); await fin(T.bigLose); }
  } else {
    if (g.mvp || g.eff >= TOUR.finMvp.eff) { addAll(TOUR.finMvp.all); await fin(T.finMvp); }
    else if (g.win) { addAll(TOUR.finWin); await fin(T.finWin); }
    else { addAll(TOUR.finLose); await fin(T.finLose); }
  }
  if (G.rival) {
    const rp = Math.max(4, Math.round(gauss(EXP[G.pos] * 0.55, 5)));
    if (g.st.pts > rp) { addStat(mainK(), TOUR.rivalWin); await fin(T.rivalWin(rp)); }
    else { addCond(-1); await fin(T.rivalLose(rp)); }
  }
  if (!g.win && !G.used.includes('rivalskill') && rand() < TOUR.rivalSkillP) await runEv('rivalskill');
  G.inTour = 0;
  hud();
}
