-- Lets people turn off the email sent for each new message
alter table public.email_preferences add column message_emails boolean not null default true;
