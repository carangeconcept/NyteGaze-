-- NYTEGAZE Band Room: fan currency table (band members only).
-- Approved and run 2026-12-14 (fan names added the same day; needs fan-names.sql first). Safe to run again.
--
-- Adds ONE read-only function, band_fans(). It changes no data. It only answers for signed-in band emails
-- (is_band()); anyone else gets "Band members only".
-- One row per fan who has used the quest system:
--   fan_no        a stable short ID made from the fan's anonymous key (e.g. #3F9A2C), never the key itself
--   name / email  only if the fan gave it themselves (Google "Save my progress" sign-in, or a giveaway entry)
--   cards, word_unlocks (cards claimed by keyword instead of scanning), stamps
--   stardust_earned / stardust_spent / stardust_left, rewards (vouchers) and how many were redeemed
--   moonshards    only for fans who signed in (otherwise it lives only on their phone)
--   first_seen / last_active

create or replace function public.band_fans()
returns json
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_band() then
    raise exception 'Band members only' using errcode = '42501';
  end if;
  return coalesce((
    with fans as (
      select fan_hash h from quest_claims
      union select fan_hash from quest_vouchers
      union select fan_hash from quest_stamps
      union select fan_hash from fan_names
    ),
    acct as (
      select quest_fan(a.quest_key) h, u.email, coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name') gname,
             a.shards
      from fan_accounts a join auth.users u on u.id = a.user_id
      where a.quest_key is not null
    ),
    gw as (
      select distinct on (fan_hash) fan_hash h, name, email from gw_entries order by fan_hash, created_at desc
    )
    select json_agg(r order by r.stardust_earned desc, r.cards desc)
    from (
      select
        '#' || upper(substr(md5(f.h), 1, 6))                                            as fan_no,
        coalesce(nullif(fn.name, ''), nullif(a.gname, ''), nullif(g.name, ''))            as name,
        fn.name                                                                           as nickname,
        coalesce(a.email, nullif(g.email, ''))                                            as email,
        (a.h is not null)                                                                 as signed_in,
        (select count(*) from quest_claims c where c.fan_hash = f.h)                      as cards,
        (select count(*) from quest_claims c where c.fan_hash = f.h and c.method ilike '%word%') as word_unlocks,
        (select count(*) from quest_stamps s where s.fan_hash = f.h)                      as stamps,
        quest_earned(f.h)                                                                 as stardust_earned,
        (select coalesce(sum(cost), 0) from quest_vouchers v where v.fan_hash = f.h)      as stardust_spent,
        quest_earned(f.h) - (select coalesce(sum(cost), 0) from quest_vouchers v where v.fan_hash = f.h) as stardust_left,
        (select count(*) from quest_vouchers v where v.fan_hash = f.h)                    as rewards,
        (select count(*) from quest_vouchers v where v.fan_hash = f.h and v.redeemed_at is not null) as redeemed,
        case when jsonb_typeof(a.shards->'bal') = 'number' then (a.shards->>'bal')::numeric end as moonshards,
        least((select min(claimed_at) from quest_claims c where c.fan_hash = f.h),
              (select min(created_at) from quest_vouchers v where v.fan_hash = f.h),
              (select min(stamped_at) from quest_stamps s where s.fan_hash = f.h))          as first_seen,
        greatest((select max(claimed_at) from quest_claims c where c.fan_hash = f.h),
                 (select max(created_at) from quest_vouchers v where v.fan_hash = f.h),
                 (select max(stamped_at) from quest_stamps s where s.fan_hash = f.h))       as last_active
      from fans f
      left join acct a on a.h = f.h
      left join gw g on g.h = f.h
      left join fan_names fn on fn.fan_hash = f.h
    ) r
  ), '[]'::json);
end;
$$;

revoke all on function public.band_fans() from public, anon;
grant execute on function public.band_fans() to authenticated;
notify pgrst, 'reload schema';
