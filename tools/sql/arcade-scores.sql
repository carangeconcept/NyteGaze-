-- NYTEGAZE: arcade high scores (top 5 per game). Needs the bandleader's OK before it is run. Safe to run again.
--
-- arcade_scores            private table: each fan's best score per game (keyed by the same fan hash as quest_claims).
-- arcade_submit(p_fan, p_game, p_score)
--                          keeps the higher score; returns the board. Scores above a sane ceiling are ignored, and a fan can
--                          send at most one score every 10 seconds (one round lasts 50).
-- arcade_board(p_fan, p_game)
--                          {top:[{rank,name,score,me}], me:{rank,score}|null}. Name = the fan's own name (fan_names, already
--                          junk-filtered) or "Fan #XXXXXX" (same fan number the Band Room shows). Nothing else about a fan is shown.
-- Testers never send scores (the app checks its tester flag), so the board is fans only.

create table if not exists public.arcade_scores (
  fan_hash   text not null,
  game       text not null default 'skull',
  best       integer not null check (best >= 0),
  updated_at timestamptz not null default now(),
  primary key (fan_hash, game)
);
alter table public.arcade_scores enable row level security;
revoke all on public.arcade_scores from public, anon, authenticated;
create index if not exists arcade_scores_board on public.arcade_scores (game, best desc, updated_at);

create or replace function public.arcade_board(p_fan text default null, p_game text default 'skull')
returns json language plpgsql stable security definer set search_path = public, pg_temp as $$
declare h text; g text := coalesce(nullif(p_game, ''), 'skull'); mine json;
begin
  if p_fan is not null and p_fan ~ '^[A-Z0-9]{16,64}$' then h := public.quest_fan(p_fan); end if;
  select json_build_object('rank', r.rank, 'score', r.best) into mine
  from (select fan_hash, best, rank() over (order by best desc, updated_at) as rank from arcade_scores where game = g) r
  where r.fan_hash = h;
  return json_build_object(
    'top', coalesce((
      select json_agg(json_build_object('rank', t.rank, 'name', t.name, 'score', t.best, 'me', t.fan_hash = h) order by t.rank)
      from (
        select s.fan_hash, s.best, rank() over (order by s.best desc, s.updated_at) as rank,
               coalesce(n.name, 'Fan #' || upper(substr(md5(s.fan_hash), 1, 6))) as name
        from arcade_scores s left join fan_names n on n.fan_hash = s.fan_hash
        where s.game = g
        order by s.best desc, s.updated_at
        limit 5
      ) t), '[]'::json),
    'me', mine);
end;
$$;

create or replace function public.arcade_submit(p_fan text, p_game text, p_score integer)
returns json language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare h text; g text := coalesce(nullif(p_game, ''), 'skull'); last timestamptz;
begin
  if p_fan is null or p_fan !~ '^[A-Z0-9]{16,64}$' then
    raise exception 'Bad quest key' using errcode = '22023';
  end if;
  if g !~ '^[a-z0-9_-]{1,20}$' then raise exception 'Bad game' using errcode = '22023'; end if;
  h := public.quest_fan(p_fan);
  select updated_at into last from arcade_scores where fan_hash = h and game = g;
  if p_score is not null and p_score > 0 and p_score <= 30000 and (last is null or now() - last > interval '10 seconds') then
    insert into arcade_scores (fan_hash, game, best, updated_at) values (h, g, p_score, now())
    on conflict (fan_hash, game) do update
      set best = greatest(arcade_scores.best, excluded.best),
          updated_at = case when excluded.best > arcade_scores.best then now() else arcade_scores.updated_at end;
  end if;
  return public.arcade_board(p_fan, g);
end;
$$;

revoke all on function public.arcade_board(text, text) from public;
revoke all on function public.arcade_submit(text, text, integer) from public;
grant execute on function public.arcade_board(text, text) to anon, authenticated;
grant execute on function public.arcade_submit(text, text, integer) to anon, authenticated;
notify pgrst, 'reload schema';
