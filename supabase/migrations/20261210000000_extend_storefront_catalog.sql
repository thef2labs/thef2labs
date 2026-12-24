-- Forward-only catalog additions for the F2 Labs storefront.
-- Keep the original catalog migration immutable so existing installs remain reproducible.

alter table public.products
  add column compare_at_price_paise integer,
  add column personalization_surcharge_paise integer not null default 0,
  add column structured_details jsonb not null default '{}'::jsonb;

alter table public.products
  add constraint products_compare_at_price_valid
    check (compare_at_price_paise is null or compare_at_price_paise > base_price_paise),
  add constraint products_personalization_surcharge_nonnegative
    check (personalization_surcharge_paise >= 0),
  add constraint products_structured_details_object
    check (jsonb_typeof(structured_details) = 'object');

create table public.storefront_banners (
  id uuid primary key default gen_random_uuid(),
  placement text not null,
  collection_id uuid references public.collections(id) on delete cascade,
  title text not null,
  description text not null default '',
  storage_path text,
  placeholder_label text,
  alt_text text not null,
  display_order integer not null default 0,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint storefront_banners_placement_valid
    check (placement in ('home_hero', 'home_promo', 'collection')),
  constraint storefront_banners_collection_placement
    check ((placement = 'collection') = (collection_id is not null)),
  constraint storefront_banners_image_source
    check ((storage_path is not null and placeholder_label is null)
       or (storage_path is null and placeholder_label is not null)),
  constraint storefront_banners_alt_not_empty check (length(trim(alt_text)) > 0),
  constraint storefront_banners_placeholder_not_empty
    check (placeholder_label is null or length(trim(placeholder_label)) > 0)
);

create table public.product_variant_media (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.product_variants(id) on delete cascade,
  storage_path text,
  placeholder_label text,
  alt_text text not null,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  constraint product_variant_media_source
    check ((storage_path is not null and placeholder_label is null)
       or (storage_path is null and placeholder_label is not null)),
  constraint product_variant_media_alt_not_empty check (length(trim(alt_text)) > 0),
  constraint product_variant_media_order_unique unique (variant_id, display_order)
);

create index storefront_banners_active_order_idx
  on public.storefront_banners (placement, is_active, display_order);
create unique index storefront_banners_collection_order_unique
  on public.storefront_banners (collection_id, display_order)
  where placement = 'collection';
create unique index storefront_banners_global_order_unique
  on public.storefront_banners (placement, display_order)
  where placement <> 'collection';
create index product_variant_media_variant_order_idx
  on public.product_variant_media (variant_id, display_order);

create trigger storefront_banners_touch_updated_at
before update on public.storefront_banners
for each row execute function public.touch_updated_at();

alter table public.storefront_banners enable row level security;
alter table public.product_variant_media enable row level security;
