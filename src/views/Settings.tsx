/* 설정: 진행 옵션, 세이브 코드 내보내기·불러오기, 데이터 초기화 */
import { useMemo, useState } from 'react';
import { accountData, useAccount } from '../store/accountStore';
import { useGame } from '../store/gameStore';
import { exportCode, freshAccount, parseCode } from '../state/save';
import { ask } from '../ui/Modal';
import { useSync } from '../state/sync';
import { supabase } from '../state/supabase';

export function Settings() {
  const set = useAccount((x) => x.set), setSettings = useAccount((x) => x.setSettings), replaceAll = useAccount((x) => x.replaceAll);
  const run = useGame((x) => x.run);
  const acc = useAccount();
  const code = useMemo(() => exportCode({ account: accountData(), run: useGame.getState().run }), [acc, run]);
  const [copy, setCopy] = useState('코드 복사');
  const [imTxt, setImTxt] = useState('');
  const [imMsg, setImMsg] = useState('');
  const [rst, setRst] = useState(0);
  const [rstMsg, setRstMsg] = useState('');
  const tog = (on: boolean) => `btn${on ? ' on' : ''}`;
  async function importCode(t: string) {
    const d = parseCode(t);
    if (!d) {
      setImMsg('코드가 올바르지 않아요. 지금 데이터는 그대로예요.');
      return;
    }
    if (!(await ask('지금 데이터를 덮어써요. 불러올까요?', '덮어쓰기'))) return;
    replaceAll(d.account);
    useGame.setState({ run: d.run });
    setImMsg('불러왔어요.');
    setImTxt('');
  }
  return (
    <section className="board gwb">
      <h2 className="pen">설정</h2>
      <div className="sgrp">
        <h3>진행</h3>
        <p>연출 간소화를 켜면 컷인과 경기 슬로모션을 생략하고, 얻은 스킬·특성은 화면 아래 한 줄로만 알려 줘요.</p>
        <div className="srow">
          <button className={tog(set.auto)} onClick={() => setSettings({ auto: !set.auto })}>대사 자동 {set.auto ? '켬' : '끔'}</button>
          <button className={tog(set.skip)} onClick={() => setSettings({ skip: !set.skip })}>본 이벤트 빠르게 {set.skip ? '켬' : '끔'}</button>
          <button className={tog(set.lite)} onClick={() => setSettings({ lite: !set.lite })}>연출 간소화 {set.lite ? '켬' : '끔'}</button>
          <button className={tog(set.spd !== 1)} onClick={() => setSettings({ spd: set.spd === 1 ? 2 : set.spd === 2 ? 0 : 1 })}>경기 {set.spd === 0 ? '결과만' : '×' + set.spd}</button>
        </div>
      </div>
      <Account />
      <div className="sgrp">
        <h3>세이브 내보내기</h3>
        <p>지금 데이터를 코드로 만들어요. 다른 브라우저나 기기에서 불러올 수 있어요.</p>
        <div className="srow">
          <button className="btn" onClick={async (e) => {
            try { await navigator.clipboard.writeText(code); setCopy('복사했어요'); } catch { (e.currentTarget.parentElement?.nextElementSibling as HTMLTextAreaElement | null)?.select(); setCopy('선택했어요. 복사해 주세요'); }
          }}>{copy}</button>
          <button className="btn" onClick={() => {
            const a = document.createElement('a');
            a.href = URL.createObjectURL(new Blob([code], { type: 'text/plain' }));
            a.download = 'rookie-maker-save.txt';
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 1000);
          }}>파일로 저장</button>
        </div>
        <textarea readOnly rows={3} aria-label="세이브 코드" value={code} />
      </div>
      <div className="sgrp">
        <h3>세이브 불러오기</h3>
        <p>코드를 붙여 넣거나 파일을 골라 주세요. 불러오면 지금 데이터를 덮어써요.</p>
        <textarea rows={3} aria-label="불러올 세이브 코드" placeholder="RM으로 시작하는 코드" value={imTxt} onChange={(e) => setImTxt(e.target.value)} />
        <div className="srow">
          <button className="btn" onClick={() => importCode(imTxt)}>코드 불러오기</button>
          <label className="btn" style={{ display: 'inline-flex', alignItems: 'center', cursor: 'pointer' }}>파일 고르기
            <input type="file" accept=".txt,text/plain" hidden onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) f.text().then((t) => { setImTxt(t.trim()); importCode(t); });
              e.target.value = '';
            }} />
          </label>
        </div>
        <p role="status">{imMsg}</p>
      </div>
      <div className="sgrp">
        <h3>데이터 초기화</h3>
        <p>골드, 매니저, 선수 카드, 진행 중인 육성, 도감 기록이 전부 지워져요.</p>
        <div className="srow">
          <button className="btn" onClick={async () => {
            if (!rst) { setRst(1); setRstMsg('도감 기록과 진행 중인 육성도 지워져요. 한 번 더 누르면 확인 창이 떠요.'); return; }
            if (!(await ask('모든 데이터를 지울까요? 되돌릴 수 없어요.', '지우기'))) { setRst(0); setRstMsg(''); return; }
            replaceAll(freshAccount());
            useGame.setState({ run: null });
            setRst(0);
            setRstMsg('초기화했어요.');
          }}>{rst ? '정말 초기화' : '데이터 초기화'}</button>
        </div>
        <p role="status">{rstMsg}</p>
      </div>
    </section>
  );
}

/* 계정 연결: 지금은 자리만. 나중에 카카오·구글을 붙이면 supabase.auth.linkIdentity로
   지금 익명 계정에 연결해서 같은 user_id(=같은 데이터)를 그대로 쓴다 */
function Account() {
  const { status, uid, anon } = useSync();
  return (
    <div className="sgrp">
      <h3>계정 연결</h3>
      {!supabase ? (
        <p>서버 저장이 꺼져 있어요. 데이터는 이 기기에만 저장돼요.</p>
      ) : uid ? (
        <p>{anon ? '자동으로 만든 게스트 계정' : '연결된 계정'}으로 서버에 저장하고 있어요 (계정 {uid.slice(0, 8)}). {status === 'offline' ? '지금은 서버에 연결되지 않아 이 기기에만 저장 중이에요.' : ''}</p>
      ) : (
        <p>서버에 연결하는 중이에요. 연결되지 않아도 이 기기에는 저장돼요.</p>
      )}
      <p>카카오·구글 계정을 연결하면 다른 기기에서도 이어서 할 수 있어요. 연결해도 지금 데이터는 그대로 이어져요.</p>
      <div className="srow">
        <button className="btn" disabled>카카오 연결 (준비 중)</button>
        <button className="btn" disabled>구글 연결 (준비 중)</button>
      </div>
    </div>
  );
}
