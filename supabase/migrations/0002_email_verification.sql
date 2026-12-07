-- Email verification tokens (SMTP flow). Only the SHA-256 hash of a token is stored.
create table if not exists public.email_verifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists email_verifications_user_idx on public.email_verifications(user_id, created_at desc);
alter table public.email_verifications enable row level security; -- no policies: service role only
grant all on public.email_verifications to service_role;
