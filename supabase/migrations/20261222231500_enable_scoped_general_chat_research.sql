-- Separate research usage from ordinary chat. No funds granted, no model invoked.
alter table public.ai_credit_test_rules drop constraint ai_credit_test_rules_feature_check;
alter table public.ai_credit_test_rules add constraint ai_credit_test_rules_feature_check check (feature in ('chat_reply','chat_draft','chat_summary','owner_assistant','image','chat_research'));
insert into public.ai_credit_test_rules(feature,multiplier,thb_per_usd,enabled)
select 'chat_research',multiplier,thb_per_usd,enabled from public.ai_credit_test_rules where feature='chat_reply'
on conflict(feature) do nothing;
