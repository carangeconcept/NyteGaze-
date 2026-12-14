-- NYTEGAZE fan app: OPTIONAL "Save my progress" (Google sign-in).
-- Needs a person's approval before it is run in the Supabase SQL editor. Safe to run more than once.
--
-- What it adds:
--   fan_accounts            one row per signed-in fan (auth.users), linking the Google account to a quest key
--                           and holding a backup of Moonshards and cosmetics (they otherwise only live on the phone).
--   fan_shards_merge(a,b)   internal helper: merges two Moonshard backups (used when a second phone links).
--   fan_link(p_fan,p_shards) called by the app after sign-in. For auth.uid():
--                             - first time: remembers this phone's quest key and Moonshard backup
--                             - same quest key: refreshes the Moonshard backup
--                             - different quest key (new phone): moves this phone's cards onto the account's
--                               quest key with quest_merge, merges Moonshards, and returns the account's key
--                           Returns {quest_key, shards} so a new phone can adopt them.
-- Fans who never sign in are not affected. Nothing here is reachable without a signed-in session.

create table if not exists public.fan_accounts (
  user_id        uuid primary key references auth.users(id) on delete cascade,
  quest_key_hash text,
  quest_key      text,
  shards         jsonb,
  updated_at     timestamptz not null default now()
);

alter table public.fan_accounts enable row level security;

drop policy if exists fan_accounts_select_own on public.fan_accounts;
drop policy if exists fan_accounts_insert_own on public.fan_accounts;
drop policy if exists fan_accounts_update_own on public.fan_accounts;
drop policy if exists fan_accounts_delete_own on public.fan_accounts;
create policy fan_accounts_select_own on public.fan_accounts for select to authenticated using (user_id = (select auth.uid()));
create policy fan_accounts_insert_own on public.fan_accounts for insert to authenticated with check (user_id = (select auth.uid()));
create policy fan_accounts_update_own on public.fan_accounts for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy fan_accounts_delete_own on public.fan_accounts for delete to authenticated using (user_id = (select auth.uid()));

revoke all on public.fan_accounts from anon, public;
grant select, insert, update, delete on public.fan_accounts to authenticated;

-- Merge two Moonshard backups {v, bal, owned[], equip{}, paid[]}:
-- balance = the larger one (never adds them up), owned/paid = union, equip = the account's (a) choices first.
create or replace function public.fan_shards_merge(a jsonb, b jsonb)
returns jsonb
language sql
immutable
set search_path = public, pg_temp
as $$
  select case
    when a is null or jsonb_typeof(a) <> 'object' then b
    when b is null or jsonb_typeof(b) <> 'object' then a
    else jsonb_build_object(
      'v', 1,
      'bal', greatest(
        case when jsonb_typeof(a->'bal') = 'number' then (a->>'bal')::numeric else 0 end,
        case when jsonb_typeof(b->'bal') = 'number' then (b->>'bal')::numeric else 0 end),
      'owned', (select coalesce(jsonb_agg(distinct x), '[]'::jsonb) from (
          select jsonb_array_elements_text(case when jsonb_typeof(a->'owned') = 'array' then a->'owned' else '[]'::jsonb end) as x
          union
          select jsonb_array_elements_text(case when jsonb_typeof(b->'owned') = 'array' then b->'owned' else '[]'::jsonb end)) t),
      'paid', (select coalesce(jsonb_agg(distinct x), '[]'::jsonb) from (
          select jsonb_array_elements_text(case when jsonb_typeof(a->'paid') = 'array' then a->'paid' else '[]'::jsonb end) as x
          union
          select jsonb_array_elements_text(case when jsonb_typeof(b->'paid') = 'array' then b->'paid' else '[]'::jsonb end)) t),
      'equip', (case when jsonb_typeof(b->'equip') = 'object' then b->'equip' else '{}'::jsonb end)
            || (case when jsonb_typeof(a->'equip') = 'object' then a->'equip' else '{}'::jsonb end)
    )
  end
$$;

revoke all on function public.fan_shards_merge(jsonb, jsonb) from public, anon, authenticated;

create or replace function public.fan_link(p_fan text, p_shards jsonb default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid    uuid := auth.uid();
  v_row    public.fan_accounts%rowtype;
  v_shards jsonb;
begin
  if v_uid is null then
    raise exception 'Sign in first' using errcode = '28000';
  end if;
  if p_fan is null or p_fan !~ '^[A-Z0-9]{16,64}$' then
    raise exception 'Bad quest key' using errcode = '22023';
  end if;
  -- only accept a small plain object as the Moonshard backup
  if p_shards is not null and (jsonb_typeof(p_shards) <> 'object' or pg_column_size(p_shards) > 16384) then
    p_shards := null;
  end if;

  select * into v_row from public.fan_accounts where user_id = v_uid for update;

  if not found then
    -- first time this Google account saves: it takes this phone's quest key
    insert into public.fan_accounts (user_id, quest_key_hash, quest_key, shards, updated_at)
    values (v_uid, encode(sha256(convert_to(p_fan, 'UTF8')), 'hex'), p_fan, p_shards, now())
    returning * into v_row;

  elsif v_row.quest_key is null or v_row.quest_key = p_fan then
    -- same phone/key (or an account row without a key yet): refresh the backup, this phone is the latest copy
    update public.fan_accounts
       set quest_key      = p_fan,
           quest_key_hash = encode(sha256(convert_to(p_fan, 'UTF8')), 'hex'),
           shards         = coalesce(p_shards, shards),
           updated_at     = now()
     where user_id = v_uid
     returning * into v_row;

  else
    -- a different phone: move this phone's cards onto the account's quest key so they follow the account
    perform public.quest_merge(p_fan, v_row.quest_key);
    v_shards := public.fan_shards_merge(v_row.shards, p_shards);
    update public.fan_accounts
       set shards = v_shards, updated_at = now()
     where user_id = v_uid
     returning * into v_row;
  end if;

  return jsonb_build_object('quest_key', v_row.quest_key, 'shards', v_row.shards);
end;
$$;

revoke all on function public.fan_link(text, jsonb) from public, anon;
grant execute on function public.fan_link(text, jsonb) to authenticated;

-- let the app see the new function right away
notify pgrst, 'reload schema';
