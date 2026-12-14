/* 로그인: 아이디·비밀번호 (Supabase Auth).
   - 아이디는 내부적으로 "아이디@ID_DOMAIN" 이메일로 바꿔 쓴다 (메일은 보내지 않음)
   - 비밀번호는 Supabase가 해시로만 저장한다. 그래서 '비밀번호 알려주기' 대신
     아이디 + 힌트(이름)가 맞으면 새 비밀번호로 바꾸게 한다
   - 자동 로그인: 비밀번호는 저장하지 않고, 로그인 상태(세션)를 다음 접속까지 유지한다 */
import { create } from 'zustand';
import { readJSON, writeJSON, PREFIX } from './save';
import { supabase } from './supabase';
import { restartSync, startSync, stopSync } from './sync';

export const ID_DOMAIN = 'users.rookie-maker.app';
const KEY_LOGIN = PREFIX + 'rm-login';
interface LoginPref { auto: boolean; lastId: string }
export const loginPref = (): LoginPref => ({ auto: false, lastId: '', ...(readJSON<LoginPref>(KEY_LOGIN) || {}) });
const savePref = (p: Partial<LoginPref>) => writeJSON(KEY_LOGIN, { ...loginPref(), ...p });

export type AuthPhase = 'checking' | 'login' | 'ready';
export const useAuth = create<{ phase: AuthPhase; username: string | null; guest: boolean }>(() => ({ phase: supabase ? 'checking' : 'ready', username: null, guest: !supabase }));

export const ID_RE = /^[a-z0-9_]{4,16}$/;
export const toEmail = (id: string) => `${id.trim().toLowerCase()}@${ID_DOMAIN}`;
const idOf = (email?: string | null) => (email && email.endsWith('@' + ID_DOMAIN) ? email.slice(0, -ID_DOMAIN.length - 1) : null);

/** 사람이 읽을 수 있는 오류 문구 */
function msg(e: unknown): string {
  const m = String((e as { message?: string })?.message || e || '');
  if (/Invalid login credentials/i.test(m)) return '아이디 또는 비밀번호가 맞지 않아요.';
  if (/already (registered|been registered|exists)|email_exists|user_already_exists/i.test(m)) return '이미 있는 아이디예요.';
  if (/Password should be|weak_password/i.test(m)) return '비밀번호는 6자 이상으로 해 주세요.';
  if (/rate limit|too many/i.test(m)) return '시도가 너무 많아요. 잠시 뒤에 다시 해 주세요.';
  if (/Failed to fetch|NetworkError|network/i.test(m)) return '서버에 연결할 수 없어요. 인터넷 연결을 확인해 주세요.';
  if (/confirm/i.test(m)) return '서버 설정에서 이메일 확인을 꺼야 가입할 수 있어요 (Authentication → Email → Confirm email 끄기).';
  return m || '알 수 없는 오류가 났어요.';
}
export interface AuthResult { ok: boolean; error?: string }

/** 앱을 열 때: 자동 로그인이면 바로 메인으로, 아니면 로그인 화면 */
export async function bootAuth() {
  if (!supabase) {
    startSync();
    return;
  }
  try {
    const { data } = await supabase.auth.getSession();
    const u = data.session?.user, id = idOf(u?.email);
    if (u && !u.is_anonymous && id && loginPref().auto) {
      useAuth.setState({ phase: 'ready', username: id, guest: false });
      startSync();
      return;
    }
    /* 자동 로그인을 안 켰으면 계정 세션은 닫는다. 게스트(익명) 세션은 남겨서 회원가입 때 데이터를 이어받게 */
    if (u && !u.is_anonymous) await supabase.auth.signOut({ scope: 'local' });
  } catch {
    /* 서버가 안 되면 로그인 화면에서 '로그인 없이 하기'로 진행 */
  }
  useAuth.setState({ phase: 'login' });
}

async function enter(id: string, auto: boolean) {
  savePref({ auto, lastId: id });
  useAuth.setState({ phase: 'ready', username: id, guest: false });
  restartSync();
}

