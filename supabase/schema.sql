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
