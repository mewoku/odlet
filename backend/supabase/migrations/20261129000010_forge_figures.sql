-- Forged characters (docs/CHARACTER_FORGE.md): shop rules version 2 also sells characters assembled from drawn parts.
-- They are ordinary 5x5 figures (RF1.5) stored as tier 6, so the seed is rebuilt with generator version 2.
-- Only constraints change. Existing rows already satisfy them, so no data is touched.

alter table public.shop_shelf
  drop constraint shop_shelf_tier_check,
  add constraint shop_shelf_tier_check check (tier between 3 and 6),
  add constraint shop_shelf_encoding_check
    check (encoding like 'RF1.' || case when tier = 6 then 5 else tier end || '.%');

alter table public.figures
  drop constraint figures_tier_check,
  drop constraint figures_encoding_check,
  add constraint figures_tier_check check (tier between 3 and 6),
  add constraint figures_encoding_check
    check (encoding like 'RF1.' || case when tier = 6 then 5 else tier end || '.%');

comment on column public.figures.tier is '3-5: generator version 1 size. 6: forged character, a 5x5 figure built by generator version 2.';
