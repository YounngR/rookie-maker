// @vitest-environment happy-dom
/* 로그인: 가짜 Supabase로 회원가입·로그인·자동 로그인·로그아웃·비밀번호 찾기 확인 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authDb, db, fakeClient, resetFake } from './fakeSupabase';

vi.mock('../src/state/supabase', async () => {
  const { fakeClient: c } = await import('./fakeSupabase');
  return {
    supabase: c,
    ensureUser: async () => {
      const s = await c.auth.getSession();
      if (s.data.session) return s.data.session.user.id;
      return (await c.auth.signInAnonymously()).data.user?.id;
    },
  };
});
void fakeClient;

async function fresh() {
  vi.resetModules();
  const auth = await import('../src/state/auth');
  const sync = await import('../src/state/sync');
  const { useAccount } = await import('../src/store/accountStore');
  const { useGame } = await import('../src/store/gameStore');
  return { auth, sync, useAccount, useGame };
}
const settle = () => new Promise((r) => setTimeout(r, 50));

beforeEach(() => {
  localStorage.clear();
  resetFake();
});

describe('로그인', () => {
  it('처음 열면 로그인 화면, 게스트로 하면 익명 계정으로 저장', async () => {
    const { auth, sync } = await fresh();
    await auth.bootAuth();
    expect(auth.useAuth.getState().phase).toBe('login');
    auth.playAsGuest();
    await sync.syncInternals.init();
    expect(authDb.session?.anon).toBe(true);
    expect(db.profiles.length).toBe(1);
  });

  it('게스트로 하던 데이터는 회원가입하면 같은 계정에 그대로 남는다', async () => {
    const { auth, sync, useAccount } = await fresh();
    await auth.bootAuth();
    auth.playAsGuest();
    await sync.syncInternals.init();
    const guestId = authDb.session?.id;
    useAccount.getState().addGold(123);
    await sync.syncInternals.flush();
    const r = await auth.signup('rookie01', 'secret1', '홍길동', true);
    expect(r).toEqual({ ok: true });
    await settle();
    expect(authDb.session?.id).toBe(guestId);
    expect(authDb.session?.email).toBe('rookie01@users.rookie-maker.app');
    expect(useAccount.getState().gold).toBe(1623);
    expect(auth.useAuth.getState().username).toBe('rookie01');
  });

  it('이미 있는 아이디로는 가입 못 한다', async () => {
    const { auth } = await fresh();
    await auth.bootAuth();
    expect((await auth.signup('dupe', 'secret1', '이름', false)).ok).toBe(true);
    await auth.logout();
    const r = await auth.signup('dupe', 'secret2', '이름', false);
    expect(r.ok).toBe(false);
    expect(r.error).toContain('이미 있는 아이디');
  });

  it('다른 기기에서 로그인하면 그 계정 데이터를 불러온다', async () => {
    let m = await fresh();
    await m.auth.bootAuth();
    await m.auth.signup('player1', 'pw1234', '김철수', false);
    await m.sync.syncInternals.init();
    m.useAccount.getState().addGold(500);
    await m.sync.syncInternals.flush();
    expect(db.profiles.find((p) => p.gold === 2000)).toBeTruthy();
    /* 새 기기: 로컬은 비어 있음 */
    localStorage.clear();
    authDb.session = null;
    m = await fresh();
    await m.auth.bootAuth();
    expect(m.useAccount.getState().gold).toBe(1500);
    const r = await m.auth.login('player1', 'pw1234', false);
    expect(r.ok).toBe(true);
    await m.sync.syncInternals.init();
    await settle();
    expect(m.useAccount.getState().gold).toBe(2000);
  });

  it('틀린 비밀번호는 거절', async () => {
    const { auth } = await fresh();
    await auth.bootAuth();
    await auth.signup('player2', 'right1', '이름', false);
    await auth.logout();
    const r = await auth.login('player2', 'wrong1', false);
    expect(r.ok).toBe(false);
    expect(r.error).toContain('맞지 않아요');
  });

  it('자동 로그인을 켜면 다음 접속 때 바로 메인, 끄면 로그인 화면', async () => {
    let m = await fresh();
    await m.auth.bootAuth();
    await m.auth.signup('automan', 'secret1', '이름', true);
    m = await fresh();
    await m.auth.bootAuth();
    expect(m.auth.useAuth.getState()).toMatchObject({ phase: 'ready', username: 'automan' });
    await m.auth.logout();
    await m.auth.login('automan', 'secret1', false);
    m = await fresh();
    await m.auth.bootAuth();
    expect(m.auth.useAuth.getState().phase).toBe('login');
    expect(m.auth.loginPref().lastId).toBe('automan');
  });

  it('로그아웃하면 이 기기의 게임 데이터를 지우고 로그인 화면으로', async () => {
    const { auth, sync, useAccount } = await fresh();
    await auth.bootAuth();
    await auth.signup('bye01', 'secret1', '이름', false);
    await sync.syncInternals.init();
    useAccount.getState().addGold(77);
    await auth.logout();
    expect(auth.useAuth.getState().phase).toBe('login');
    expect(useAccount.getState().gold).toBe(1500);
    expect(db.profiles.find((p) => p.gold === 1577)).toBeTruthy();
  });

  it('비밀번호 찾기: 아이디 + 힌트(이름)가 맞으면 새 비밀번호로 바뀐다', async () => {
    const { auth } = await fresh();
    await auth.bootAuth();
    await auth.signup('lost01', 'oldpw1', '홍길동', false);
    await auth.logout();
    expect((await auth.resetPassword('lost01', '아무개', 'newpw1')).ok).toBe(false);
    expect((await auth.resetPassword('lost01', '홍길동', 'newpw1')).ok).toBe(true);
    expect((await auth.login('lost01', 'oldpw1', false)).ok).toBe(false);
    expect((await auth.login('lost01', 'newpw1', false)).ok).toBe(true);
  });
});
