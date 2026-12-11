/* 메인 메뉴: 체육관 모니터, 이어하기, 메뉴 자석 */
import { POS } from '../data/balance';
import { MG } from '../data/managers';
import type { MgKey } from '../data/types';
import { icURL } from '../render/icons';
import { drawActor } from '../render/sprites';
import { DEFB, drawBg, look } from '../render/scenes';
import { PixelCanvas } from '../render/PixelCanvas';
import { sortedMgs, useAccount } from '../store/accountStore';
import { useGame, type Screen } from '../store/gameStore';
import s from './Menu.module.css';

export function Menu({ onMake }: { onMake: () => void }) {
  const acc = useAccount(), run = useGame((x) => x.run), go = useGame((x) => x.go), resume = useGame((x) => x.resume);
  const top: MgKey[] = [];
  for (const m of sortedMgs(acc)) {
    if (!top.includes(m.k)) top.push(m.k);
    if (top.length === 3) break;
  }
  const d = acc.draft, me = look({ name: '', skin: d?.P.skin ?? 2, hair: d?.P.hair ?? 0, hairC: d?.P.hairC ?? 0, jer: d?.P.jer ?? 0 }, d?.B || DEFB);
  const m = (go2: Screen | 'make', col: string, bg: string, r: string, title: React.ReactNode, sub: string, extra?: React.ReactNode) => (
    <button className="mag" data-go={go2} style={{ '--mc': col, '--mbg': bg, '--r': r } as React.CSSProperties} onClick={() => (go2 === 'make' ? onMake() : go(go2))}>
      <b>{title}</b><small>{sub}</small>{extra}
    </button>
  );
  return (
    <section className={s.menu}>
      <div className="monitor">
        <div className="screen">
          <PixelCanvas label="캠프 체육관" draw={(c, t) => {
            drawBg(c, 'gym', t);
            top.forEach((k, i) => drawActor(c, MG[k].look, [40, 146, 120][i], 100, 'idle', t + i * 3, k));
            drawActor(c, me, 94, 100, (['idle', 'dribble', 'shoot'] as const)[Math.floor(t / 24) % 3], t);
          }} />
        </div>
      </div>
      {run && (
        <button className={s.cont} onClick={resume}>
          이어하기<small>{run.phase === 'result' ? '결과 화면' : `${Math.ceil(run.turn / 3)}주차 ${((run.turn - 1) % 3) + 1}턴`} · {POS[run.pos] ? POS[run.pos].n : ''} {run.name || ''}</small>
        </button>
      )}
      <div className={`board ${s.mnb}`}>
        {m('make', '#D9352B', '#fdeceb', '-1deg', '선수 육성', '8주 캠프에서 유망주를 키워 선수 카드로 만든다')}
        {m('gacha', '#9a6a00', '#fff2cc', '1deg', '매니저 뽑기', '골드로 매니저를 채용한다. 1회 100골드')}
        {m('online', '#1F57D6', '#e6edff', '-.6deg', '온라인 대전', '육성한 선수 5명으로 팀을 꾸려 대결한다', <span className={s.soon}>준비 중</span>)}
        {m('box', '#1f8a4c', '#e6f5ec', '1.2deg', '보관함', '선수·매니저 카드 확인과 판매')}
        {m('dex', '#6b3fb5', '#efe8fb', '-.8deg', <><i className="ic big" aria-hidden="true" style={{ '--tb': '#efe8fb', '--tc': '#6b3fb5', backgroundImage: `url(${icURL('book', '#a36be0')})` } as React.CSSProperties} /> 도감</>, '본 엔딩, 만난 이벤트, 얻은 스킬·특성')}
      </div>
    </section>
  );
}

export function Online() {
  return (
    <section className="board gwb">
      <h2 className="pen">온라인 대전</h2>
      <p>아직 준비 중이에요. 보관함의 선수 카드 5장으로 팀을 꾸리고, 다른 플레이어가 올려둔 팀과 자동 경기로 겨루는 방식으로 만들 예정이에요.</p>
      <p>지금 저장하는 선수 카드에는 대전에 쓸 능력치, 키, 몸무게, 특성, 스킬이 모두 들어가 있어요.</p>
    </section>
  );
}
