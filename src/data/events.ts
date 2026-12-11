/* 이벤트 70개: 제목·설명·선택지·도감용 결과, 그리고 이벤트 대본.
   대본은 엔진이 넘겨주는 도구(A)만 쓴다. 이 파일은 엔진 코드를 직접 부르지 않는다. */
import type { BgKey, MgKey, Pose, StatKey, TrainKey } from './types';
import { MANAGER_KEYS, STATS, TRAININGS } from './types';
import { MG } from './managers';
import { HAIRC, HAIRS, SN } from './balance';
import { SK, mgSkills, type Legend } from './skills';
import { LEGREACT, LEGS } from './dialogue';
import type { Cutin, DexRec, Game } from '../engine/types';

export type EvKind = 'n' | 'w' | 'sp' | 'cond' | 'team';
/** 선택지: [버튼 문구, 도감에 남는 결과, 태그(p 도발 / c 배려)] */
export type EvOpt = [label: string, result: string, tag?: 'p' | 'c'];
export interface EvDef { id: string; n: string; kind: EvKind; d: string; o: EvOpt[]; f: (e: EvDef) => Promise<unknown>; ok?: () => boolean }
/** 특별 이벤트 추첨 비중 (시작할 때 50% 확률로 하나) */
export const SPT: [string, number][] = [['legend', 10], ['oldman', 3], ['offer', 3], ['master', 3], ['postclass', 3], ['arcade', 3], ['tape', 3], ['spurt', 4], ['lesson', 4], ['spine', 4], ['hell', 3], ['rival', 3], ['workout', 2], ['clock', 2]];

type Num = number | boolean;
export interface EventApi {
  G: Game;
  rand(): number; rnd<T>(a: readonly T[]): T; pick<T>(a: readonly T[]): T;
  say(t: string, who?: string, extra?: string[]): Promise<void>;
  fin(t: string, who?: string, _x?: unknown): Promise<void>;
  choose(t: string, opts: string[], who?: string): Promise<number>;
  opt(e: EvDef, t: string, who?: string, labels?: string[]): Promise<number>;
  sc(bg: BgKey, pose?: Pose, npcs?: MgKey[]): void;
  chip(t: string, dn?: Num): void; hud(): void; record(r: DexRec): void; cutin(c: Cutin): Promise<void>;
  addStat(k: StatKey, v: number, q?: Num, raw?: Num): number; addSta(v: number, q?: Num): void; addCond(v: number, q?: Num): void; addHype(v: number, q?: Num): void;
  addBond(k: MgKey, v: number, q?: Num): void; addW(v: number, q?: Num): void; allBond(v: number): void; growBody(): void;
  mainK(): StatKey; top2(): StatKey[]; hiK(): StatKey; loK(): StatKey; lead(): MgKey | null; mainStatOf(k: TrainKey): StatKey; trName(k: TrainKey): string;
  traitDiff(dh: number, dw: number): string;
  eventCandidates(f?: (n: string) => boolean): string[]; posWeighted(list: string[]): string | null; pickLegend(): Legend;
  skillEv(name: string | null, src?: string, kind?: string): Promise<boolean>;
  sk(n: string): boolean; learn(name: string | null, src: string, opt?: { kind?: string }): Promise<boolean>;
}

