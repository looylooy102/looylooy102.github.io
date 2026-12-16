-- ════════════════════════════════════════════════════════════════════════
--  톡피드 — Supabase 무료 티어 스키마  (2026-12-16)
--
--  사용 순서
--   1) supabase.com 에서 무료 프로젝트를 만듭니다.
--   2) 대시보드 → SQL Editor 에서 이 파일 전체를 붙여 넣고 실행합니다.
--   3) Project Settings → API 의 Project URL / anon public key 를
--      talk/store.js 맨 위 CFG.supabaseUrl, CFG.supabaseAnonKey 에 넣고 배포합니다.
--
--  설계 메모
--   · 앱은 익명(anon) 키만 사용합니다. 회원가입·로그인 없음.
--   · anon 은 SELECT 와 INSERT 만 가능하고 UPDATE/DELETE 는 직접 못 합니다.
--     (신고된 글 삭제·제재는 운영자가 Supabase 대시보드에서 처리)
--   · 공감 수 증감은 talk_like_post() 함수로만 가능하며 0 아래로 내려가지 않습니다.
--   · 같은 스키마를 반복 실행해도 안전합니다(idempotent).
-- ════════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;

-- ── 글 ──
create table if not exists public.talk_posts (
  id         uuid primary key default gen_random_uuid(),
  nickname   text not null check (char_length(nickname) between 2 and 12),
  region     text not null check (char_length(region) between 1 and 10),
  topic      text not null check (topic in ('일상', '고민', '동네', '취미', '부업')),
  text       text not null check (char_length(text) between 2 and 500),
  likes      integer not null default 0 check (likes >= 0),
  created_at timestamptz not null default now()
);
create index if not exists talk_posts_created_at_idx on public.talk_posts (created_at desc);

-- ── 댓글 ──
create table if not exists public.talk_comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.talk_posts(id) on delete cascade,
  nickname   text not null check (char_length(nickname) between 2 and 12),
  region     text not null check (char_length(region) between 1 and 10),
  text       text not null check (char_length(text) between 2 and 200),
  created_at timestamptz not null default now()
);
create index if not exists talk_comments_post_id_idx on public.talk_comments (post_id, created_at);

-- ── 권한 (anon: 읽기 + 쓰기만) ──
grant select, insert on public.talk_posts to anon;
grant select, insert on public.talk_comments to anon;
revoke update, delete on public.talk_posts from anon;
revoke update, delete on public.talk_comments from anon;

-- ── 행 수준 보안(RLS) ──
alter table public.talk_posts enable row level security;
alter table public.talk_comments enable row level security;

drop policy if exists "talk_posts_select" on public.talk_posts;
create policy "talk_posts_select" on public.talk_posts
  for select to anon using (true);

drop policy if exists "talk_posts_insert" on public.talk_posts;
create policy "talk_posts_insert" on public.talk_posts
  for insert to anon
  with check (
    char_length(nickname) between 2 and 12
    and char_length(region) between 1 and 10
    and topic in ('일상', '고민', '동네', '취미', '부업')
    and char_length(text) between 2 and 500
    and likes = 0
  );

drop policy if exists "talk_comments_select" on public.talk_comments;
create policy "talk_comments_select" on public.talk_comments
  for select to anon using (true);

drop policy if exists "talk_comments_insert" on public.talk_comments;
create policy "talk_comments_insert" on public.talk_comments
  for insert to anon
  with check (
    char_length(nickname) between 2 and 12
    and char_length(region) between 1 and 10
    and char_length(text) between 2 and 200
  );

-- ── 공감 수 증감 함수 (0 이상 유지) ──
create or replace function public.talk_like_post(p_post_id uuid, p_delta integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_likes integer;
begin
  if p_delta not in (-1, 1) then
    raise exception 'invalid delta';
  end if;
  update public.talk_posts
     set likes = greatest(0, likes + p_delta)
   where id = p_post_id
  returning likes into v_likes;
  return coalesce(v_likes, 0);
end;
$$;

revoke all on function public.talk_like_post(uuid, integer) from public;
grant execute on function public.talk_like_post(uuid, integer) to anon;

-- ── (선택) 실시간 구독을 나중에 붙일 때 사용 ──
-- alter publication supabase_realtime add table public.talk_posts;
-- alter publication supabase_realtime add table public.talk_comments;

-- ── (선택) 운영 팁 ──
-- · 신고된 글 숨기기: 대시보드 Table Editor 에서 해당 행 삭제(댓글은 함께 삭제됨)
-- · 금칙어 필터는 앱(talk/store.js)에서 1차로 막고, 우회 표기는 신고·운영자 검토로 보완
-- · 7일간 요청이 없으면 무료 프로젝트가 일시정지되니 주기적으로 방문해 주세요
