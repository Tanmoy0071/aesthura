-- Applied 2026-12-07 to project aesthura. Runway fields for the admin panel + public photo bucket. Safe to run twice.
alter table public.products
  add column if not exists runway_photo text,
  add column if not exists aura text not null default '#e7e4df',
  add column if not exists styled text not null default '',
  add column if not exists is_new boolean not null default false,
  add column if not exists sort integer not null default 0;

update public.products set runway_photo = '/runway/web-mesh-tee-black.webp', aura = '#c9d1da',
  styled = 'Styled with washed grey wide denim and black boots.', is_new = true, sort = 0
where id = 'web-mesh-tee-black' and runway_photo is null;

update public.products set runway_photo = '/runway/web-mesh-tee-red-navy.webp', aura = '#f0d2cc',
  styled = 'Styled with light wash wide denim and white sneakers.', sort = 1
where id = 'web-mesh-tee-red-navy' and runway_photo is null;

insert into storage.buckets (id, name, public) values ('products', 'products', true) on conflict (id) do nothing;
