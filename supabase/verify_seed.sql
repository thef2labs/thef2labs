select
  'collections' as table_name,
  2 as expected_seeded_rows,
  count(*) as actual_seeded_rows
from public.collections
where id in (
  '00000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000002'
)
union all
select
  'products',
  2,
  count(*)
from public.products
where id in (
  '00000000-0000-4000-8000-000000000101',
  '00000000-0000-4000-8000-000000000102'
)
union all
select
  'product_variants',
  4,
  count(*)
from public.product_variants
where id in (
  '00000000-0000-4000-8000-000000000201',
  '00000000-0000-4000-8000-000000000202',
  '00000000-0000-4000-8000-000000000203',
  '00000000-0000-4000-8000-000000000204'
)
union all
select
  'product_media',
  2,
  count(*)
from public.product_media
where id in (
  '00000000-0000-4000-8000-000000000301',
  '00000000-0000-4000-8000-000000000302'
)
union all
select
  'inquiries',
  2,
  count(*)
from public.inquiries
where id in (
  '00000000-0000-4000-8000-000000000401',
  '00000000-0000-4000-8000-000000000402'
);
