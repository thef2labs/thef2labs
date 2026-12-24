alter table public.inquiries drop constraint inquiries_inquiry_type_check;
alter table public.inquiries
  add constraint inquiries_inquiry_type_check check (inquiry_type in ('contact', 'custom_print', 'bulk_order')),
  add column subject text not null default 'General inquiry',
  add column use_case text,
  add column quantity integer,
  add column requested_date date,
  add column submission_key uuid not null default gen_random_uuid(),
  add constraint inquiries_submission_unique unique(submission_key),
  add constraint inquiries_subject_length check (length(btrim(subject)) between 1 and 160),
  add constraint inquiries_name_length check (length(btrim(name)) between 1 and 120),
  add constraint inquiries_email_length check (length(email) <= 320 and email = lower(btrim(email)) and position('@' in email) > 1),
  add constraint inquiries_message_length check (length(btrim(message)) between 1 and 10000),
  add constraint inquiries_organization_length check (organization is null or length(organization) <= 160),
  add constraint inquiries_phone_length check (phone is null or length(phone) <= 32),
  add constraint inquiries_use_case_length check (use_case is null or length(btrim(use_case)) between 1 and 120),
  add constraint inquiries_quantity_positive check (quantity is null or quantity between 1 and 100000),
  add constraint inquiries_bulk_brief check (inquiry_type <> 'bulk_order' or
    (quantity is not null and use_case is not null and organization is not null and length(btrim(organization)) > 0));

create table public.newsletter_subscriptions (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(btrim(email)) and length(email) between 3 and 320 and position('@' in email) > 1),
  consent boolean not null check (consent),
  consent_version text not null check (length(btrim(consent_version)) between 1 and 100),
  consented_at timestamptz not null default now(),
  source text not null check (length(btrim(source)) between 1 and 100),
  status text not null default 'subscribed' check (status in ('subscribed', 'unsubscribed')),
  submission_key uuid not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.newsletter_subscriptions enable row level security;
create trigger newsletter_touch_updated_at before update on public.newsletter_subscriptions
  for each row execute function public.touch_updated_at();
revoke all on public.inquiries, public.newsletter_subscriptions from public, anon, authenticated;
grant select, insert, update on public.inquiries, public.newsletter_subscriptions to service_role;
