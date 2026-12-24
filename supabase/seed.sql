insert into public.collections (
  id,
  slug,
  name,
  description,
  display_order,
  is_active
)
values
  (
    '00000000-0000-4000-8000-000000000001',
    'desk-essentials',
    'Desk essentials',
    'Small details for a more considered workspace.',
    1,
    true
  ),
  (
    '00000000-0000-4000-8000-000000000002',
    'home-rituals',
    'Home rituals',
    'Useful forms for the everyday corners of home.',
    2,
    true
  )
on conflict (id) do update set
  slug = excluded.slug,
  name = excluded.name,
  description = excluded.description,
  display_order = excluded.display_order,
  is_active = excluded.is_active;

insert into public.products (
  id,
  collection_id,
  slug,
  name,
  summary,
  description,
  base_price_paise,
  personalization_max_length,
  is_active
)
values
  (
    '00000000-0000-4000-8000-000000000101',
    '00000000-0000-4000-8000-000000000001',
    'arc-cable-rest',
    'Arc Cable Rest',
    'A small, steady place for the cables you reach for every day.',
    'The Arc Cable Rest keeps a charging lead close without taking over your desk. Its soft curves and weighted footprint make a simple daily reset feel a little easier.',
    44900,
    null,
    true
  ),
  (
    '00000000-0000-4000-8000-000000000102',
    '00000000-0000-4000-8000-000000000002',
    'forma-desk-tray',
    'Forma Desk Tray',
    'A shallow catch-all for the little things that travel with you.',
    'The Forma Desk Tray gives keys, clips, and other small essentials a place to land. A low profile and softened corners keep it at home on a desk or bedside table.',
    89900,
    24,
    true
  )
on conflict (id) do update set
  collection_id = excluded.collection_id,
  slug = excluded.slug,
  name = excluded.name,
  summary = excluded.summary,
  description = excluded.description,
  base_price_paise = excluded.base_price_paise,
  personalization_max_length = excluded.personalization_max_length,
  is_active = excluded.is_active;

insert into public.product_variants (
  id,
  product_id,
  sku,
  option_values,
  price_adjustment_paise,
  stock_quantity,
  is_active
)
values
  (
    '00000000-0000-4000-8000-000000000201',
    '00000000-0000-4000-8000-000000000101',
    'ARC-REST-SAGE',
    '{"color":"sage"}'::jsonb,
    0,
    14,
    true
  ),
  (
    '00000000-0000-4000-8000-000000000202',
    '00000000-0000-4000-8000-000000000101',
    'ARC-REST-CLAY',
    '{"color":"clay"}'::jsonb,
    5000,
    9,
    true
  ),
  (
    '00000000-0000-4000-8000-000000000203',
    '00000000-0000-4000-8000-000000000102',
    'FORMA-TRAY-SAND',
    '{"color":"sand"}'::jsonb,
    0,
    7,
    true
  ),
  (
    '00000000-0000-4000-8000-000000000204',
    '00000000-0000-4000-8000-000000000102',
    'FORMA-TRAY-FOREST',
    '{"color":"forest"}'::jsonb,
    0,
    0,
    true
  )
on conflict (id) do update set
  product_id = excluded.product_id,
  sku = excluded.sku,
  option_values = excluded.option_values,
  price_adjustment_paise = excluded.price_adjustment_paise,
  stock_quantity = excluded.stock_quantity,
  is_active = excluded.is_active;

insert into public.product_media (
  id,
  product_id,
  storage_path,
  placeholder_label,
  alt_text,
  display_order
)
values
  (
    '00000000-0000-4000-8000-000000000301',
    '00000000-0000-4000-8000-000000000101',
    null,
    'Placeholder illustration: Arc Cable Rest',
    'Placeholder illustration of the Arc Cable Rest in sage.',
    1
  ),
  (
    '00000000-0000-4000-8000-000000000302',
    '00000000-0000-4000-8000-000000000102',
    null,
    'Placeholder illustration: Forma Desk Tray',
    'Placeholder illustration of the Forma Desk Tray in sand.',
    1
  )
on conflict (id) do update set
  product_id = excluded.product_id,
  storage_path = excluded.storage_path,
  placeholder_label = excluded.placeholder_label,
  alt_text = excluded.alt_text,
  display_order = excluded.display_order;

insert into public.inquiries (
  id,
  inquiry_type,
  name,
  email,
  organization,
  message,
  status
)
values
  (
    '00000000-0000-4000-8000-000000000401',
    'contact',
    'Sample Visitor',
    'visitor@example.com',
    null,
    'Sample contact inquiry for local development.',
    'new'
  ),
  (
    '00000000-0000-4000-8000-000000000402',
    'bulk_order',
    'Sample Studio',
    'studio@example.com',
    'Example Workshop',
    'Sample bulk-order inquiry for local development.',
    'new'
  )
on conflict (id) do update set
  inquiry_type = excluded.inquiry_type,
  name = excluded.name,
  email = excluded.email,
  organization = excluded.organization,
  message = excluded.message,
  status = excluded.status;
