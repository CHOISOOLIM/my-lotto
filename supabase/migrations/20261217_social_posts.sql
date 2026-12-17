-- 일요일·수요일 SNS 자동 게시 기록 (같은 회차 중복 게시 방지)
create table if not exists public.social_posts (
  platform text not null,
  kind text not null,
  ref integer not null,
  post_id text,
  posted_at timestamptz not null default now(),
  primary key (platform, kind, ref)
);
alter table public.social_posts enable row level security;
revoke all on public.social_posts from anon, authenticated;
