create table public.collections (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null default '',
  display_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint collections_slug_not_empty check (length(trim(slug)) > 0),
  constraint collections_name_not_empty check (length(trim(name)) > 0)
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.collections (id) on delete restrict,
  slug text not null unique,
  name text not null,
  summary text not null default '',
  description text not null default '',
  base_price_paise integer not null check (base_price_paise > 0),
  personalization_max_length smallint,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint products_slug_not_empty check (length(trim(slug)) > 0),
  constraint products_name_not_empty check (length(trim(name)) > 0),
  constraint products_personalization_limit check (
    personalization_max_length is null
    or personalization_max_length between 1 and 200
  )
);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  sku text not null unique,
  option_values jsonb not null default '{}'::jsonb,
  price_adjustment_paise integer not null default 0
    check (price_adjustment_paise >= 0),
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint product_variants_sku_not_empty check (length(trim(sku)) > 0),
  constraint product_variants_options_object check (
    jsonb_typeof(option_values) = 'object'
    and option_values <> '{}'::jsonb
  ),
  constraint product_variants_product_options_unique
    unique (product_id, option_values)
);

create table public.product_media (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  storage_path text,
  placeholder_label text,
  alt_text text not null,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  constraint product_media_has_source check (
    (storage_path is not null and length(trim(storage_path)) > 0
      and placeholder_label is null)
    or
    (storage_path is null and placeholder_label is not null
      and length(trim(placeholder_label)) > 0)
  ),
  constraint product_media_alt_text_not_empty check (length(trim(alt_text)) > 0),
  constraint product_media_product_order_unique unique (product_id, display_order)
);

create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  inquiry_type text not null
    check (inquiry_type in ('contact', 'bulk_order')),
  name text not null,
  email text not null,
  organization text,
  phone text,
  message text not null,
  status text not null default 'new'
    check (status in ('new', 'in_progress', 'responded', 'closed')),
  created_at timestamptz not null default now(),
  constraint inquiries_name_not_empty check (length(trim(name)) > 0),
  constraint inquiries_email_not_empty check (length(trim(email)) > 0),
  constraint inquiries_message_not_empty check (length(trim(message)) > 0)
);

create index products_collection_active_order_idx
  on public.products (collection_id, is_active, name);
create index product_variants_product_active_idx
  on public.product_variants (product_id, is_active);
create index product_media_product_order_idx
  on public.product_media (product_id, display_order);
create index inquiries_status_created_idx
  on public.inquiries (status, created_at desc);

create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger collections_touch_updated_at
before update on public.collections
for each row execute function public.touch_updated_at();

create trigger products_touch_updated_at
before update on public.products
for each row execute function public.touch_updated_at();

alter table public.collections enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_media enable row level security;
alter table public.inquiries enable row level security;
