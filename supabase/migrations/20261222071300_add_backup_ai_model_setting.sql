alter table public.platform_ai_model_settings
  alter column model_id drop not null;

alter table public.platform_ai_model_settings
  add column backup_model_id text;

alter table public.platform_ai_model_settings
  add constraint platform_ai_model_backup_differs_from_primary
  check (
    backup_model_id is null
    or (model_id is not null and backup_model_id <> model_id)
  );
