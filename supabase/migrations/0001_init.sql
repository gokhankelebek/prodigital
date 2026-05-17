-- ============================================================
-- audits table — stores every audit run
-- Run via: supabase db push, or paste into SQL editor
-- ============================================================

create extension if not exists "uuid-ossp";

create table if not exists audits (
  id uuid primary key default uuid_generate_v4(),
  email text not null,
  business_name text not null,
  city_hint text,
  status text not null check (status in ('queued','running','complete','failed')),
  payload jsonb,
  report jsonb,
  error text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists audits_email_idx on audits (email);
create index if not exists audits_created_idx on audits (created_at desc);

-- Row Level Security: we read/write via service role only.
-- Public read is gated through the API route, not the client.
alter table audits enable row level security;

-- Optional: allow public read of completed audits by id (for shareable links).
-- Comment this out if you want to require auth.
create policy "public can read completed audits"
  on audits for select
  using (status = 'complete');
