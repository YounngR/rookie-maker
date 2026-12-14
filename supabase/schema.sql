-- 루키 메이커 서버 저장 (Supabase SQL Editor에 통째로 붙여 넣고 Run)
-- 여러 번 실행해도 안전하게 작성됨. 모든 테이블은 RLS로 "내 데이터만" 읽고 쓴다.

-- 계정: 골드, 설정(진행 옵션 + 입소 준비 중인 선수)
create table if not exists public.profiles (
  user_id    uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  gold       integer not null default 0 check (gold >= 0),
  settings   jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 세이브: 진행 중인 육성(이어하기용 체크포인트), 도감
create table if not exists public.saves (
  user_id    uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  run        jsonb,
  codex      jsonb not null default '{}'::jsonb,
  version    integer not null default 3,
  updated_at timestamptz not null default now()
);

-- 선수 카드 (온라인 대전에서 조회 예정)
create table if not exists public.player_cards (
  id         text not null,
  user_id    uuid not null references auth.users(id) on delete cascade default auth.uid(),
  data       jsonb not null,
  grade      text not null check (grade in ('N','R','SR','SSR','UR')),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists player_cards_grade_idx on public.player_cards (grade);

-- 매니저 카드
create table if not exists public.manager_cards (
  id         text not null,
  user_id    uuid not null references auth.users(id) on delete cascade default auth.uid(),
  manager    text not null,
  grade      text not null check (grade in ('N','R','SR','SSR','UR')),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- RLS: 로그인한 사람(익명 포함)은 user_id = auth.uid() 인 행만
alter table public.profiles      enable row level security;
alter table public.saves         enable row level security;
alter table public.player_cards  enable row level security;
alter table public.manager_cards enable row level security;

drop policy if exists "own rows" on public.profiles;
drop policy if exists "own rows" on public.saves;
drop policy if exists "own rows" on public.player_cards;
drop policy if exists "own rows" on public.manager_cards;

create policy "own rows" on public.profiles      for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on public.saves         for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on public.player_cards  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on public.manager_cards for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.profiles, public.saves, public.player_cards, public.manager_cards to authenticated;
-- 일시 정지 방지용 조회(keepalive)가 공개 키로 profiles를 조회할 수 있게. RLS 때문에 행은 하나도 안 보인다
grant select on public.profiles to anon;

-- =====================================================================
-- 로그인 (아이디·비밀번호·비밀번호 힌트)
-- 아이디는 "아이디@users.rookie-maker.app" 이메일로 Supabase Auth에 저장된다 (메일은 보내지 않음)
-- 비밀번호와 힌트는 해시로만 저장한다. 비밀번호 찾기는 "아이디 + 힌트가 맞으면 새 비밀번호로 바꾸기"
-- =====================================================================
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.account_hints (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  username     text not null unique,
  hint_hash    text not null,
  fail_count   integer not null default 0,
  locked_until timestamptz
);
-- RLS만 켜고 정책은 두지 않는다 = 브라우저에서 직접 읽기·쓰기 불가, 아래 함수로만
alter table public.account_hints enable row level security;

-- 아이디 중복 확인
create or replace function public.username_available(p_username text)
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from auth.users where email = lower(trim(p_username)) || '@users.rookie-maker.app');
$$;

-- 가입 직후: 내 힌트(이름) 저장
create or replace function public.set_my_hint(p_hint text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_email text;
begin
  select email into v_email from auth.users where id = auth.uid();
  if v_email is null or v_email not like '%@users.rookie-maker.app' then
    raise exception '게임 계정이 아니에요';
  end if;
  if length(trim(coalesce(p_hint, ''))) = 0 then raise exception '힌트가 비어 있어요'; end if;
  insert into public.account_hints (user_id, username, hint_hash)
  values (auth.uid(), split_part(v_email, '@', 1), extensions.crypt(lower(trim(p_hint)), extensions.gen_salt('bf')))
  on conflict (user_id) do update
    set username = excluded.username, hint_hash = excluded.hint_hash, fail_count = 0, locked_until = null;
end;
$$;

-- 비밀번호 찾기: 힌트가 맞으면 새 비밀번호로. 5번 틀리면 1시간 잠금
-- 돌려주는 값: ok / nomatch / locked / weak
create or replace function public.reset_password_with_hint(p_username text, p_hint text, p_new_password text)
returns text language plpgsql security definer set search_path = '' as $$
declare r public.account_hints;
begin
  if length(coalesce(p_new_password, '')) < 6 then return 'weak'; end if;
  select * into r from public.account_hints where username = lower(trim(p_username)) for update;
  if not found then return 'nomatch'; end if;
  if r.locked_until is not null and r.locked_until > now() then return 'locked'; end if;
  if r.hint_hash <> extensions.crypt(lower(trim(coalesce(p_hint, ''))), r.hint_hash) then
    update public.account_hints
      set fail_count = case when fail_count + 1 >= 5 then 0 else fail_count + 1 end,
          locked_until = case when fail_count + 1 >= 5 then now() + interval '1 hour' else locked_until end
      where user_id = r.user_id;
    return 'nomatch';
  end if;
  update auth.users
    set encrypted_password = extensions.crypt(p_new_password, extensions.gen_salt('bf')), updated_at = now()
    where id = r.user_id;
  update public.account_hints set fail_count = 0, locked_until = null where user_id = r.user_id;
  return 'ok';
end;
$$;

revoke all on function public.username_available(text) from public;
revoke all on function public.set_my_hint(text) from public;
revoke all on function public.reset_password_with_hint(text, text, text) from public;
grant execute on function public.username_available(text) to anon, authenticated;
grant execute on function public.set_my_hint(text) to authenticated;
grant execute on function public.reset_password_with_hint(text, text, text) to anon, authenticated;
