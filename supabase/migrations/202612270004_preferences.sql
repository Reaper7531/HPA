alter table public.profiles
  add column history_range text not null default '30d'
    check (history_range in ('7d', '14d', '30d', '90d', '180d', '365d')),
  add column wallpaper_theme text not null default 'instrument'
    check (wallpaper_theme in ('instrument', 'paper', 'forest'));
