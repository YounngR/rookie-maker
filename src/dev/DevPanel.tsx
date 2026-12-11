/* 개발자 패널: npm run dev 에서만 보인다 (배포 빌드에는 코드가 없음) */
import { useState } from 'react';
import { COND, SN } from '../data/balance';
import { allTraits } from '../data/catalog';
import { ENDS, KINDN } from '../data/endings';
import { LEG, SK } from '../data/skills';
import { BT, GROW, PEN } from '../data/traits';
import { MG } from '../data/managers';
import { STATS, type StatKey } from '../data/types';
import { DEV, G, hasGame, record } from '../engine/ctx';
import { clamp } from '../engine/rng';
import { growBody, tdesc } from '../engine/training';
import { learn } from '../engine/progression';
import { EV, runEv } from '../engine/events';
import { cutin } from '../engine/ctx';
import { iconAudit } from '../render/icons';
import { HL_MS } from '../render/highlight';
import { endScene, look, stage, DEFB } from '../render/scenes';
import { PixelCanvas } from '../render/PixelCanvas';
import { useAccount } from '../store/accountStore';
import { useGame } from '../store/gameStore';
import { freshAccount } from '../state/save';
import { ask } from '../ui/Modal';
import s from './DevPanel.module.css';

const HLT = (n: string) =>
  ({ '딥 3점': 'deep', 버저비터: 'buzzer', '스텝백 3점': 'stepback', '언가더블 페이더웨이': 'ungu', 페이더웨이: 'fade', '턴어라운드 점퍼': 'fade', 스카이훅: 'sky', 드림쉐이크: 'dream', 플로터: 'floater', 더블클러치: 'clutch', 트리플클러치: 'clutch', 팁인: 'tip', 풋백덩크: 'putback', '앨리웁 패스': 'lob', 앨리웁: 'alleyoop', '비하인드 백 패스': 'behind', '니들 패스': 'needle', 하이플라이어: 'dunk', '림 프로텍터': 'block', 픽포켓: 'steal', 인터셉트: 'steal', '파워 리바운드': 'reb', '철벽 스크린': 'screen', 락다운: 'block', '최후의 저항': 'block' } as Record<string, string>)[n] ||
  ({ '3점': 'three', 미들: 'mid', 골밑: 'post', 돌파: 'layup', 패스: 'assist', 연계: 'screen', 수비: 'block', 기타: 'three' } as Record<string, string>)[SK[n].s];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function DevPanel() {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState('');
  const [ev, setEv] = useState(EV[0].id), [lg, setLg] = useState(LEG[0].id), [sk, setSk] = useState(Object.keys(SK)[0]), [tr, setTr] = useState(allTraits()[0]), [en, setEn] = useState(1);
  const [endView, setEndView] = useState<number | null>(null);
  const [fail, setFail] = useState(DEV.fail || '');
  const screen = useGame((x) => x.screen);
  useGame((x) => x.tick);
  const acc = useAccount();
  const inGame = screen === 'game' && hasGame() && !G.done;
  const need = () => {
    if (!inGame) {
      setMsg('육성 중에만 쓸 수 있어요');
      return false;
    }
    return true;
  };
  const refresh = () => useGame.setState((x) => ({ tick: x.tick + 1 }));
  async function devRun(f: () => Promise<unknown>) {
    if (DEV.running) return;
    DEV.running = true;
    setOpen(false);
    const was = useGame.getState().cmdOn;
    useGame.setState({ cmdOn: false });
    try {
      await f();
    } catch (e) {
      setMsg('오류: ' + (e as Error).message);
    } finally {
      DEV.running = false;
      useGame.setState({ cmdOn: was });
      refresh();
    }
  }
  const [vals, setVals] = useState<Record<string, number>>({});
  const v = (k: string, d: number) => (k in vals ? vals[k] : d);
  const num = (k: string, d: number, label: string) => (
    <label key={k}>{label}<input type="number" value={v(k, d)} onChange={(e) => setVals({ ...vals, [k]: +e.target.value })} /></label>
  );
  const apply = () => {
    if ('gold' in vals) acc.setGold(vals.gold);
    if (inGame) {
      STATS.forEach((k) => { if ('s' + k in vals) G.s[k] = clamp(vals['s' + k], 1, 99); });
      G.deck.forEach((k) => { if ('b' + k in vals) G.bond[k] = clamp(vals['b' + k], 0, 100); });
      if ('sta' in vals) G.sta = clamp(vals.sta, 0, 100);
      if ('cond' in vals) G.cond = clamp(vals.cond, 0, 4);
      if ('hype' in vals) G.hype = clamp(vals.hype, 0, 100);
      if ('h' in vals) G.b.h = vals.h;
      if ('w' in vals) G.b.w = vals.w;
      growBody();
      if ('turn' in vals) G.turn = clamp(vals.turn, 1, 24);
      refresh();
    }
    setVals({});
    setMsg('적용했어요. 이번 턴 중 바꾼 값은 다음 턴 시작 때 저장돼요');
  };
  const endE = endView ? ENDS.find((x) => x[0] === endView) : null;
  return (
    <>
      <button className={s.b} onClick={() => setOpen(!open)}>DEV</button>
      {open && (
        <div className={s.p}>
          <b>개발자 패널</b> <small>저장 키 앞에 dev- 사용</small>
          <div className={s.m}>{msg}</div>
          <h4>이벤트 ({EV.length})</h4>
          <div className={s.row}>
            <select value={ev} onChange={(e) => setEv(e.target.value)}>{EV.map((e) => <option key={e.id} value={e.id}>{KINDN[e.kind]} · {e.n}</option>)}</select>
            <button onClick={() => need() && devRun(async () => { G.used = G.used.filter((x) => x !== ev); await runEv(ev); setMsg('실행함: ' + ev); })}>실행</button>
          </div>
          <div className={s.row}>
            <select value={lg} onChange={(e) => setLg(e.target.value)}>{LEG.map((l) => <option key={l.id} value={l.id}>{l.who}</option>)}</select>
            <button onClick={() => { if (!need()) return; DEV.legend = lg; devRun(() => runEv('legend')); }}>전설 만나기</button>
          </div>
          <h4>스킬 ({Object.keys(SK).length})</h4>
          <div className={s.row}>
            <select value={sk} onChange={(e) => setSk(e.target.value)}>{Object.keys(SK).map((n) => <option key={n} value={n}>{n}{SK[n].rare ? ' ★' : ''}</option>)}</select>
            <button onClick={() => need() && devRun(() => learn(sk, 'free'))}>획득</button>
            <button onClick={() => { if (!need()) return; G.skills = G.skills.filter((x) => x !== sk); G.inc = G.inc.filter((x) => x !== sk); refresh(); setMsg('제거함: ' + sk); }}>제거</button>
            <button onClick={() => need() && devRun(() => cutin({ kind: '컷인 미리보기', name: sk, desc: SK[sk].d, g: SK[sk].rare ? 'UR' : 'SSR', mgs: ['me'] }))}>컷인</button>
            <button onClick={() => need() && devRun(async () => {
              const bg = stage.scene.bg;
              stage.scene = { ...stage.scene, bg: 'court' };
              stage.hl = { t: HLT(sk), make: 1, skill: sk, ankle: sk === '앵클브레이커', t0: performance.now(), D: HL_MS };
              await sleep(HL_MS + 250);
              stage.hl = null;
              stage.scene = { ...stage.scene, bg };
            })}>경기 연출</button>
          </div>
          <h4>특성 ({allTraits().length})</h4>
          <div className={s.row}>
            <select value={tr} onChange={(e) => setTr(e.target.value)}>{allTraits().map((n) => <option key={n} value={n}>{n}</option>)}</select>
            <button onClick={() => {
              if (!need()) return;
              if (BT[tr]) { setMsg('신체 특성은 키·몸무게로 정해져요. 수치에서 바꿔 보세요'); return; }
              const arr = PEN.includes(tr) ? G.pen : GROW.includes(tr) ? G.gt : G.st;
              if (!arr.includes(tr)) arr.push(tr);
              record({ t: 'tr', n: tr });
              refresh();
              setMsg('획득: ' + tr);
            }}>획득</button>
            <button onClick={() => { if (!need()) return; G.st = G.st.filter((x) => x !== tr); G.gt = G.gt.filter((x) => x !== tr); G.pen = G.pen.filter((x) => x !== tr); refresh(); setMsg('제거: ' + tr); }}>제거</button>
            <button onClick={() => need() && devRun(() => cutin({ kind: '컷인 미리보기', name: tr, desc: tdesc(tr), g: PEN.includes(tr) ? 'P' : 'T', mgs: ['me'] }))}>컷인</button>
          </div>
          <h4>엔딩 ({ENDS.length})</h4>
          <div className={s.row}>
            <select value={en} onChange={(e) => setEn(+e.target.value)}>{ENDS.map((e) => <option key={e[0]} value={e[0]}>{e[0]}. {e[2]}</option>)}</select>
            <button onClick={() => setEndView(en)}>보기</button>
          </div>
          <h4>수치</h4>
          {inGame ? (
            <>
              <div className={s.row}>{STATS.map((k: StatKey) => num('s' + k, G.s[k], SN[k]))}</div>
              <div className={s.row}>
                {num('sta', Math.round(G.sta), '체력')}
                <label>컨디션<select value={v('cond', G.cond)} onChange={(e) => setVals({ ...vals, cond: +e.target.value })}>{COND.map((c, i) => <option key={i} value={i}>{c[0]}</option>)}</select></label>
                {num('hype', G.hype, '주목도')}{num('h', G.b.h, '키')}{num('w', G.b.w, '몸무게')}{num('turn', G.turn, '턴')}
              </div>
              <div className={s.row}>{G.deck.map((k) => num('b' + k, G.bond[k] || 0, MG[k].n + ' 인연'))}</div>
            </>
          ) : (
            <div>능력치·체력 등은 육성 중에 바꿀 수 있어요</div>
          )}
          <div className={s.row}>{num('gold', acc.gold, '골드')}<button onClick={apply}>적용</button></div>
          <h4>훈련 확률 고정</h4>
          <div className={s.row}>
            {([['', '없음'], ['ok', '무조건 성공'], ['fail', '무조건 실패']] as const).map(([val, t]) => (
              <label key={val}><input type="radio" name="dFail" checked={fail === val} onChange={() => { DEV.fail = val || null; setFail(val); refresh(); setMsg('훈련 확률: ' + (val ? t : '고정 안 함')); }} /> {t}</label>
            ))}
          </div>
          <h4>기타</h4>
          <div className={s.row}>
            <button onClick={() => { const dex = structuredClone(acc.dex); ENDS.forEach((e) => (dex.end[e[0]] = dex.end[e[0]] || 1)); EV.forEach((e) => (dex.ev[e.id] = { c: e.o.map((_, i) => i) })); Object.keys(SK).forEach((n) => (dex.sk[n] = dex.sk[n] || 1)); allTraits().forEach((n) => (dex.tr[n] = dex.tr[n] || 1)); dex.leg = LEG.map((l) => l.id); useAccount.setState({ dex }); setMsg('도감을 전부 열었어요'); }}>도감 전체 열기</button>
            <button onClick={() => { const a = iconAudit(); setMsg(`스킬·특성 ${a.total}개 · 빠진 아이콘 ${a.miss.length ? a.miss.join(', ') : '없음'} · 겹침 ${a.dup.length ? a.dup.join(', ') : '없음'}`); }}>아이콘 점검</button>
            <button onClick={() => { useGame.setState({ run: null }); setMsg('진행 저장을 지웠어요'); }}>육성 중 저장 지우기</button>
            <button onClick={async () => { if (!(await ask('도감 기록을 전부 지울까요?', '지우기'))) return; acc.resetDex(); setMsg('도감을 초기화했어요'); }}>도감 초기화</button>
            <button onClick={async () => { if (!(await ask('개발자용 데이터(골드·매니저·카드·진행·도감·설정)를 전부 지울까요?', '전부 지우기'))) return; acc.replaceAll(freshAccount()); useGame.getState().quit(); setMsg('전부 지웠어요'); }}>데이터 전체 삭제</button>
          </div>
        </div>
      )}
      {endE && (
        <div className={s.end}>
          <div>
            <PixelCanvas draw={(c, t) => endScene(c, t, endE, stage.me || look({ name: '', skin: 2, hair: 0, hairC: 0, jer: 0 }, DEFB))} />
            <h3>{endE[0]}. {endE[2]}</h3>
            <p>{endE[3]}</p>
            <button onClick={() => setEndView(null)}>닫기</button>
          </div>
        </div>
      )}
    </>
  );
}
