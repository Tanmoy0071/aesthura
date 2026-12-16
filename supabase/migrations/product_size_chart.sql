-- Applied 2026-12-16 to project aesthura.
-- Size chart per product: {"note": "...", "rows": [{"size": "S", "chest": "37.0", "length": "26.4"}, ...]}, measurements in inches
alter table public.products add column if not exists size_chart jsonb;
update public.products set size_chart = '{"note": "Semi-compressed slim fit. Men''s and women''s sizes.", "rows": [
  {"size": "S", "chest": "37.0", "length": "26.4"}, {"size": "M", "chest": "38.4", "length": "27.6"}, {"size": "L", "chest": "41.0", "length": "28.0"},
  {"size": "XL", "chest": "42.6", "length": "28.3"}, {"size": "XXL", "chest": "44.6", "length": "28.6"}]}'::jsonb
  where id in ('web-mesh-tee-black', 'web-mesh-tee-red-navy') and size_chart is null;
notify pgrst, 'reload schema';