export async function login(id: string, pw: string, auto: boolean): Promise<AuthResult> {
  if (!supabase) return { ok: false, error: '서버 저장이 꺼져 있어요.' };
  id = id.trim().toLowerCase();
  if (!ID_RE.test(id)) return { ok: false, error: '아이디는 영문 소문자·숫자·밑줄 4~16자예요.' };
  try {
    const cur = (await supabase.auth.getSession()).data.session?.user;
    const r = await supabase.auth.signInWithPassword({ email: toEmail(id), password: pw });
    if (r.error) return { ok: false, error: msg(r.error) };
    if (cur && cur.id !== r.data.user.id) await stopSync(false);
    await enter(id, auto);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: msg(e) };
  }
}

/** 회원가입. 게스트로 하던 데이터가 있으면 그 계정에 아이디·비밀번호를 붙여서 그대로 이어받는다 */
export async function signup(id: string, pw: string, hint: string, auto: boolean): Promise<AuthResult> {
  if (!supabase) return { ok: false, error: '서버 저장이 꺼져 있어요.' };
  id = id.trim().toLowerCase();
  hint = hint.trim();
  if (!ID_RE.test(id)) return { ok: false, error: '아이디는 영문 소문자·숫자·밑줄 4~16자예요.' };
  if (pw.length < 6) return { ok: false, error: '비밀번호는 6자 이상으로 해 주세요.' };
  if (!hint) return { ok: false, error: '비밀번호 힌트(이름)를 적어 주세요.' };
  try {
    const free = await supabase.rpc('username_available', { p_username: id });
    if (free.error) return { ok: false, error: '서버 준비가 안 됐어요 (SQL을 실행했는지 확인). ' + free.error.message };
    if (free.data === false) return { ok: false, error: '이미 있는 아이디예요.' };
    const cur = (await supabase.auth.getSession()).data.session?.user;
    if (cur && cur.is_anonymous) {
      const a = await supabase.auth.updateUser({ email: toEmail(id) });
      if (a.error) return { ok: false, error: msg(a.error) };
      const b = await supabase.auth.updateUser({ password: pw });
      if (b.error) return { ok: false, error: msg(b.error) };
    } else {
      if (cur) {
        await stopSync(false);
        await supabase.auth.signOut({ scope: 'local' });
      }
      const r = await supabase.auth.signUp({ email: toEmail(id), password: pw });
      if (r.error) return { ok: false, error: msg(r.error) };
      if (!r.data.session) return { ok: false, error: '서버 설정에서 이메일 확인을 꺼야 가입할 수 있어요 (Authentication → Email → Confirm email 끄기).' };
    }
    const h = await supabase.rpc('set_my_hint', { p_hint: hint });
    if (h.error) return { ok: false, error: '가입은 됐지만 힌트 저장에 실패했어요: ' + h.error.message };
    await enter(id, auto);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: msg(e) };
  }
}

/** 비밀번호 찾기: 아이디와 힌트(이름)가 맞으면 새 비밀번호로 바꾼다 */
export async function resetPassword(id: string, hint: string, pw: string): Promise<AuthResult> {
  if (!supabase) return { ok: false, error: '서버 저장이 꺼져 있어요.' };
  if (pw.length < 6) return { ok: false, error: '새 비밀번호는 6자 이상으로 해 주세요.' };
  try {
    const r = await supabase.rpc('reset_password_with_hint', { p_username: id.trim().toLowerCase(), p_hint: hint.trim(), p_new_password: pw });
    if (r.error) return { ok: false, error: msg(r.error) };
    const code = r.data as string;
    if (code === 'ok') return { ok: true };
    if (code === 'locked') return { ok: false, error: '틀린 횟수가 많아 잠겼어요. 1시간 뒤에 다시 해 주세요.' };
    return { ok: false, error: '아이디 또는 힌트가 맞지 않아요.' };
  } catch (e) {
    return { ok: false, error: msg(e) };
  }
}

/** 로그인 없이: 이 기기 + 게스트 계정으로 */
export function playAsGuest() {
  useAuth.setState({ phase: 'ready', username: null, guest: true });
  startSync();
}

export async function logout() {
  savePref({ auto: false });
  await stopSync(true);
  try {
    await supabase?.auth.signOut({ scope: 'local' });
  } catch {
    /* 무시 */
  }
  useAuth.setState({ phase: 'login', username: null, guest: false });
}
