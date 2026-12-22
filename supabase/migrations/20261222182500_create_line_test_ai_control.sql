-- First-owner test-only AI control. Existing messages remain Owner messages.
alter table public.line_test_outbox add column author text not null default 'owner' check(author in ('owner','ai'));
create table public.line_test_ai_control (
 owner_id uuid not null references auth.users(id), destination text not null, line_user_id text not null,
 enabled boolean not null default false, waiting boolean not null default false, human_until timestamptz,
 updated_at timestamptz not null default now(), primary key(owner_id,destination,line_user_id)
);
alter table public.line_test_ai_control enable row level security;
revoke all on public.line_test_ai_control from public,anon,authenticated;
grant select on public.line_test_ai_control to authenticated;
grant select,insert,update on public.line_test_ai_control to service_role;
create policy "Owner reads own AI controls" on public.line_test_ai_control for select to authenticated using ((select auth.uid())=owner_id);
-- One-time test authorizations bind a hashed token to an actual inbound row. No public user-supplied messages or destination.
create table public.line_test_ai_run (
 token_hash text primary key check(token_hash ~ '^[0-9a-f]{64}$'),
 owner_id uuid not null, destination text not null, line_message_id text not null,
 expires_at timestamptz not null, claimed_at timestamptz,
 foreign key(owner_id,destination,line_message_id) references public.line_test_inbox(owner_id,destination,line_message_id)
);
alter table public.line_test_ai_run enable row level security;
revoke all on public.line_test_ai_run from public,anon,authenticated;
grant select,update on public.line_test_ai_run to service_role;
-- Read-only service access for explicitly scoped test worker context.
grant select on public.platform_ai_model_settings,public.business_form_template_sandbox,public.business_catalog_template_sandbox to service_role;
alter table public.ai_credit_test_ledger drop constraint ai_credit_test_ledger_kind_check;
alter table public.ai_credit_test_ledger add constraint ai_credit_test_ledger_kind_check check(kind in ('subscription','topup','adjustment','usage','test_allowance'));
alter table public.ai_credit_test_ledger add constraint ai_credit_test_allowance_positive check(kind<>'test_allowance' or amount_microthb>0);
