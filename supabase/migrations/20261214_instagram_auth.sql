-- Instagram 자동 게시용 토큰 보관 테이블 (threads_auth와 같은 구조, 서버 전용)
create table if not exists public.instagram_auth (
  id int primary key default 1 check (id = 1),
  access_token text not null,
  refreshed_at timestamptz not null default now(),
  expires_at timestamptz,
  ig_user_id text,
  last_posted_draw int,
  last_posted_at timestamptz,
  last_post_id text
);

alter table public.instagram_auth enable row level security;
revoke all on public.instagram_auth from anon, authenticated;
