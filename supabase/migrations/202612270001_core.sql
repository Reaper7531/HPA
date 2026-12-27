create type public.pillar_key as enum ('health', 'body', 'intelligence', 'focus', 'relationships', 'wealth');
create type public.energy_level as enum ('low', 'medium', 'high');

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  timezone text not null default 'UTC',
  assessment_scores jsonb,
  assessment_at timestamptz,
  target_grades jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 240),
  pillar public.pillar_key not null,
  first_step text,
  energy public.energy_level not null default 'medium',
  impact smallint not null default 2 check (impact between 1 and 5),
  due_date date,
  goal_id uuid,
  repeat_rule jsonb,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  task_id uuid not null,
  pillar public.pillar_key not null,
  impact smallint not null check (impact between 1 and 5),
  completed_on date not null,
  created_at timestamptz not null default now(),
  foreign key (task_id, user_id) references public.tasks(id, user_id) on delete cascade,
  unique (task_id, completed_on)
);

alter table public.profiles enable row level security;
alter table public.tasks enable row level security;
alter table public.completions enable row level security;

create policy "profiles are private" on public.profiles for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "tasks are private" on public.tasks for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "completions are private" on public.completions for select to authenticated using (user_id = (select auth.uid()));
create policy "users complete their tasks" on public.completions for insert to authenticated with check (
  user_id = (select auth.uid()) and exists (select 1 from public.tasks t where t.id = task_id and t.user_id = (select auth.uid()))
);
create policy "users undo their completions" on public.completions for delete to authenticated using (user_id = (select auth.uid()));

-- Column-level grants make impact server-controlled; table-level grants would override these.
revoke insert, update on public.tasks from anon, authenticated;
grant select, delete on public.tasks to authenticated;
grant insert (user_id, title, pillar, first_step, energy, due_date, goal_id, repeat_rule, archived) on public.tasks to authenticated;
grant update (title, pillar, first_step, energy, due_date, goal_id, repeat_rule, archived) on public.tasks to authenticated;
revoke insert, update on public.completions from anon, authenticated;
grant select, delete on public.completions to authenticated;
grant insert (user_id, task_id, completed_on) on public.completions to authenticated;

create function public.copy_completion_score()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select t.user_id, t.pillar, t.impact into new.user_id, new.pillar, new.impact
  from public.tasks t where t.id = new.task_id;
  if new.user_id is null then raise exception 'Task not found'; end if;
  return new;
end;
$$;

create trigger completion_score_from_task before insert on public.completions
for each row execute function public.copy_completion_score();

create index tasks_user_active_idx on public.tasks(user_id, archived, created_at desc);
create index completions_user_date_idx on public.completions(user_id, completed_on desc);
