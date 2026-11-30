alter table public.products add column campaign_sale boolean not null default false;
grant select (campaign_sale) on public.products to anon,authenticated;
notify pgrst,'reload schema';
