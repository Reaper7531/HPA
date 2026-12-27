create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 160),
  pillar public.pillar_key not null,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
alter table public.tasks add constraint tasks_goal_owner_fk foreign key (goal_id, user_id) references public.goals(id, user_id);

create table public.metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  pillar public.pillar_key not null,
  name text not null check (length(trim(name)) between 1 and 100),
  value numeric not null,
  unit text not null default '',
  measured_on date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.seasons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  pillars public.pillar_key[] not null check (cardinality(pillars) between 1 and 2),
  starts_on date not null,
  ends_on date not null check (ends_on > starts_on),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  week_start date not null,
  grew text not null default '',
  slipped text not null default '',
  next_focus public.pillar_key,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, week_start)
);

create table public.ai_cache (
  cache_hash text primary key check (cache_hash ~ '^[a-f0-9]{64}$'),
  impact smallint not null check (impact between 1 and 5),
  reason text not null check (length(reason) <= 120),
  created_at timestamptz not null default now()
);

create table public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  used_on date not null,
  call_count smallint not null default 0 check (call_count between 0 and 20),
  updated_at timestamptz not null default now(),
  primary key (user_id, used_on)
);

alter table public.goals enable row level security;
alter table public.metrics enable row level security;
alter table public.seasons enable row level security;
alter table public.reviews enable row level security;
alter table public.ai_cache enable row level security;
alter table public.ai_usage enable row level security;
create policy "goals are private" on public.goals for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "metrics are private" on public.metrics for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "seasons are private" on public.seasons for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "reviews are private" on public.reviews for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- ai_cache and ai_usage intentionally have no client policies or grants.
revoke all on public.ai_cache, public.ai_usage from anon, authenticated;
revoke insert, update on public.tasks from anon, authenticated;
grant select, delete on public.tasks to authenticated;
grant insert (user_id, title, pillar, first_step, energy, due_date, goal_id, repeat_rule, archived) on public.tasks to authenticated;
grant update (title, pillar, first_step, energy, due_date, goal_id, repeat_rule, archived) on public.tasks to authenticated;

create table public.partners (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  partner_user_id uuid references auth.users(id) on delete cascade,
  partner_email text,
  accepted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (partner_user_id is null or partner_user_id <> user_id)
);
create table public.share_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  key_hash text not null unique check (key_hash ~ '^[a-f0-9]{64}$'),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.partners enable row level security;
alter table public.share_keys enable row level security;
create policy "partner invitations are private" on public.partners for all to authenticated using (user_id = (select auth.uid()) or partner_user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "share keys are private" on public.share_keys for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create index metrics_user_pillar_date_idx on public.metrics(user_id, pillar, measured_on desc);
create index goals_user_active_idx on public.goals(user_id, archived, created_at desc);
create index seasons_user_dates_idx on public.seasons(user_id, starts_on desc, ends_on);
