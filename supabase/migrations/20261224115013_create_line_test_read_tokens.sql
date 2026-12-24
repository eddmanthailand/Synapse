-- Applied to test database on 2026-12-24 with Owner approval. Service role only.
create table if not exists public.line_test_read_tokens (
 owner_id uuid not null,
 destination text not null,
 line_message_id text not null,
 read_token text check (length(read_token) between 1 and 1024),
 marked_at timestamptz,
 primary key(owner_id,destination,line_message_id),
 foreign key(owner_id,destination,line_message_id) references public.line_test_inbox(owner_id,destination,line_message_id) on delete cascade,
 check(read_token is not null or marked_at is not null)
);
alter table public.line_test_read_tokens enable row level security;
revoke all on public.line_test_read_tokens from public, anon, authenticated;
grant select,insert,update,delete on public.line_test_read_tokens to service_role;
