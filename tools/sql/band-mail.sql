-- NYTEGAZE Band Room: mailing list card (band members only).
-- Approved by the bandleader 2026-12-14. Safe to run again.
--
-- band_mail_list()          every signup (email, where they joined, when). Read only.
-- band_mail_remove(p_email) takes one email off the list (for "unsubscribe" replies), returns the new list.
-- Both answer only for signed-in band emails (is_band()); anyone else gets "Band members only".
-- The mail_list table itself stays private: fans can only add themselves through mail_join.

create or replace function public.band_mail_list()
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
    select json_agg(json_build_object('email', m.email, 'source', m.source, 'created_at', m.created_at) order by m.created_at desc)
    from public.mail_list m
  ), '[]'::json);
end;
$$;

create or replace function public.band_mail_remove(p_email text)
returns json
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_band() then
    raise exception 'Band members only' using errcode = '42501';
  end if;
  delete from public.mail_list where lower(email) = lower(trim(p_email));
  return public.band_mail_list();
end;
$$;

revoke all on function public.band_mail_list() from public, anon;
revoke all on function public.band_mail_remove(text) from public, anon;
grant execute on function public.band_mail_list() to authenticated;
grant execute on function public.band_mail_remove(text) to authenticated;
notify pgrst, 'reload schema';
