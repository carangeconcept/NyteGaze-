-- NYTEGAZE: fan names ("What should the band call you?"). Safe to run again. Run band-fans.sql after this.
--
-- fan_names       private table: one optional name per fan (keyed by the same fan hash as quest_claims). No public access.
-- quest_name(p_fan, p_name)
--                 p_name given: saves it (junk filter from the cover poll: no links, emails, phone numbers or slurs; 2-24 chars).
--                 p_name '' : clears it.  p_name null: just returns the current name.
--                 returns {status: ok | blocked, name, reason}
-- Only the band sees names (band_fans()); other fans never do.

create table if not exists public.fan_names (
  fan_hash   text primary key,
  name       text not null,
  updated_at timestamptz not null default now()
);
alter table public.fan_names enable row level security;
revoke all on public.fan_names from public, anon, authenticated;

create or replace function public.quest_name(p_fan text, p_name text default null)
returns json language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  h   text;
  n   text;
  why text;
begin
  if p_fan is null or p_fan !~ '^[A-Z0-9]{16,64}$' then
    raise exception 'Bad quest key' using errcode = '22023';
  end if;
  h := public.quest_fan(p_fan);
  if p_name is not null then
    n := regexp_replace(btrim(p_name), '\s+', ' ', 'g');
    if n = '' then
      delete from fan_names where fan_hash = h;
    else
      why := public.cover_check(n, '');
      if why is null and char_length(n) > 24 then why := 'length'; end if;
      if why is not null then
        return json_build_object('status', 'blocked', 'reason', why,
                                 'name', (select name from fan_names where fan_hash = h));
      end if;
      insert into fan_names (fan_hash, name, updated_at) values (h, n, now())
      on conflict (fan_hash) do update set name = excluded.name, updated_at = now();
    end if;
  end if;
  return json_build_object('status', 'ok', 'name', (select name from fan_names where fan_hash = h));
end;
$$;

revoke all on function public.quest_name(text, text) from public;
grant execute on function public.quest_name(text, text) to anon, authenticated;
notify pgrst, 'reload schema';
