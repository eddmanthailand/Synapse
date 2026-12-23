-- Preserve all existing chat rows and access policies.
alter table public.platform_ai_model_settings
  drop constraint platform_ai_model_settings_profile_check,
  add constraint platform_ai_model_settings_profile_check
  check(profile in ('owner_ai_admin','super_admin_ai_admin','owner_image_generation','super_admin_image_generation'));
