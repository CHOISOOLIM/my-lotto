-- 토큰 교체 감지용 (Vercel 환경변수 토큰의 해시)
alter table public.threads_auth add column if not exists seed_hash text;
alter table public.instagram_auth add column if not exists seed_hash text;

-- 매일 토큰 점검 결과
create table if not exists public.social_health (
  platform text primary key,
  ok boolean not null,
  detail text,
  checked_at timestamptz not null default now()
);
alter table public.social_health enable row level security;
revoke all on public.social_health from anon, authenticated;
