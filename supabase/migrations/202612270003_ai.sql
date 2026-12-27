create or replace function public.consume_ai_call(p_user_id uuid, p_used_on date)
returns boolean language plpgsql security definer set search_path = '' as $$
declare next_count smallint;
begin
  insert into public.ai_usage(user_id, used_on, call_count)
  values (p_user_id, p_used_on, 1)
  on conflict (user_id, used_on) do update
  set call_count = public.ai_usage.call_count + 1, updated_at = now()
  where public.ai_usage.call_count < 20
  returning call_count into next_count;
  return next_count is not null;
end;
$$;
revoke all on function public.consume_ai_call(uuid, date) from public, anon, authenticated;
grant execute on function public.consume_ai_call(uuid, date) to service_role;

create or replace function public.lifetime_points(p_pillar public.pillar_key)
returns bigint language sql stable security invoker set search_path = '' as $$
  select coalesce(sum(c.impact), 0)::bigint
  from public.completions c
  where c.user_id = (select auth.uid()) and c.pillar = p_pillar;
$$;
revoke all on function public.lifetime_points(public.pillar_key) from public, anon;
grant execute on function public.lifetime_points(public.pillar_key) to authenticated;
