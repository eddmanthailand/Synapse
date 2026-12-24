-- Durable request state independent of AI/human control. No trigger changes state on AI toggle.
create table if not exists public.chat_test_quote_requests(
 owner_id uuid not null references auth.users(id) on delete cascade,
 channel text not null check(channel in ('web','line')),
 conversation_key text not null,
 source_id text not null,
 body text not null check(length(body) between 1 and 10000),
 requested_at timestamptz not null default now(),
 status text not null default 'pending' check(status in ('pending','resolved','cancelled')),
 closed_at timestamptz,
 primary key(owner_id,channel,conversation_key,source_id),
 check((status='pending' and closed_at is null) or (status<>'pending' and closed_at is not null))
);
alter table public.chat_test_quote_requests enable row level security;
revoke all on public.chat_test_quote_requests from public,anon,authenticated;
grant select,insert,update on public.chat_test_quote_requests to service_role;
create index if not exists chat_test_quote_pending_idx on public.chat_test_quote_requests(owner_id,channel,conversation_key,requested_at desc) where status='pending';
