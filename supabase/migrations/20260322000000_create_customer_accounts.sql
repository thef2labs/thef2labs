-- Customer-owned profile and saved delivery data. Public registration never
-- assigns an administrator role; administrator access is provisioned separately.
create table public.customer_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint customer_profiles_name_length check (length(full_name) <= 120),
  constraint customer_profiles_phone_length check (phone is null or length(phone) <= 32)
);

create table public.saved_delivery_details (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  label text not null default 'Home',
  recipient_name text not null,
  phone text not null,
  address_line_1 text not null,
  address_line_2 text,
  city text not null,
  region text not null,
  postal_code text not null,
  country_code text not null default 'IN',
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint saved_delivery_label_length check (length(trim(label)) between 1 and 60),
  constraint saved_delivery_recipient_length check (length(trim(recipient_name)) between 1 and 120),
  constraint saved_delivery_phone_length check (length(trim(phone)) between 1 and 32),
  constraint saved_delivery_address1_length check (length(trim(address_line_1)) between 1 and 200),
  constraint saved_delivery_address2_length check (address_line_2 is null or length(address_line_2) <= 200),
  constraint saved_delivery_city_length check (length(trim(city)) between 1 and 100),
  constraint saved_delivery_region_length check (length(trim(region)) between 1 and 100),
  constraint saved_delivery_postal_length check (length(trim(postal_code)) between 1 and 20),
  constraint saved_delivery_country_code check (country_code ~ '^[A-Z]{2}$')
);

create index saved_delivery_details_owner_idx
  on public.saved_delivery_details (user_id, created_at desc);
create unique index saved_delivery_details_one_default_idx
  on public.saved_delivery_details (user_id) where is_default;

create trigger customer_profiles_touch_updated_at
before update on public.customer_profiles
for each row execute function public.touch_updated_at();

create trigger saved_delivery_details_touch_updated_at
before update on public.saved_delivery_details
for each row execute function public.touch_updated_at();

alter table public.customer_profiles enable row level security;
alter table public.saved_delivery_details enable row level security;

create policy customer_profiles_select_own
  on public.customer_profiles for select to authenticated
  using (user_id = (select auth.uid()));
create policy customer_profiles_insert_own
  on public.customer_profiles for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy customer_profiles_update_own
  on public.customer_profiles for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy customer_profiles_delete_own
  on public.customer_profiles for delete to authenticated
  using (user_id = (select auth.uid()));

create policy saved_delivery_details_select_own
  on public.saved_delivery_details for select to authenticated
  using (user_id = (select auth.uid()));
create policy saved_delivery_details_insert_own
  on public.saved_delivery_details for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy saved_delivery_details_update_own
  on public.saved_delivery_details for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy saved_delivery_details_delete_own
  on public.saved_delivery_details for delete to authenticated
  using (user_id = (select auth.uid()));

grant select, insert, update, delete on public.customer_profiles to authenticated;
grant select, insert, update, delete on public.saved_delivery_details to authenticated;