export function buildEvents(A: EventApi): EvDef[] {
  const { rand, rnd, say, fin, choose, opt, sc, chip, hud, record, cutin, addStat, addSta, addCond, addHype, addBond, addW, allBond, growBody, mainK, top2, hiK, loK, lead, mainStatOf, trName, traitDiff, eventCandidates, posWeighted, pickLegend, skillEv, sk, learn } = A;
  const G = A.G;
  const EV: EvDef[] = [];
  const E = (id: string, n: string, kind: EvKind, d: string, o: EvOpt[], f: EvDef['f'], ok?: () => boolean) => EV.push({ id, n, kind, d, o, f, ok });
/* ===== 기존 일반 조우 11 ===== */
E('grow','성장통','n','밤새 무릎이 욱신거린다.',[],async e=>{sc('dorm');const d=Math.min(G.b.grow-(G.b.h-G.b.h0),rnd([1,1,2]));
 await say('밤새 무릎이 욱신거렸다. 아침에 문틀에 머리를 박았다.','');G.b.h+=d;G.b.w+=d;growBody();addSta(-8);addStat('REB',2);await fin('팀 닥터가 줄자를 대 보더니 웃었다.','팀 닥터',chip(`키 +${d}cm`))},()=>G.b.h-G.b.h0<G.b.grow);
E('ankle','시큰한 발목','n','착지하다 발목이 시큰하다.',[['얼음 가져와','체력 +10'],['그냥 뛴다','50% 드리블·운동능력 상승 / 50% 컨디션 크게 하락']],async e=>{sc('gym');
 const c=await opt(e,'착지하다 발목이 시큰했다. 걸을 만은 하다.');
 if(!c){addSta(10);await fin('얼음 주머니를 올려놓고 만화책을 봤다.')}else if(rand()<.5){addStat('DRB',4);addStat('ATH',2);await fin('뛰다 보니 아픈 걸 까먹었다.')}else{addCond(-2);addStat('ATH',-3);await fin('저녁에 양말을 벗었더니 발목이 두 배가 돼 있었다.')}});
E('troll','악플','n','SNS에 악플이 달렸다.',[['폰 끈다','BQ +3'],['캡처해서 벽에 붙인다','60% 컨디션 상승, 운동능력 +3 / 40% 컨디션 하락'],['답글 단다','주목도 +8, 컨디션 하락']],async e=>{sc('dorm');
 const c=await opt(e,'좋아요 412개. "얘는 키 빼면 뭐 있음?"');
 if(c===0){addStat('IQ',3);await fin('폰을 서랍에 넣었다. 대신 경기 영상을 틀었다.')}
 else if(c===1){if(rand()<.6){addCond(1);addStat('ATH',3);await fin('벽에 붙인 캡처 앞에서 줄넘기를 했다. 천 개.')}else{addCond(-1);await fin('자려고 누웠는데 그 문장이 천장에 떠 있다.')}}
 else{addHype(8);addCond(-1);await fin('답글이 기사로 나갔다. 엄마한테 전화가 왔다.')}});
E('home','집에서 온 전화','n','"밥은 잘 챙겨 먹니?"',[['길게 통화한다','컨디션 상승'],['"응, 잘 먹어." 끊는다','체력 +8']],async e=>{sc('dorm');
 const c=await opt(e,'"밥은? 아니, 진짜 먹었냐고."','엄마');if(!c){addCond(1);await fin('동네 강아지가 새끼를 낳았다는 얘기까지 들었다. 사십 분.')}else{addSta(8);await fin('"응, 잘 먹어." 끊고 바로 잤다.')}});
E('street','야외 코트 3대3','n','동네 형들이 3대3을 하자고 한다.',[['신발 끈 묶는다','드리블 +4, 3점 +2, 체력 -12'],['벤치에서 구경','BQ +3']],async e=>{sc('city','dribble');
 const c=await opt(e,'"야, 키 큰 애. 한 명 모자라."','동네 형');if(!c){addStat('DRB',4);addStat('TPT',2);addSta(-12);await fin('가랑이 사이로 공이 빠져나갔다. 내 가랑이였다. 두 번째엔 따라 했다.')}else{addStat('IQ',3);await fin('제일 배 나온 형이 제일 잘했다. 이유를 알 것 같다.')}});
E('film','대학 경기 영상','n','지난 대학 경기 영상이 손에 들어왔다.',[['밤새 돌려 본다','BQ +5, 패스 +2, 체력 -14'],['일찍 잔다','체력 +10']],async e=>{sc('film');
 const c=await opt(e,'USB에 "보지 마시오"라고 적혀 있다.');if(!c){addStat('IQ',5);addStat('PAS',2);addSta(-14);await fin('새벽 네 시. 17번은 왼쪽으로만 돈다.')}else{addSta(10);await fin('USB는 베개 밑에 넣고 잤다.')}});
E('diet','영양사 상담','n','영양사가 식단을 물어본다.',[['고기 두 배','체중 +2kg, 골밑 +3, 운동능력 -1'],['샐러드로','체중 -1.5kg, 운동능력 +3']],async e=>{sc('dorm');
 const c=await opt(e,'"요즘 뭐 먹어요? 컵라면 말고."','영양사',[`고기 두 배${traitDiff(0,2)?' ('+traitDiff(0,2)+')':''}`,`샐러드로${traitDiff(0,-1.5)?' ('+traitDiff(0,-1.5)+')':''}`]);
 if(!c){addW(2);addStat('INS',3);addStat('ATH',-1);await fin('도시락 뚜껑이 안 닫힌다.')}else{addW(-1.5);addStat('ATH',3);await fin('세 끼째 풀. 계단을 두 칸씩 오른다.')}});
E('slump','이상한 슛 감각','n','슛 감각이 이상하다.',[['오백 개 던진다','3점 +3, 미들 +2, 체력 -15'],['공 내려놓는다','3점 -2, 컨디션 상승']],async e=>{sc('gym','shoot');
 const c=await opt(e,'공이 손에서 나가는 순간 이미 안 들어갈 걸 안다.');if(!c){addStat('TPT',3);addStat('MID',2);addSta(-15);await fin('사백 몇 번째쯤에서 손끝이 돌아왔다. 몇 번째였는지는 까먹었다.')}else{addStat('TPT',-2);addCond(1);await fin('하루 종일 공을 안 만졌다. 손이 근질거린다.')}});
E('press','드래프트 인터뷰','n','기자가 인터뷰를 요청했다.',[['"불러만 주시면..."','BQ +2, 주목도 +3'],['"1순위 말고 또 있어요?"','주목도 +10, 50% 컨디션 상승 / 50% 하락']],async e=>{sc('arena');
 const c=await opt(e,'"이번 드래프트, 몇 순위 봐요?"','기자');if(!c){addStat('IQ',2);addHype(3);await fin('기자가 고개를 끄덕이며 받아 적었다. 짧게.')}
 else{addHype(10);if(rand()<.5){addCond(1);await fin('그 문장이 헤드라인이 됐다. 룸메가 캡처해서 보냈다.')}else{addCond(-1);await fin('기사 댓글이 천 개를 넘었다. 안 읽었다. 세 개만 읽었다.')}}});
E('mgtalk','야간 자율 훈련','n','매니저가 남아서 더 하자고 한다.',[['같이 남는다','인연 +10, 전문 능력치 +4, 체력 -8'],['오늘은 들어간다','체력 +8']],async e=>{const n=rnd(G.deck);sc('gym','idle',[n]);
 const c=await opt(e,{ot:'불 끄기 전에. 열 개만.',hs:'나 집 가기 싫은데, 너도 좀 더 할래?',br:'야, 공 아직 다 안 주웠다. 한 판만 더.',je:'한 판만 더? 지는 사람이 불 끈다.',da:'야 한 판만. 진짜 한 판.',so:'오늘 패스 세 개 틀렸어요. 지금 고쳐요.',mo:'손목 감 잡혔을 때 백 개 더.',ca:'아까 그거 다시. 나 아직 안 끝났어.',ha:'스트레칭 하고 가요. 오 분만. 진짜 오 분.',le:'열 개만 더 하면 표본이 백 개가 돼요.'}[n],MG[n].n);
 if(!c){addBond(n,10);addSta(-8);addStat(mainStatOf(MG[n].sp),4);await fin('경비 아저씨가 불을 끄고 나서야 나왔다.')}else{addSta(8);await fin('"내일 봐요." 문 닫고 나오는데 공 소리가 계속 났다.')}},()=>G.deck.length>0);
E('bulk','회식 시즌','n','비시즌 회식이 연달아 잡혔다.',[['다 먹는다','체중 +4kg, 골밑 +3, 리바운드 +1, 운동능력 -2'],['물만 마신다','체중 -4kg, 운동능력 +3, 골밑 -1, 체력 -6']],async e=>{sc('dorm');
 const c=await opt(e,'이번 주에만 회식 네 번. 체중계 위에 수건을 덮어 놨다.','',[`다 먹는다${traitDiff(0,4)?' ('+traitDiff(0,4)+')':''}`,`물만 마신다${traitDiff(0,-4)?' ('+traitDiff(0,-4)+')':''}`]);
 if(!c){addW(4);addStat('INS',3);addStat('REB',1);addStat('ATH',-2);await fin('셔츠 단추를 하나 풀고 잤다. 골밑에서 아무도 안 밀린다.')}else{addW(-4);addStat('ATH',3);addStat('INS',-1);addSta(-6);await fin('삼겹살 냄새를 맡으며 물을 마셨다. 다리가 가볍다.')}});
/* ===== 팀 회식 ===== */
E('team','팀 회식','team','선택 대회에 안 나가고 다 같이 고기를 먹었다.',[],async e=>{sc('city','idle',G.deck.slice(0,2));await say('대회 대신 고깃집. 집게는 막내가 잡는다. 내가 막내다.','');allBond(8);
 const n=G.deck.length?rnd(G.deck):null;await fin(n?{ot:'...익었다. 먹어.',hs:'대회? 무슨 대회? 여기가 결승이야.',br:'야, 그건 내 거다. ...먹어라.',je:'된장찌개 누가 시켰냐. 잘했다.',da:'야 이거 탔다. 니가 먹어.',so:'고기는 한 번만 뒤집는 거예요.',mo:'옛날엔 대회 끝나고 먹었는데. 요즘 애들은.',ca:'누가 많이 먹나 내기할래?',ha:'물도 마셔요. 사이다 말고요.',le:'일 인당 이백 그램이 적정이에요. 이미 넘었어요.'}[n]:'혼자 2인분을 시켰다. 사장님이 한 접시를 더 줬다.',n?MG[n].n:'')});
/* ===== 도발/배려 5 ===== */
E('trash','라이벌의 트래시 토크','n','연습경기 상대가 귀에 대고 뭐라고 한다.',[['"너 아까 그거 막은 거야?"','주목도 +5','p'],['웃으며 손 내민다','BQ +2','c']],async e=>{sc('gym');
 const c=await opt(e,'"야, 너 그 키로 농구해? 배구 하지."','상대 선수');if(!c){addHype(5);await fin('관중석에서 휘파람이 나왔다. 상대가 귀까지 빨개졌다.')}else{addStat('IQ',2);await fin('상대가 손을 한참 보다가 잡았다. 그다음부터 조용했다.')}});
E('mic','경기 후 인터뷰','n','방송 카메라가 들이밀어졌다.',[['"제가 에이스죠."','주목도 +8','p'],['"형들이 다 했죠."','매니저 전원 인연 +3','c']],async e=>{sc('arena');
 const c=await opt(e,'"오늘 경기, 본인 활약 몇 점 줄래요?"','리포터');if(!c){addHype(8);await fin('그 장면이 짤로 돌았다. 표정이 생각보다 웃기다.')}else{allBond(3);await fin('형들이 뒤에서 내 머리를 헝클었다.')}});
E('lastshot','연습경기 마지막 공','n','종료 5초, 공이 내 손에 있다.',[['내가 던진다','3점 +3','p'],['코너 동료에게','패스 +3','c']],async e=>{sc('gym','shoot');
 const c=await opt(e,'다들 나를 본다. 코너에 한 명이 비어 있다.');if(!c){addStat('TPT',3);await fin('들어갔는지는 중요하지 않았다. 들어가긴 했다.')}else{addStat('PAS',3);await fin('코너에서 공이 그물로 빨려 들어갔다. 걔가 나를 가리켰다.')}});
E('junior','후배의 부탁','n','후배가 자리를 바꿔 달라고 한다.',[['"실력으로 뺏어 봐."','운동능력 +3','p'],['같이 남아서 연습','BQ +3, 체력 -8','c']],async e=>{sc('gym');
 const c=await opt(e,'"형, 저 주전 시켜 주세요. 아니, 그 자리요."','후배');if(!c){addStat('ATH',3);await fin('다음 날 후배가 나보다 먼저 와 있었다. 그래서 더 일찍 왔다.')}else{addStat('IQ',3);addSta(-8);await fin('가르치다 보니 내가 뭘 모르는지 알겠다.')}});
E('viral','내 영상이 화제','n','어제 플레이가 조회수 50만을 넘었다.',[['자랑 글 올린다','주목도 +8, 컨디션 하락','p'],['동료들 태그한다','컨디션 상승','c']],async e=>{sc('dorm');
 const c=await opt(e,'단톡방 알림이 멈추질 않는다.');if(!c){addHype(8);addCond(-1);await fin('댓글 첫 줄: "운 좋았네." 그걸로 밤을 새웠다.')}else{addCond(1);await fin('동료가 그 영상을 프로필 사진으로 바꿨다.')}});
/* ===== 일반 조우 22 ===== */
E('key','새벽 체육관의 열쇠','n','체육관 열쇠가 문에 꽂혀 있다.',[['몰래 들어간다','60% 주 능력치 +5 / 40% 컨디션 하락'],['못 본 척 잔다','체력 +10']],async e=>{sc('gym');
 const c=await opt(e,'새벽 세 시. 체육관 문에 열쇠가 꽂혀 있다.');if(!c){if(rand()<.6){addStat(mainK(),5);await fin('불 안 켜고 했다. 공 소리가 생각보다 컸다.')}else{addCond(-1);await fin('경비 아저씨 손전등에 걸렸다. 반성문 두 장.')}}else{addSta(10);await fin('열쇠는 다음 날 아침에도 꽂혀 있었다.')}});
E('shake','정체불명의 셰이크','n','냉장고에 이름 없는 셰이크가 있다.',[['마신다','50% 체력 +30 / 50% 체력 -20'],['버린다','BQ +2']],async e=>{sc('dorm');
 const c=await opt(e,'초록색이다. 아마 시금치. 아마도.');if(!c){if(rand()<.5){addSta(30);await fin('맛은 최악인데 다리가 가볍다. 누가 만든 거지.')}else{addSta(-20);await fin('화장실에서 한 시간. 시금치가 아니었다.')}}else{addStat('IQ',2);await fin('나중에 들었다. 한스 거였다고.')}});
E('shoes','새 농구화 협찬','n','신발 회사에서 두 켤레를 보냈다.',[['점프화','운동능력 +4'],['경량화','드리블 +4']],async e=>{sc('dorm');
 const c=await opt(e,'박스 두 개. 하나는 무겁고 하나는 깃털 같다.');if(!c){addStat('ATH',4);await fin('첫날 림에 손목까지 올라갔다. 신발 탓은 아닐 거다.')}else{addStat('DRB',4);await fin('발이 바닥에 안 붙는다. 크로스오버가 반 박자 빨라졌다.')}});
E('rain','폭우로 휴관','n','폭우로 체육관이 문을 닫았다.',[['빗속을 달린다','운동능력 +4, 체력 -12, 20% 컨디션 하락'],['영상 분석','BQ +3']],async e=>{sc('city');
 const c=await opt(e,'"오늘 휴관." 종이가 빗물에 반쯤 떨어져 있다.');if(!c){addStat('ATH',4);addSta(-12);if(rand()<.2){addCond(-1);await fin('다음 날 코가 막혔다.')}else await fin('운동화에서 물이 두 컵 나왔다.')}else{addStat('IQ',3);await fin('비 소리 들으면서 상대 팀 영상을 세 번 봤다.')}});
E('kid','길 잃은 꼬마 팬','n','유니폼 입은 꼬마가 울고 있다.',[['손잡고 데려다준다','컨디션 상승, 체력 -5','c'],['안내소에 맡긴다','변화 없음']],async e=>{sc('city');
 const c=await opt(e,'"엄마가... 엄마가 없어요." 등에 내 등번호가 있다.');if(!c){addCond(1);addSta(-5);await fin('엄마를 찾자마자 꼬마가 사인을 해 달랬다. 등에다.')}else await fin('안내 방송이 나왔다. 꼬마가 나를 한 번 돌아봤다.')});
E('wallet','주운 지갑','n','벤치 밑에 지갑이 떨어져 있다.',[['주인 찾아 돌려준다','30% 주목도 +15','c'],['카운터에 맡긴다','BQ +1']],async e=>{sc('city');
 const c=await opt(e,'두툼하다. 신분증 사진이 낯익다.');if(!c){if(rand()<.3){addHype(15);await fin('주인이 스포츠 기자였다. 다음 날 칼럼이 하나 나왔다.')}else await fin('주인 아저씨가 음료수를 사 줬다. 포도맛.')}else{addStat('IQ',1);await fin('카운터 직원이 내 얼굴을 알아봤다. 사인 대신 영수증을 줬다.')}});
E('posexp','감독의 포지션 실험','n','감독이 다른 포지션을 시켜 보겠다고 한다.',[['해 본다','가장 낮은 능력치 +6'],['"제 자리 할게요."','가장 높은 능력치 +2','p']],async e=>{sc('gym');
 const c=await opt(e,'"오늘은 반대편 해 봐. 싫으면 말고."','감독');if(!c){addStat(loK(),6,0,1);await fin('하루 종일 헤맸다. 근데 그 자리가 뭘 원하는지는 알겠다.')}else{addStat(hiK(),2);await fin('감독이 어깨를 으쓱하고 돌아섰다.')}});
E('100','3점 100개 챌린지','n','100개 중 몇 개 넣나 내기가 붙었다.',[['도전','3점 수치만큼 성공 확률. 성공 3점 +5 / 실패 체력 -15'],['사양','변화 없음']],async e=>{sc('gym','shoot');
 const c=await opt(e,'"육십 개 넘으면 밥 산다."','동기들');if(!c){if(rand()*100<G.s.TPT){addStat('TPT',5);await fin('예순두 개. 동기들 지갑이 열렸다.')}else{addSta(-15);await fin('마흔 개 언저리. 팔이 안 올라간다.')}}else await fin('구경만 했다. 대니가 서른 개 넣고 울었다.')});
E('bench','벤치프레스 대결','n','웨이트장에서 누가 시비를 건다.',[['받아친다','운동능력만큼 승률. 승리 골밑 +5 / 패배 컨디션 하락','p'],['자리 비켜 준다','체력 +5']],async e=>{sc('weight');
 const c=await opt(e,'"그거 들어? 빈 봉 아니야?"','근육맨');if(!c){if(rand()*100<G.s.ATH){addStat('INS',5);await fin('마지막 한 개에 얼굴이 터질 뻔했다. 근육맨이 박수를 쳤다.')}else{addCond(-1);await fin('봉이 가슴에서 안 올라갔다. 근육맨이 내려 줬다.')}}else{addSta(5);await fin('물 마시러 갔다. 돌아오니 근육맨이 혼자 끙끙대고 있었다.')}});
E('quarrel','매니저들의 말다툼','n','매니저 둘이 내 훈련 계획으로 싸운다.',[['한쪽 편을 든다','그쪽 인연 +12, 다른 쪽 -6'],['둘 다 말린다','둘 다 인연 +3','c']],async e=>{const [a,b]=[...G.deck].sort(()=>rand()-.5);sc('gym','idle',[a,b]);
 await say(`"${MG[a].n} 말 듣지 마. 그건 옛날 방식이야." 반대편에서 "${MG[b].n}은 뭘 알고 하는 소리야?"`,'');
 const c=await opt(e,'둘이 동시에 나를 본다.','',[`${MG[a].n} 쪽`,`${MG[b].n} 쪽`,'"둘 다 맞는 말이에요."']);
 if(c<2){const w=c?b:a,l=c?a:b;record({t:'evOpt',n:e.id,i:0});addBond(w,12);addBond(l,-6);await fin(`${MG[l].n}이(가) 말없이 클립보드를 챙겨 나갔다.`)}else{record({t:'evOpt',n:e.id,i:1});G.care++;addBond(a,3);addBond(b,3);await fin('둘 다 한숨을 쉬었다. 그리고 같이 커피를 사러 갔다.')}},()=>G.deck.length>=2);
E('snore','룸메이트의 코골이','n','룸메이트 코골이에 잠이 안 온다.',[['깨워서 슛 연습 간다','3점 +3, 체력 -8'],['귀마개','체력 +8']],async e=>{sc('dorm');
 const c=await opt(e,'새벽 두 시. 벽이 울린다.');if(!c){addStat('TPT',3);addSta(-8);await fin('룸메가 투덜대면서 리바운드를 잡아 줬다. 그러다 서서 졸았다.')}else{addSta(8);await fin('귀마개 너머로도 들린다. 그래도 잤다.')}});
E('quiz','작전판 퀴즈','n','감독이 작전판을 들이밀었다.',[['답한다','BQ만큼 정답 확률. 정답 BQ +4 / 오답 컨디션 하락'],['"모르겠어요."','BQ +1']],async e=>{sc('film');
 const c=await opt(e,'"여기서 5번은 어디로 가?"','감독');if(!c){if(rand()*100<G.s.IQ){addStat('IQ',4);await fin('감독이 마커 뚜껑을 닫았다. 그게 칭찬이다.')}else{addCond(-1);await fin('"...앉아." 다른 애가 대신 답했다.')}}else{addStat('IQ',1);await fin('감독이 처음부터 다시 그렸다. 이번엔 이해했다.')}});
E('stairs','계단 오르기 지옥','n','스무 층 계단 오르기가 시작됐다.',[['끝까지 오른다','운동능력 +5, 다음 훈련 실패 확률 +10%p'],['엘리베이터','체력 +5']],async e=>{sc('weight');
 const c=await opt(e,'"꼭대기까지. 꼴찌는 내일 또."','체력 코치');if(!c){addStat('ATH',5);G.stairs=true;chip('다음 훈련 실패 +10%p',1);await fin('옥상 문을 열자마자 누웠다. 하늘이 노랗다.')}else{addSta(5);await fin('엘리베이터 문이 열렸는데 코치가 서 있었다.')}});
E('gacha','수상한 뽑기 기계','n','편의점 앞에 뽑기 기계가 생겼다.',[['동전 넣는다','체력 +20 / 컨디션 상승 / 꽝'],['참는다','BQ +1']],async e=>{sc('city');
 const c=await opt(e,'"농구공 키링 확률 업." 오백 원.');if(!c){const r=rand();if(r<.34){addSta(20);await fin('에너지바가 나왔다. 유통기한은 안 봤다.')}else if(r<.67){addCond(1);await fin('농구공 키링. 가방에 달았다.')}else await fin('지우개가 나왔다.')}else{addStat('IQ',1);await fin('동전은 다시 주머니에. 나중에 대니가 만 원어치 했다는 걸 들었다.')}});
E('rim','부러진 골대','n','골대 하나가 부러져서 한쪽만 쓴다.',[['점퍼 연습','미들 +4'],['몸싸움 연습','골밑 +4']],async e=>{sc('gym');
 const c=await opt(e,'누가 매달렸는지는 다들 안다. 아무도 말 안 한다.');if(!c){addStat('MID',4);await fin('림 하나에 다섯 명. 자유투 라인에서만 던졌다.')}else{addStat('INS',4);await fin('골대 없는 쪽에서 밀기만 했다. 어깨가 단단해졌다.')}});
E('socks','행운의 양말','n','이 양말 신은 날은 다 들어갔다.',[['안 빨고 계속 신는다','다음 대회 슛 +3%, 매니저 전원 인연 -2'],['빤다','컨디션 상승']],async e=>{sc('dorm');
 const c=await opt(e,'삼 일째. 룸메가 창문을 열었다.');if(!c){G.socks=1;allBond(-2);chip('다음 대회 슛 +3%');await fin('매니저들이 한 걸음씩 떨어져서 말한다.')}else{addCond(1);await fin('세탁기 앞에서 잠깐 기도했다.')}});
E('ace','에이스의 부상','n','팀 에이스가 연습 중 쓰러졌다.',[['대신 뛴다','주 능력치 +5, 체력 -15'],['부축해서 나간다','매니저 전원 인연 +4','c']],async e=>{sc('gym');
 const c=await opt(e,'에이스가 발목을 붙잡고 있다. 감독이 나를 본다.');if(!c){addStat(mainK(),5);addSta(-15);await fin('그 자리에서 사십 분을 뛰었다. 에이스가 벤치에서 박수를 쳤다.')}else{allBond(4);await fin('에이스 팔을 어깨에 걸고 나갔다. 무겁다. 걔도 덩치다.')}});
E('ref','억울한 오심','n','분명 깨끗했는데 파울이 불렸다.',[['심판한테 따진다','주목도 +6, 컨디션 하락','p'],['손 들고 돌아선다','BQ +3']],async e=>{sc('gym');
 const c=await opt(e,'휘슬. 심판이 내 등번호를 부른다.');if(!c){addHype(6);addCond(-1);await fin('테크니컬 파울. 관중석이 들끓었다. 나도 들끓었다.')}else{addStat('IQ',3);await fin('다음 공격에서 똑같은 자리를 또 파고들었다. 이번엔 안 불렸다.')}});
E('hair','동네 미용실','n','머리가 눈을 찌른다.',[['"알아서 해 주세요."','헤어스타일 랜덤 변경, 주목도 +6'],['"다듬기만요."','컨디션 상승']],async e=>{sc('city');
 const c=await opt(e,'미용사가 가위를 두 번 철컥였다.','미용사');if(!c){G.P.hair=Math.floor(rand()*HAIRS.length);G.P.hairC=Math.floor(rand()*HAIRC.length);addHype(6);await fin('"알아서 해 주세요." 그 말을 한 걸 지금 후회하는 중이다.')}else{addCond(1);await fin('거울 속 내가 조금 멀쩡해 보인다.')}});
E('cat','비 맞은 길고양이','n','숙소 앞에 고양이가 떨고 있다.',[['수건으로 감싸 준다','체력 -5, 6턴 뒤 보은','c'],['지나친다','변화 없음']],async e=>{sc('city');
 const c=await opt(e,'비 오는 밤. 숙소 계단 밑에서 작은 게 떤다.');if(!c){addSta(-5);G.catTurn=G.turn+6;await fin('츄르를 사러 편의점까지 뛰었다. 고양이가 한 개 반을 먹었다.')}else await fin('세 계단 올라가다 돌아봤다. 고양이도 보고 있었다.')});
E('sponsor','스폰서 계약','n','음료 회사가 계약서를 내밀었다.',[['사인한다','주목도 -25, 이번 판 훈련 효과 +5%'],['거절한다','주목도 +3']],async e=>{sc('arena');
 const c=await opt(e,'"광고 찍고, 저희 음료만 드시면 돼요. 쉽죠?"','스폰서');if(!c){addHype(-25);G.sponsor=1;chip('훈련 효과 +5%');await fin('광고 속 나는 웃고 있다. 그 음료는 너무 달다.')}else{addHype(3);await fin('"아직 일러요." 기자들이 그 말을 받아 적었다.')}},()=>G.hype>=45&&!G.sponsor);
E('youtuber','유명 유튜버의 1대1','n','구독자 많은 유튜버가 1대1을 걸어 왔다.',[['붙는다','드리블만큼 승률. 승리 주목도 +12 / 패배 -8','p'],['같이 찍자고 한다','주목도 +4, 컨디션 상승','c']],async e=>{sc('city','dribble');
 const c=await opt(e,'"카메라 돌아갑니다. 지면 머리 미는 거예요."','유튜버');if(!c){if(rand()*100<G.s.DRB){addHype(12);await fin('썸네일에 넘어진 유튜버 얼굴이 크게 박혔다.')}else{addHype(-8);await fin('썸네일에 넘어진 내 얼굴이 크게 박혔다.')}}else{addHype(4);addCond(1);await fin('둘이서 덩크 콘테스트를 했다. 둘 다 실패했다. 조회수는 잘 나왔다.')}});
/* ===== 주말 조우 15 ===== */
E('onsen','온천 여행','w','주말에 온천에 다녀왔다.',[],async e=>{sc('city');addSta(40);await fin('탕에서 나오니 발가락이 쭈글쭈글하다. 그대로 버스에서 잤다.')});
E('sleep','수면 클리닉','w','수면 클리닉에서 잠자는 법을 배웠다.',[],async e=>{sc('dorm');G.rmin=(G.rmin||0)+5;chip('휴식 최저 회복 +5');await fin('"베개가 너무 높아요." 십구 년 만에 처음 들었다.','수면 의사')});
E('soup','보양식 맛집','w','줄 서서 먹는 삼계탕집에 갔다.',[],async e=>{sc('city');G.rmax=(G.rmax||0)+5;chip('휴식 최고 회복 +5');await fin('뚝배기 바닥까지 긁었다. 사장님이 국물을 더 부어 줬다.')});
E('pro','프로 경기 직관','w','프로 경기를 보러 갔다.',[],async e=>{sc('arena');addStat('IQ',4);await fin('공 없는 쪽만 봤다. 다들 쉬지 않고 움직인다.')});
E('3on3','동네 3대3','w','공원 3대3 대회가 열렸다.',[['참가한다','체력 -15, 이기면 주 능력치 2개 크게 상승 / 지면 조금 상승'],['구경한다','체력 +10']],async e=>{sc('city','dribble');
 const c=await opt(e,'상품은 쌀 이십 킬로.');if(!c){G.sta=Math.max(Math.min(G.sta,20),G.sta-15);chip('체력 -15',1);const [a,b]=top2();if(rand()<.5){addStat(a,6);addStat(b,6);await fin('쌀을 어깨에 지고 숙소까지 걸었다.')}else{addStat(a,2);addStat(b,2);await fin('결승에서 동네 아저씨들한테 졌다. 아저씨들이 쌀을 나눠 줬다.')}}else{addSta(10);await fin('그늘에서 아이스크림 먹으면서 봤다. 다 녹았다.')}});
E('camp','매니저와 캠핑','w','매니저 한 명과 캠핑을 갔다.',[],async e=>{const c=G.deck.length>1?await choose('누구랑 갈까?',G.deck.map(k=>MG[k].n),''):0,n=G.deck[c];sc('city','idle',[n]);addBond(n,12);
 await fin({ot:'...불은 이렇게 피우는 거다. 봐.',hs:'텐트 설명서 어디 갔어? 아 몰라, 그냥 눕자.',br:'모기 다 나한테 오네. 넌 저리 가 있어.',je:'별 봐라. 저게 북두칠성이다. 아닌가?',da:'야 라면 물 니가 맞춰. 난 못 해.',so:'일곱 시에 기상이에요. 캠핑이어도요.',mo:'옛날엔 이런 데서 맨날 잤어. 허리가 기억한다.',ca:'고기 누가 많이 굽나 내기.',ha:'침낭 지퍼 끝까지 올려요. 감기 걸리면 제 책임이에요.',le:'오늘 밤 기온 십일 도예요. 담요 두 장이요.'}[n],MG[n].n)},()=>G.deck.length>0);
E('fortune','수상한 점집','w','골목 끝 점집에 들어갔다.',[],async e=>{sc('city');await say('"공을 조심해." "저 농구 선순데요." "그러니까."','점쟁이');const g=rand()<.5;G.fadjNext=g?-10:10;
 chip(`다음 주 실패 확률 ${g?'-':'+'}10%p`,!g);await fin(g?'나오는 길에 네잎클로버를 밟았다. 밟아서 문제지만.':'나오는 길에 공에 맞았다.')});
E('allstar','올스타전 초대','w','유망주 올스타전에 초대받았다.',[],async e=>{sc('arena','shoot');G.sta=100;chip('체력 전부 회복');addStat(mainK(),6);await fin('벤치에서 보던 사람들이랑 같은 코트에 섰다. 하프타임에 사인을 세 장 받았다.')});
E('hometown','고향 집 방문','w','주말에 고향 집에 갔다.',[],async e=>{sc('dorm');G.cond=4;G.cHigh=1;chip('컨디션 절호조');addSta(20);addW(3);await fin('엄마가 반찬통을 일곱 개 싸 줬다. 가방 지퍼가 안 닫힌다.')});
E('ftgame','놀이공원 자유투','w','놀이공원 자유투 게임. 넣을수록 상품이 커진다.',[],async e=>{sc('city','shoot');const k=mainK(),gain=[2,4,8];let got=0;
 for(let i=0;i<3;i++){const p=.45+G.s.MID/250;if(i>0){const c=await choose(`${i}개 연속. 상품이 커졌다. 한 번 더?`,['한 번 더','여기서 받는다'],'');if(c){break}}
  if(rand()<p){got=gain[i];await say(['링에 맞고 들어갔다.','깨끗하다.','손이 떨렸는데 들어갔다.'][i],'')}else{got=0;await say('림이 이상하게 좁다. 빗나갔다.','');break}}
 if(got)addStat(k,got);await fin(got?'커다란 인형을 안고 숙소에 들어왔다. 룸메가 사진을 찍었다.':'솜사탕만 사 먹었다.')});
E('sea','바다 여행','w','바다로 놀러 갔다.',[['모래사장 달리기','운동능력 +4, 체력 -10'],['파라솔 밑에서 낮잠','체력 +25']],async e=>{sc('city');
 const c=await opt(e,'파도 소리. 모래가 뜨겁다.');if(!c){addStat('ATH',4);addSta(-10);await fin('모래에서 열 바퀴. 다리가 내 다리가 아니다.')}else{addSta(25);await fin('눈 떴더니 한쪽만 탔다.')}});
E('movie','심야 농구 영화','w','심야에 농구 영화를 봤다.',[],async e=>{sc('city');addStat('IQ',2);addCond(1);await fin('주인공이 마지막에 던질 때 나도 모르게 손목을 꺾었다.')});
E('fansign','길거리 팬 사인회','w','쇼핑몰에서 팬 사인회를 열었다.',[],async e=>{sc('city');
 if(G.hype<35){addStat(mainK(),3);await fin('한 시간 동안 아무도 안 왔다. 옆 매장 직원이랑 패스 연습을 했다.')}
 else if(G.hype<55){addHype(8);addCond(1);await fin('줄이 두 바퀴 돌았다. 볼펜이 두 자루 닳았다.')}
 else{const c=await opt(e,'줄이 끝이 안 보인다. 매니저가 시계를 가리킨다.','',['서른 명만','끝까지 다 해 준다']);if(!c){addHype(8);await fin('서른한 번째 사람이 한숨을 쉬었다. 미안했다.')}else{addHype(15);addStat(mainK(),4);addSta(-20);await fin('마지막 사람까지. 손목에 파스를 붙였다.')}}});
E('museum','농구 박물관','w','농구 박물관에 갔다.',[],async e=>{sc('film');const ks=TRAININGS;const c=await choose('유리관 속 낡은 공. 어떤 걸 오래 봤더라?',ks.map(k=>trName(k)),'');G.boost[ks[c]]=1;chip(`다음 ${trName(ks[c])} 효과 +50%`);await fin('나오는 길에 엽서를 샀다. 아무한테도 안 보낼 거다.')});
E('secret','비밀 연습장','w','지하에 아무도 안 쓰는 연습장이 있다.',[],async e=>{sc('gym');const ks=TRAININGS;const c=await choose('먼지 쌓인 장비들. 뭘 해 볼까?',ks.map(k=>trName(k)),'');G.lvb[ks[c]]=(G.lvb[ks[c]]||0)+1;chip(`${trName(ks[c])} 레벨 +1`);await fin('나올 때 문을 꼭 닫았다. 내 거다.')});
/* ===== 특별 이벤트: 초레어 (스킬) ===== */
E('legend','전설과의 만남','sp','플레이 스타일만 봐도 누군지 알 것 같은 사람을 만났다.',[],async e=>{const L=pickLegend(),l=lead();sc('city','idle',l?[l]:[]);
 record({t:'leg',n:L.id});await say(LEGS[L.id][0],'');if(l)await say(LEGREACT[l],MG[l].n);await say(LEGS[L.id][1],'???');
 if(!sk(L.sk)&&rand()<.6)await learn(L.sk,'legend',{kind:'전설과의 만남'});else{addStat(L.st,6,0,1);await fin('시키는 대로 했다. 손에 뭔가 남았다.')}});
E('oldman','비 오는 코트의 노인','sp','비 오는 야외 코트에서 노인을 만났다.',[],async e=>{sc('city');await say('비 오는 야외 코트. 낡은 운동화를 신은 노인이 공을 던졌다. 그물 소리만 났다.','');
 await say('자네, 방금 그 동작. 손 이렇게.','노인');const n=posWeighted(eventCandidates(x=>SK[x].rare));if(!await skillEv(n,'free','비 오는 코트의 노인'))await fin('노인은 우산도 없이 걸어갔다.')});
E('offer','다른 팀의 비밀 제안','sp','다른 캠프 매니저가 몰래 찾아왔다.',[['몰래 배운다','안 데려온 매니저의 스킬 1개, 내 매니저 전원 인연 -10'],['돌려보낸다','변화 없음']],async e=>{
 const others=MANAGER_KEYS.filter(k=>!G.deck.includes(k)&&mgSkills(k).some(n=>eventCandidates().includes(n)));if(!others.length){await fin('아무도 오지 않았다.');return}
 const k=rnd(others);sc('city','idle',[k]);const c=await opt(e,'우리 캠프 애들한텐 비밀이야. 한 번만 알려 줄게.',MG[k].n);
 if(!c){allBond(-10);await skillEv(posWeighted(mgSkills(k).filter(n=>eventCandidates().includes(n))),'free','다른 팀의 비밀 제안')}else await fin('뒷모습이 조금 서운해 보였다.')});
E('master','길거리 고수의 도전','sp','슬리퍼 신은 아저씨가 1대1을 건다.',[['붙는다','40% 돌파·골밑 스킬 / 실패 체력 -20'],['사양한다','변화 없음']],async e=>{sc('city','dribble');
 const c=await opt(e,'"슬리퍼 신고 해 줄게. 이기면 하나 알려 주고."','길거리 고수');
 if(!c){if(rand()<.4){await say('세 판째에 한 번 이겼다. 아저씨가 웃었다.','');if(!await skillEv(posWeighted(eventCandidates(n=>SK[n].s==='돌파'||SK[n].s==='골밑')),'free','길거리 고수'))await fin('"넌 이미 다 아네." 그러고 가 버렸다.')}else{addSta(-20);await fin('슬리퍼한테 졌다. 열 판 다.')}}else await fin('"겁쟁이." 아저씨가 혼자 레이업을 하고 갔다.')});
E('postclass','은퇴 빅맨의 포스트 교실','sp','은퇴한 빅맨이 동네 체육관에서 포스트 교실을 연다.',[],async e=>{sc('gym');await say('엉덩이. 엉덩이부터 넣어. 손은 그다음이야.','은퇴 빅맨');
 if(rand()<.5&&await skillEv(posWeighted(eventCandidates(n=>SK[n].s==='골밑')),'free','은퇴 빅맨의 포스트 교실'))return;await fin('엉덩이가 얼얼하다. 배운 건 그거다.')});
E('arcade','오락실 슛 머신','sp','오락실 슛 머신 신기록에 도전했다.',[],async e=>{sc('city','shoot');await say('사십 초. 공 열두 개가 굴러 나온다. 손이 기계보다 빨라야 한다.','');
 if(rand()<.4&&await skillEv(posWeighted(eventCandidates(n=>SK[n].s==='3점'||SK[n].s==='미들')),'free','오락실 슛 머신'))return;await fin('2등. 1등 이름이 "모리스"다. 설마.')});
E('tape','낡은 비디오테이프','sp','창고에서 낡은 비디오테이프 세 개를 찾았다.',[],async e=>{sc('film');const c3: string[]=[];const pool=eventCandidates();while(c3.length<3&&c3.length<pool.length){const n=posWeighted(pool.filter(x=>!c3.includes(x)));if(n)c3.push(n)}
 if(!c3.length){await fin('테이프가 늘어져서 아무것도 안 나온다.');return}
 const c=await choose('라벨이 반쯤 지워졌다. 하나만 볼 시간이 있다.',c3.map(n=>`"${n}"`),'');
 if(rand()<.25&&await skillEv(c3[c],'free','낡은 비디오테이프'))return;await fin('화면이 지직거리다 꺼졌다. 손으로 따라 해 봤는데 잘 모르겠다.')});
/* ===== 특별 이벤트: 일반 ===== */
E('spurt','늦은 성장 폭발','sp','늦게 키가 크게 자랐다.',[],async e=>{sc('dorm');await say('몇 주째 정강이가 욱신거렸다. 팀 닥터가 줄자를 꺼냈다.','');const d=rnd([4,5,6,7]);G.b.h+=d;addW(Math.round(d*.8),1);growBody();chip(`키 +${d}cm`);addSta(-10);addStat('REB',3);addStat('DRB',-2);
 await fin('줄자를 두 번 쟀다. 닥터가 안경을 고쳐 썼다.','팀 닥터')});
E('lesson','현역 프로 원포인트 레슨','sp','현역 프로가 캠프에 깜짝 방문했다.',[],async e=>{sc('gym','shoot');const top=[...STATS].sort((a,b)=>G.s[b]-G.s[a]).slice(0,3);
 const c=await choose('뭐 배우고 싶어? 하나만.',top.map(k=>`${SN[k]} 봐 주세요`),'현역 프로');record({t:'evOpt',n:e.id,i:c});addStat(top[c],6);await fin('"너 이거 원래 하던 거지? 조금만 바꿔." 진짜 조금이었다.','')});
E('spine','척추 교정','sp','허리 통증으로 척추 교정을 받았다.',[],async e=>{sc('dorm');const d=rnd([2,3,4]);G.b.h-=d;growBody();chip(`키 -${d}cm`,1);
 await fin('의사가 엑스레이를 한참 봤다. 나도 봤다. 뭔지는 모르겠다. 나올 땐 문틀이 높아져 있었다.')});
E('hell','지옥 훈련 캠프','sp','지옥 훈련 캠프 초대장이 왔다.',[['간다','다음 1주 훈련 효과 ×1.5, 체력 소모 ×1.5'],['안 간다','변화 없음']],async e=>{sc('weight');
 const c=await opt(e,'초대장 맨 밑에 작은 글씨. "구토 봉투 지참."');if(!c){G.hell=3;chip('3턴 동안 훈련 효과 ×1.5 · 체력 소모 ×1.5');await fin('짐을 쌌다. 구토 봉투도 넣었다.')}else await fin('초대장은 냉장고에 붙여 놨다. 볼 때마다 뜨끔하다.')});
E('rival','운명의 라이벌','sp','나랑 똑같은 포지션, 똑같은 나이의 녀석이 나타났다.',[],async e=>{sc('gym');G.rival=1;chip('남은 대회마다 득점 대결');
 await say('같은 키, 같은 등번호. 걔가 먼저 웃었다.','');await fin('"남은 대회, 누가 더 넣나 보자."','라이벌')},()=>G.turn<18);
E('workout','비공개 워크아웃','sp','NBA 구단이 비공개 워크아웃에 불렀다.',[],async e=>{sc('arena','shoot');const k=hiK();await say('체육관에 스카우트 세 명. 아무도 말을 안 한다. 펜 소리만 난다.','');
 if(rand()*100<G.s[k]){G.evalB=(G.evalB||0)+3;chip('평가 +3');addStat(mainK(),5);await fin('끝나고 한 명이 명함을 줬다. 뒤에 전화번호가 손으로 적혀 있었다.')}else{addHype(-15);await fin('"수고했어요." 세 명이 동시에 일어났다.')}},()=>G.hype>=60);
E('clock','고장 난 시계','sp','벼룩시장에서 거꾸로 가는 시계를 샀다.',[],async e=>{sc('city');G.clock=(G.clock||0)+1;chip('되감기권 +1');await fin('시곗바늘이 거꾸로 돈다. 상인이 "한 번은 통한다"고 했다.')});
/* ===== 조건부 ===== */
E('rivalskill','라이벌의 기술','cond','진 경기에서 상대의 기술을 훔쳤다.',[],async e=>{sc('arena');await say('진 경기를 다시 돌려 봤다. 쟤가 한 그 동작. 다섯 번째에 이해했다.','');await skillEv(posWeighted(eventCandidates()),'free','라이벌의 기술')});
E('dream','꿈속의 레전드','cond','쓰러져 자다가 꿈에서 누군가에게 배웠다.',[],async e=>{sc('dorm');G.zz=1;await say('꿈에서 누가 공을 줬다. 얼굴은 기억 안 나는데 손 모양은 기억난다.','');
 const n=posWeighted(eventCandidates(x=>SK[x].rare));if(n){G.skills.push(n);G.inc.push(n);G.skFrom[n]='dream';record({t:'sk',n,how:'꿈속의 레전드'});hud();await cutin({kind:'꿈속의 레전드 · 미완성',name:n,desc:SK[n].d+' · 아직 몸에 덜 익어서 효과 절반',g:'UR',mgs:['me'],id:'dream-'+n})}});

  return EV;
}
