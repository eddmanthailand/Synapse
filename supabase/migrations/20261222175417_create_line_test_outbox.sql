-- Persist outbound test messages before calling LINE so retries reuse the same key.
create table public.line_test_outbox (
  owner_id uuid not null references auth.users(id) on delete cascade,
  destination text not null check (destination ~ '^U[0-9a-f]{32}$'),
  line_user_id text not null check (line_user_id ~ '^U[0-9a-f]{32}$'),
  request_id uuid not null,
  body text not null check (length(body) between 1 and 5000),
  status text not null default 'pending' check (status in ('pending','accepted','failed','unknown')),
  line_request_id text,
  line_message_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (owner_id, destination, request_id)
);
create index line_test_outbox_owner_time_idx on public.line_test_outbox (owner_id, created_at desc);
alter table public.line_test_outbox enable row level security;
revoke all on public.line_test_outbox from public, anon, authenticated;
grant select on public.line_test_outbox to authenticated;
grant select, insert, update on public.line_test_outbox to service_role;
create policy "Owner reads own LINE test outbox" on public.line_test_outbox
  for select to authenticated using ((select auth.uid()) = owner_id);
