-- DRAFT ONLY: disabled by default; no schema changes permitted until review.
-- Uses the same wallet/lock as text and image. No extra credits, no provider call.
begin;
alter table public.ai_credit_test_rules drop constraint ai_credit_test_rules_feature_check,
 add constraint ai_credit_test_rules_feature_check check(feature in ('chat_reply','chat_draft','chat_summary','owner_assistant','image','owner_voice'));
insert into public.ai_credit_test_rules(feature,multiplier,thb_per_usd,enabled)
 select 'owner_voice',1.5,thb_per_usd,false from public.ai_credit_test_rules where feature='owner_assistant'
 on conflict(feature) do nothing;
create table public.owner_voice_sessions (
 owner_id uuid not null,
 actor_id uuid not null references auth.users(id),
 request_id uuid not null,
 created_at timestamptz not null default now(),
 deadline timestamptz not null default now()+interval '60 seconds',
 provider_session_id text unique check(length(provider_session_id)<=160),
 state text not null default 'reserved' check(state in ('reserved','connected','review','settled','released')),
 rate_snapshot jsonb not null,
 max_usd numeric(12,6) not null check(max_usd>0 and max_usd<=0.05),
 highest_estimate numeric(24,12) check(highest_estimate>=0),
 closed_reason text check(length(closed_reason)<=100),
 primary key(owner_id,request_id),
 foreign key(owner_id,request_id) references public.ai_credit_test_usage(owner_id,request_id),
 check(owner_id=actor_id)
);
create unique index owner_voice_single_session on public.owner_voice_sessions(owner_id,actor_id) where state in ('reserved','connected','review');
alter table public.owner_voice_sessions enable row level security;
revoke all on public.owner_voice_sessions from public,anon,authenticated;
grant select,insert,update on public.owner_voice_sessions to service_role;
-- Hard-disabled until exact pricing, provider attribution and reconciliation are independently verified.
-- This guard must not be removed solely to make a demo work.
create function public.reserve_owner_voice(p_owner uuid,p_actor uuid,p_request uuid)
 returns text language plpgsql security invoker set search_path='' as $$
 begin
  if p_owner is null or p_actor is distinct from p_owner or p_request is null then return 'invalid'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('ai-credit-test:'||p_owner::text,0));
  return 'metering_not_verified';
 end $$;
revoke all on function public.reserve_owner_voice(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.reserve_owner_voice(uuid,uuid,uuid) to service_role;
-- Settlement may reuse settle_ai_credit_test only AFTER provider-confirmed actual cost,
-- verified unique generation identifier and full usage counts are available.
-- Missing evidence -> review, never invented zero or estimate charged as actual.
commit;