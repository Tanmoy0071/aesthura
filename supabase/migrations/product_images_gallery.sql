-- Applied 2026-12-16 to project aesthura.
-- Any number of product photos, in display order. image_front/image_back stay as the first two for older readers.
alter table public.products add column if not exists images text[] not null default '{}';
update public.products set images = array_remove(array[image_front, nullif(image_back, image_front)], null)
  where cardinality(images) = 0 and image_front is not null;
notify pgrst, 'reload schema';
