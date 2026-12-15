-- NYTEGAZE: "just joined" ticker. Needs the bandleader's OK before it is run. Safe to run again.
-- fan_recent(p_limit)  the newest names fans gave themselves (fan_names, already junk-filtered), newest first:
--                      [{name, at}]. Names only: no fan numbers, keys or anything else. At most 10.
create or replace function public.fan_recent(p_limit integer default 6)
returns json language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(json_agg(json_build_object('name', r.name, 'at', r.updated_at) order by r.updated_at desc), '[]'::json)
  from (select name, updated_at from fan_names order by updated_at desc limit least(greatest(coalesce(p_limit, 6), 1), 10)) r;
$$;
revoke all on function public.fan_recent(integer) from public;
grant execute on function public.fan_recent(integer) to anon, authenticated;
notify pgrst, 'reload schema';
