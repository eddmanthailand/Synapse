-- First-owner integration sandbox: intentionally separate from mockup and production customers.
create table public.line_test_inbox (
  owner_id uuid not null references auth.users(id) on delete cascade,
  destination text not null check (destination ~ '^U[0-9a-f]{32}$'),
  line_user_id text not null check (line_user_id ~ '^U[0-9a-f]{32}$'),
  line_message_id text not null check (length(line_message_id) between 1 and 128),
  webhook_event_id text not null check (length(webhook_event_id) between 1 and 128),
  message_type text not null check (length(message_type) between 1 and 50),
  body text check (length(body) <= 10000),
  occurred_at timestamptz not null,
  received_at timestamptz not null default now(),
  primary key (owner_id, destination, line_message_id),
  check (message_type <> 'unsent' or body is null)
);
create index line_test_inbox_owner_time_idx on public.line_test_inbox (owner_id, occurred_at desc);
alter table public.line_test_inbox enable row level security;
revoke all on public.line_test_inbox from public, anon, authenticated;
grant select on public.line_test_inbox to authenticated;
grant select, insert, update on public.line_test_inbox to service_role;
create policy "Owner reads own LINE test inbox" on public.line_test_inbox
  for select to authenticated using ((select auth.uid()) = owner_id);
-- Only the server accepts signed webhook events; no client insert/update/delete policy.
