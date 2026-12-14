-- Threads 자동 게시용 토큰 보관 테이블
-- RLS를 켜고 정책을 하나도 만들지 않으므로, 브라우저(anon 키)에서는 읽기·쓰기 모두 불가.
-- 서버의 service role 키만 접근할 수 있다.
create table if not exists public.threads_auth (
  id int primary key default 1 check (id = 1),
  access_token text not null,
  refreshed_at timestamptz not null default now(),
  expires_at timestamptz,
  threads_user_id text,
  last_posted_draw int,
  last_posted_at timestamptz,
  last_post_id text
);

alter table public.threads_auth enable row level security;
revoke all on public.threads_auth from anon, authenticated;
