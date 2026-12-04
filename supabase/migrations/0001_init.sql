-- Digital Heroes Print platform - schema
-- Run via `npm run db:setup` (scripts/setup.mjs) or paste into the Supabase SQL editor.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  company text,
  phone text,
  role text not null default 'customer' check (role in ('customer','admin')),
  default_address jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- ---------------------------------------------------------------- catalogue
-- One flexible, parameter-driven product per range: sizes, materials, options and
-- price rules live in `config` (jsonb) instead of one SKU per variant.
create table if not exists public.divisions (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  tagline text,
  accent text default '#6ea57f',
  sort int not null default 0,
  active boolean not null default true
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  division_id uuid not null references public.divisions(id) on delete cascade,
  slug text unique not null,
  name text not null,
  description text,
  config jsonb not null,
  sort int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.templates (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  name text not null,
  design jsonb not null,
  sort int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- designs & orders
create table if not exists public.designs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id),
  name text not null default 'Untitled design',
  source text not null default 'designer' check (source in ('designer','upload')),
  design jsonb,
  config jsonb,
  artwork_path text,
  artwork_name text,
  csv_path text,
  csv_rows int,
  thumb_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create sequence if not exists public.order_seq start 1001;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  ref text unique not null default ('DH-' || nextval('public.order_seq')),
  user_id uuid not null references public.profiles(id),
  product_id uuid not null references public.products(id),
  design_id uuid references public.designs(id) on delete set null,
  status text not null default 'quote' check (status in ('quote','order','artwork','proof','production','completed')),
  config jsonb not null,
  quantity int not null check (quantity > 0),
  pricing jsonb not null,
  subtotal_cents int not null,
  shipping_cents int not null default 0,
  vat_cents int not null,
  total_cents int not null,
  currency text not null default 'gbp',
  shipping_address jsonb,
  contact jsonb,
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','paid','refunded')),
  payment_ref text,
  paid_at timestamptz,
  source text not null default 'designer' check (source in ('designer','upload')),
  design_snapshot jsonb,
  artwork_path text,
  artwork_name text,
  csv_path text,
  csv_rows int,
  reorder_of uuid references public.orders(id) on delete set null,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists orders_user_idx on public.orders(user_id);
create index if not exists orders_status_idx on public.orders(status);
create index if not exists orders_created_idx on public.orders(created_at desc);

-- every proof revision is a row: v1, v2 ...
create table if not exists public.proofs (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  version int not null,
  preview_path text,
  design_snapshot jsonb,
  artwork_path text,
  status text not null default 'pending' check (status in ('pending','approved','changes_requested','superseded')),
  change_note text,
  created_by uuid references public.profiles(id),
  approved_by uuid references public.profiles(id),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (order_id, version)
);

-- audit trail: status changes, approvals, change requests, downloads
create table if not exists public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  actor_id uuid references public.profiles(id),
  actor_role text,
  kind text not null,
  from_status text,
  to_status text,
  proof_version int,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists order_events_order_idx on public.order_events(order_id, created_at);

-- production files (admin only): OrderID_ProductType_Date_Output/...
create table if not exists public.print_files (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  kind text not null check (kind in ('pdf','png','csv_zip','csv_pdf','artwork')),
  name text not null,
  path text not null,
  bytes int,
  proof_version int,
  created_at timestamptz not null default now()
);

-- email outbox (sent through Resend when configured, always logged)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  order_id uuid references public.orders(id) on delete cascade,
  to_email text,
  kind text,
  subject text not null,
  body text not null,
  sent boolean not null default false,
  error text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- RLS
-- Customer-facing reads use the user-scoped client, so RLS is the hard boundary
-- between customers. Writes and admin work go through server routes (service role).
alter table public.profiles enable row level security;
alter table public.divisions enable row level security;
alter table public.products enable row level security;
alter table public.templates enable row level security;
alter table public.designs enable row level security;
alter table public.orders enable row level security;
alter table public.proofs enable row level security;
alter table public.order_events enable row level security;
alter table public.print_files enable row level security;
alter table public.notifications enable row level security;

drop policy if exists profiles_self on public.profiles;
create policy profiles_self on public.profiles for select using (id = auth.uid() or public.is_admin());

drop policy if exists divisions_read on public.divisions;
create policy divisions_read on public.divisions for select using (active or public.is_admin());
drop policy if exists products_read on public.products;
create policy products_read on public.products for select using (active or public.is_admin());
drop policy if exists templates_read on public.templates;
create policy templates_read on public.templates for select using (active or public.is_admin());

drop policy if exists designs_own on public.designs;
create policy designs_own on public.designs for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists orders_own on public.orders;
create policy orders_own on public.orders for select using (user_id = auth.uid() or public.is_admin());

drop policy if exists proofs_own on public.proofs;
create policy proofs_own on public.proofs for select using (
  exists (select 1 from public.orders o where o.id = order_id and (o.user_id = auth.uid() or public.is_admin())));

drop policy if exists events_own on public.order_events;
create policy events_own on public.order_events for select using (
  exists (select 1 from public.orders o where o.id = order_id and (o.user_id = auth.uid() or public.is_admin())));

drop policy if exists notifications_own on public.notifications;
create policy notifications_own on public.notifications for select using (user_id = auth.uid() or public.is_admin());

-- print_files: no customer policy at all -> customers can never read production files.
drop policy if exists print_files_admin on public.print_files;
create policy print_files_admin on public.print_files for select using (public.is_admin());

-- ---------------------------------------------------------------- API grants
-- (projects created with "grant API access automatically" off need these; RLS above is the real gate)
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant select on public.divisions, public.products, public.templates to anon, authenticated;
grant select on public.profiles, public.orders, public.proofs, public.order_events, public.notifications, public.print_files to authenticated;
grant select, insert, update, delete on public.designs to authenticated;
