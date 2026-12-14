-- NYTEGAZE fan app: the real "Vote: what should we cover next?" poll.
-- Approved by the bandleader 2026-12-14. Not run yet (run it in the Supabase SQL editor). Safe to run again.
--
-- What it adds:
--   cover_options   the songs in the poll (title, artist, who suggested it as a quest-key hash, removed or not).
--                   The poll starts EMPTY. Fans fill it with their own suggestions (no approval step).
--   cover_votes     one vote per fan (keyed by the fan's quest-key hash); voting again moves the vote.
--   cover_poll(p_fan)                  open songs with vote counts, most votes first, plus this fan's vote.
--   cover_vote(p_fan, p_option)        cast or move this fan's vote (p_option null = take the vote back).
--   cover_suggest(p_fan, p_title, p_artist)
--                                      add a song. Checked here on the server (junk filter below), then it goes
--                                      straight into the poll and the fan's vote moves to it.
--                                      Status: ok | duplicate (already in the poll; the fan's vote goes to it)
--                                      | blocked (junk filter, see "reason") | too_soon (1 per 24 h, see next_at)
--                                      | limit (3 per fan, ever) | full (12 open songs and none can be replaced).
--   cover_admin_list(), cover_remove(p_id), cover_restore(p_id)
--                                      Band Room only (is_band()): see every song, take one out, put it back.
--
-- Junk filter (cover_check): title 2-60 characters, artist 0-40; must contain letters; no links, no emails or
-- @handles, no phone numbers (10+ digits); no "aaaa" style repeats (same character 4+ times in a row);
-- no keyboard mash (a long run of letters with no vowels); a short profanity / slur list (also catches 0/1/3/4/5/7/@/$
-- swaps and spaced-out spellings of the worst words). Songs the band removed can't be suggested again.
-- Duplicates are found by a normalised title: lower case, punctuation and the word "the" ignored,
-- so "Beat It", "beat it!" and "The Beat It" are the same song.
-- When 12 songs are open, a new suggestion replaces the lowest-voted song that is older than 7 days
-- (its voters get to vote again); if there is none, the fan is told the poll is full.
--
-- Tables have RLS on and no policies: nobody reads or writes them directly. Everything goes through
-- these functions. Fans are identified only by quest_fan(p_fan) (the same hash quest_claim uses).

create table if not exists public.cover_options (
  id              bigint generated always as identity primary key,
  title           text not null,
  artist          text not null default '',
  norm            text not null,
  created_at      timestamptz not null default now(),
  created_by_hash text,
  removed         boolean not null default false,
  removed_by      text,            -- 'band' (taken out in the Band Room) or 'replaced' (made room in a full poll)
  removed_at      timestamptz
);
create unique index if not exists cover_options_norm on public.cover_options (norm);
create index if not exists cover_options_by on public.cover_options (created_by_hash, created_at);

create table if not exists public.cover_votes (
  fan_hash   text primary key,
  option_id  bigint not null references public.cover_options(id) on delete cascade,
  updated_at timestamptz not null default now()
);
create index if not exists cover_votes_option on public.cover_votes (option_id);

alter table public.cover_options enable row level security;
alter table public.cover_votes   enable row level security;
revoke all on public.cover_options from anon, authenticated, public;
revoke all on public.cover_votes   from anon, authenticated, public;

-- ---------- helpers (internal, not callable by fans) ----------

-- squeeze spaces and trim
create or replace function public.cover_tidy(s text)
returns text language sql immutable set search_path = public, pg_temp as $$
  select btrim(regexp_replace(coalesce(s, ''), '\s+', ' ', 'g'))
$$;

-- duplicate key: lower case, punctuation gone, the word "the" gone, no spaces
create or replace function public.cover_norm(s text)
returns text language sql immutable set search_path = public, pg_temp as $$
  select regexp_replace(
           regexp_replace(' ' || regexp_replace(lower(coalesce(s, '')), '[^[:alnum:]]+', ' ', 'g') || ' ', ' the ', ' ', 'g'),
           '\s+', '', 'g')
$$;

-- junk filter: returns null when fine, otherwise a short reason
-- (length | letters | link | contact | spam | words)
create or replace function public.cover_check(p_title text, p_artist text)
returns text language plpgsql immutable set search_path = public, pg_temp as $$
declare
  t   text := public.cover_tidy(p_title);
  a   text := public.cover_tidy(p_artist);
  s   text := t || ' ' || a;
  l   text;
  w   text[];
  sq  text;
  -- whole words only (so "class", "Scunthorpe", "Push It" are fine)
  bad_words text[] := array[
    'ass','asses','asshole','assholes','arse','arsehole','bastard','bastards','bitch','bitches','bollocks','cock','cocks',
    'cunt','cunts','dicks','dickhead','dildo','dyke','fag','fags','fagot','jizz','kys','piss','porn','porno',
    'pussy','pussies','slut','sluts','twat','twats','wank','wanker','whore','whores','rape','rapist','pedo','pedophile',
    'nazi','nazis','hitler','chink','chinks','gook','gooks','kike','kikes','spic','spics','coon','coons','tranny','trannies',
    'retard','retards','retarded','wetback','wetbacks','beaner','beaners'];
  -- inside any single word ("fucking", "bullshit")
  bad_parts text[] := array['fuck','shit','nigger','nigga','faggot','motherf','cocksuck','whore','bitch'];
  -- across words too, for spaced-out spellings ("f u c k")
  bad_squashed text[] := array['fuck','nigger','nigga','faggot'];
  x text;
begin
  if char_length(t) < 2 or char_length(t) > 60 or char_length(a) > 40 then return 'length'; end if;
  if t !~ '[[:alpha:]]' then return 'letters'; end if;
  if s ~* '(https?:|www\.|://|\.(com|net|org|io|ly|gg|co|me|tv|xyz|app|link|info|biz|ru|ca|uk)(\M|/))' then return 'link'; end if;
  if s ~ '@' then return 'contact'; end if;
  if char_length(regexp_replace(s, '[^0-9]', '', 'g')) >= 10 then return 'contact'; end if;
  if s ~ '(.)\1{3,}' then return 'spam'; end if;
  if s ~* '[b-df-hj-np-tv-xz]{7,}' then return 'spam'; end if;     -- keyboard mash: 7+ consonants in a row
  if s ~* '\m(\w+)\M(\s+\1\M){3,}' then return 'spam'; end if;      -- the same word 4+ times

  -- profanity: undo common number/symbol swaps, then check words, parts and the squashed text
  l  := translate(lower(s), '013457@$!|', 'oieastasii');
  w  := regexp_split_to_array(regexp_replace(l, '[^a-z]+', ' ', 'g'), ' ');
  if w && bad_words then return 'words'; end if;
  foreach x in array bad_parts loop
    if exists (select 1 from unnest(w) y where position(x in y) > 0) then return 'words'; end if;
  end loop;
  sq := regexp_replace(l, '[^a-z]', '', 'g');
  foreach x in array bad_squashed loop
    if position(x in sq) > 0 then return 'words'; end if;
  end loop;
  return null;
end;
$$;

-- the open poll as JSON, most votes first; my_vote = this fan's option id (or null)
create or replace function public.cover_poll_json(p_hash text)
returns json language sql stable security definer set search_path = public, pg_temp as $$
  select json_build_object(
    'options', coalesce((
      select json_agg(json_build_object('id', o.id, 'title', o.title, 'artist', o.artist, 'votes', o.votes, 'created_at', o.created_at)
                      order by o.votes desc, o.created_at asc)
      from (select c.*, (select count(*) from cover_votes v where v.option_id = c.id) as votes
            from cover_options c where not c.removed) o), '[]'::json),
    'my_vote', (select option_id from cover_votes where fan_hash = p_hash),
    'total',   (select count(*) from cover_votes v join cover_options c on c.id = v.option_id where not c.removed),
    'cap', 12)
$$;

create or replace function public.cover_fan_hash(p_fan text)
returns text language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if p_fan is null or p_fan !~ '^[A-Z0-9]{16,64}$' then
    raise exception 'Bad quest key' using errcode = '22023';
  end if;
  return public.quest_fan(p_fan);
end;
$$;

-- ---------- fan functions ----------

create or replace function public.cover_poll(p_fan text default null)
returns json language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  return public.cover_poll_json(case when p_fan ~ '^[A-Z0-9]{16,64}$' then public.quest_fan(p_fan) end);
end;
$$;

create or replace function public.cover_vote(p_fan text, p_option bigint)
returns json language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare h text := public.cover_fan_hash(p_fan);
begin
  if p_option is null then
    delete from cover_votes where fan_hash = h;
    return json_build_object('status', 'ok', 'poll', public.cover_poll_json(h));
  end if;
  if not exists (select 1 from cover_options where id = p_option and not removed) then
    return json_build_object('status', 'gone', 'poll', public.cover_poll_json(h));
  end if;
  insert into cover_votes (fan_hash, option_id, updated_at) values (h, p_option, now())
  on conflict (fan_hash) do update set option_id = excluded.option_id, updated_at = now();
  return json_build_object('status', 'ok', 'poll', public.cover_poll_json(h));
end;
$$;

create or replace function public.cover_suggest(p_fan text, p_title text, p_artist text default '')
returns json language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  h      text := public.cover_fan_hash(p_fan);
  t      text := public.cover_tidy(p_title);
  a      text := public.cover_tidy(p_artist);
  n      text := public.cover_norm(p_title);
  why    text;
  ex     cover_options%rowtype;
  last_t timestamptz;
  mine   int;
  victim bigint;
  new_id bigint;
  had    boolean;
begin
  why := public.cover_check(t, a);
  if why is null and char_length(n) < 2 then why := 'letters'; end if;
  if why is not null then
    return json_build_object('status', 'blocked', 'reason', why, 'poll', public.cover_poll_json(h));
  end if;

  perform pg_advisory_xact_lock(hashtext('nytegaze_cover_poll'));

  -- already suggested?
  select * into ex from cover_options where norm = n;
  had := found;
  if had and not ex.removed then
    insert into cover_votes (fan_hash, option_id, updated_at) values (h, ex.id, now())
    on conflict (fan_hash) do update set option_id = excluded.option_id, updated_at = now();
    return json_build_object('status', 'duplicate',
      'option', json_build_object('id', ex.id, 'title', ex.title, 'artist', ex.artist), 'poll', public.cover_poll_json(h));
  end if;
  if had and ex.removed_by = 'band' then
    return json_build_object('status', 'blocked', 'reason', 'removed', 'poll', public.cover_poll_json(h));
  end if;

  -- per-fan limits: 1 per 24 hours, 3 in total
  select max(created_at), count(*) into last_t, mine from cover_options where created_by_hash = h;
  if mine >= 3 then
    return json_build_object('status', 'limit', 'poll', public.cover_poll_json(h));
  end if;
  if last_t is not null and last_t > now() - interval '24 hours' then
    return json_build_object('status', 'too_soon', 'next_at', last_t + interval '24 hours', 'poll', public.cover_poll_json(h));
  end if;

  -- room in the poll? 12 open songs max; replace the lowest-voted song older than 7 days
  if (select count(*) from cover_options where not removed) >= 12 then
    select c.id into victim from cover_options c
     where not c.removed and c.created_at < now() - interval '7 days'
     order by (select count(*) from cover_votes v where v.option_id = c.id) asc, c.created_at asc
     limit 1;
    if victim is null then
      return json_build_object('status', 'full', 'poll', public.cover_poll_json(h));
    end if;
    update cover_options set removed = true, removed_by = 'replaced', removed_at = now() where id = victim;
    delete from cover_votes where option_id = victim;
  end if;

  if had then   -- an old song that was replaced earlier comes back as this fan's suggestion
    update cover_options set title = t, artist = a, created_at = now(), created_by_hash = h,
           removed = false, removed_by = null, removed_at = null
     where id = ex.id returning id into new_id;
  else
    insert into cover_options (title, artist, norm, created_by_hash) values (t, a, n, h) returning id into new_id;
  end if;

  insert into cover_votes (fan_hash, option_id, updated_at) values (h, new_id, now())
  on conflict (fan_hash) do update set option_id = excluded.option_id, updated_at = now();

  return json_build_object('status', 'ok', 'replaced', victim,
    'option', json_build_object('id', new_id, 'title', t, 'artist', a), 'poll', public.cover_poll_json(h));
end;
$$;

-- ---------- band functions (Band Room, signed-in band emails only) ----------

create or replace function public.cover_admin_list()
returns json language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.is_band() then raise exception 'Band members only' using errcode = '42501'; end if;
  return coalesce((
    select json_agg(r order by r.removed, r.votes desc, r.created_at asc) from (
      select c.id, c.title, c.artist, c.created_at, c.removed, c.removed_by, c.removed_at,
             case when c.created_by_hash is not null then '#' || upper(substr(md5(c.created_by_hash), 1, 6)) end as fan_no,
             (select count(*) from cover_votes v where v.option_id = c.id) as votes
      from cover_options c) r), '[]'::json);
end;
$$;

create or replace function public.cover_remove(p_id bigint)
returns json language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  if not public.is_band() then raise exception 'Band members only' using errcode = '42501'; end if;
  update cover_options set removed = true, removed_by = 'band', removed_at = now() where id = p_id;
  delete from cover_votes where option_id = p_id;   -- those fans can vote again
  return public.cover_admin_list();
end;
$$;

create or replace function public.cover_restore(p_id bigint)
returns json language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  if not public.is_band() then raise exception 'Band members only' using errcode = '42501'; end if;
  update cover_options set removed = false, removed_by = null, removed_at = null where id = p_id;
  return public.cover_admin_list();
end;
$$;

-- ---------- who may call what ----------
revoke all on function public.cover_tidy(text)              from public, anon, authenticated;
revoke all on function public.cover_norm(text)              from public, anon, authenticated;
revoke all on function public.cover_check(text, text)       from public, anon, authenticated;
revoke all on function public.cover_poll_json(text)         from public, anon, authenticated;
revoke all on function public.cover_fan_hash(text)          from public, anon, authenticated;
revoke all on function public.cover_poll(text)              from public;
revoke all on function public.cover_vote(text, bigint)      from public;
revoke all on function public.cover_suggest(text, text, text) from public;
revoke all on function public.cover_admin_list()            from public, anon;
revoke all on function public.cover_remove(bigint)          from public, anon;
revoke all on function public.cover_restore(bigint)         from public, anon;
grant execute on function public.cover_poll(text)               to anon, authenticated;
grant execute on function public.cover_vote(text, bigint)       to anon, authenticated;
grant execute on function public.cover_suggest(text, text, text) to anon, authenticated;
grant execute on function public.cover_admin_list()             to authenticated;
grant execute on function public.cover_remove(bigint)           to authenticated;
grant execute on function public.cover_restore(bigint)          to authenticated;

notify pgrst, 'reload schema';
