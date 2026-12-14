/* 로그인 · 회원가입 · 비밀번호 찾기 */
import { useState, type FormEvent } from 'react';
import { ID_RE, login, loginPref, playAsGuest, resetPassword, signup, useAuth } from '../state/auth';
import { supabase } from '../state/supabase';
import { useAccount } from '../store/accountStore';
import { useGame } from '../store/gameStore';
import { ask } from '../ui/Modal';
import s from './Login.module.css';

type Mode = 'login' | 'signup' | 'find';

export function Login() {
  const phase = useAuth((x) => x.phase);
  const [mode, setMode] = useState<Mode>('login');
  const [id, setId] = useState(loginPref().lastId);
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [hint, setHint] = useState('');
  const [auto, setAuto] = useState(loginPref().auto);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [busy, setBusy] = useState(false);
  if (phase === 'checking') return <div className={s.wait}>로그인 확인 중…</div>;

  const go = (m: Mode) => {
    setMode(m);
    setErr('');
    setOk('');
    setPw('');
    setPw2('');
  };
  /** 게스트로 하던 데이터가 있는데 다른 계정으로 로그인하면 이 기기에서는 그 계정 데이터로 바뀐다 */
  const guestHasData = async () => {
    const u = (await supabase?.auth.getSession())?.data.session?.user;
    const a = useAccount.getState();
    return !!u?.is_anonymous && (a.cards.length > 0 || a.mgs.length > 0 || !!useGame.getState().run);
  };
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setErr('');
    setOk('');
    const idv = id.trim().toLowerCase();
    if (!ID_RE.test(idv)) {
      setErr('아이디는 영문 소문자·숫자·밑줄(_) 4~16자로 적어 주세요.');
      return;
    }
    if (mode === 'login') {
      if (await guestHasData()) {
        const yes = await ask('지금 기기에서 게스트로 하던 데이터가 있어요. 다른 계정으로 로그인하면 이 기기에서는 그 계정 데이터로 바뀌어요. 게스트 데이터를 계정으로 남기려면 회원가입을 해 주세요. 로그인할까요?', '로그인', '취소');
        if (!yes) return;
      }
      setBusy(true);
      const r = await login(idv, pw, auto);
      setBusy(false);
      if (!r.ok) setErr(r.error || '');
    } else if (mode === 'signup') {
      if (pw !== pw2) return setErr('비밀번호 확인이 맞지 않아요.');
      setBusy(true);
      const r = await signup(idv, pw, hint, auto);
      setBusy(false);
      if (!r.ok) setErr(r.error || '');
    } else {
      if (pw !== pw2) return setErr('새 비밀번호 확인이 맞지 않아요.');
      setBusy(true);
      const r = await resetPassword(idv, hint, pw);
      setBusy(false);
      if (!r.ok) setErr(r.error || '');
      else {
        go('login');
        setOk('비밀번호를 바꿨어요. 새 비밀번호로 로그인해 주세요.');
      }
    }
  }
  const title = mode === 'login' ? '로그인' : mode === 'signup' ? '회원가입' : '비밀번호 찾기';
  return (
    <section className={s.wrap}>
      <form className={`board ${s.box}`} onSubmit={submit} noValidate>
        <h2 className="pen">{title}</h2>
        {mode === 'signup' && <p className={s.hint}>게스트로 하던 데이터가 있으면 이 계정으로 그대로 이어져요.</p>}
        {mode === 'find' && <p className={s.hint}>아이디와 가입할 때 적은 힌트(이름)가 맞으면 새 비밀번호로 바꿀 수 있어요. 비밀번호는 암호화해서 저장해 원래 비밀번호는 아무도 볼 수 없어요.</p>}
        <div>
          <label className={s.lab} htmlFor="lid">아이디</label>
          <input id="lid" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={16} value={id} onChange={(e) => setId(e.target.value)} placeholder="영문 소문자·숫자 4~16자" />
        </div>
        {mode === 'find' && (
          <div>
            <label className={s.lab} htmlFor="lhint">비밀번호 힌트: 이름</label>
            <input id="lhint" type="text" autoComplete="off" maxLength={20} value={hint} onChange={(e) => setHint(e.target.value)} />
          </div>
        )}
        <div>
          <label className={s.lab} htmlFor="lpw">{mode === 'find' ? '새 비밀번호' : '비밀번호'}</label>
          <input id="lpw" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={pw} onChange={(e) => setPw(e.target.value)} placeholder="6자 이상" />
        </div>
        {mode !== 'login' && (
          <div>
            <label className={s.lab} htmlFor="lpw2">{mode === 'find' ? '새 비밀번호 확인' : '비밀번호 확인'}</label>
            <input id="lpw2" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
          </div>
        )}
        {mode === 'signup' && (
          <div>
            <label className={s.lab} htmlFor="lhint2">비밀번호 힌트: 이름</label>
            <input id="lhint2" type="text" autoComplete="off" maxLength={20} value={hint} onChange={(e) => setHint(e.target.value)} placeholder="비밀번호 찾을 때 써요" />
          </div>
        )}
        {mode !== 'find' && (
          <label className={s.auto}>
            <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> 자동 로그인
          </label>
        )}
        {err && <p className={s.err} role="alert">{err}</p>}
        {ok && <p className={s.ok} role="status">{ok}</p>}
        <button type="submit" className="go" disabled={busy}>{busy ? '잠시만요…' : mode === 'login' ? '로그인' : mode === 'signup' ? '가입하기' : '비밀번호 바꾸기'}</button>
        <div className={s.row}>
          {mode !== 'login' && <button type="button" className="btn" onClick={() => go('login')}>로그인</button>}
          {mode !== 'signup' && <button type="button" className="btn" onClick={() => go('signup')}>회원가입</button>}
          {mode !== 'find' && <button type="button" className="btn" onClick={() => go('find')}>비밀번호 찾기</button>}
        </div>
        <button type="button" className={s.guest} onClick={playAsGuest}>로그인 없이 이 기기에서 하기</button>
      </form>
    </section>
  );
}
