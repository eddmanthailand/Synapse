alter table public.owner_assistant_messages drop constraint if exists owner_assistant_messages_target_path_check;
alter table public.owner_assistant_messages add constraint owner_assistant_messages_target_path_check
  check(target_path in ('/admin/customer-chat-preview','/admin/business-form-preview','/admin/business-catalog-preview','/admin/owner-assistant-mobile','/admin/jobs-preview','/admin/web-chat'));
