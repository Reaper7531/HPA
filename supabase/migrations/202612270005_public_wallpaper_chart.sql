create or replace function public.wallpaper_chart(p_key_hash text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  owner_id uuid;
  profile_row public.profiles%rowtype;
  local_today date;
  pillar_key public.pillar_key;
  points numeric;
  completed_count integer;
  task_count integer;
  activity numeric;
  baseline numeric;
  score_value integer;
  scores jsonb := '{}'::jsonb;
begin
  if p_key_hash !~ '^[a-f0-9]{64}$' then return null; end if;
  select sk.user_id into owner_id
  from public.share_keys sk
  where sk.key_hash = p_key_hash and sk.revoked_at is null
  limit 1;
  if owner_id is null then return null; end if;

  select p.* into profile_row from public.profiles p where p.user_id = owner_id;
  if profile_row.assessment_scores is null then return null; end if;
  local_today := (now() at time zone coalesce(profile_row.timezone, 'UTC'))::date;

  foreach pillar_key in array enum_range(null::public.pillar_key) loop
    select coalesce(sum(c.impact), 0) into points
    from public.completions c
    where c.user_id = owner_id and c.pillar = pillar_key
      and c.completed_on > local_today - 30 and c.completed_on <= local_today;
    activity := least(100, points / 60.0 * 100);

    select count(*) into task_count from public.tasks t
    where t.user_id = owner_id and t.pillar = pillar_key
      and (t.created_at >= now() - interval '30 days' or (t.due_date > local_today - 30 and t.due_date <= local_today));
    if pillar_key = 'focus' then
      select count(*) into completed_count from public.completions c
      where c.user_id = owner_id and c.pillar = pillar_key
        and c.completed_on > local_today - 30 and c.completed_on <= local_today;
      activity := (activity + case when task_count > 0 then least(100, completed_count::numeric / task_count * 100) else 0 end) / 2;
    end if;

    baseline := coalesce((profile_row.assessment_scores ->> pillar_key::text)::numeric, 0)
      * greatest(0, 1 - greatest(0, local_today - coalesce(profile_row.assessment_at::date, local_today))::numeric / 30);
    score_value := least(100, round(baseline + activity)::integer);
    scores := scores || jsonb_build_object(pillar_key::text, score_value);
  end loop;

  return jsonb_build_object('scores', scores, 'targets', profile_row.target_grades, 'theme', profile_row.wallpaper_theme);
end;
$$;
revoke all on function public.wallpaper_chart(text) from public;
grant execute on function public.wallpaper_chart(text) to anon, authenticated;

create or replace function public.reset_task_impact(p_task_id uuid)
returns smallint
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.tasks set impact = 2
  where id = p_task_id and user_id = (select auth.uid());
  if not found then raise exception 'Task not found'; end if;
  return 2;
end;
$$;
revoke all on function public.reset_task_impact(uuid) from public, anon;
grant execute on function public.reset_task_impact(uuid) to authenticated;
