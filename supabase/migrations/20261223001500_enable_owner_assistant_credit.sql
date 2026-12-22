-- First-owner assistant only; never grants funds or sends requests.
insert into public.ai_credit_test_rules(feature,multiplier,thb_per_usd,enabled)
select 'owner_assistant',multiplier,thb_per_usd,enabled from public.ai_credit_test_rules where feature='chat_reply'
on conflict(feature) do nothing;
