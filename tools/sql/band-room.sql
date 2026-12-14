-- NYTEGAZE Band Room: shared cloud saving for nytegaze.com/band.
-- Approved and run 2026-12-14. Safe to run again.
--
-- What it adds:
--   band_docs   one shared row per Band Room list (game plan, ideas, meeting, merch, accounts) as JSON,
--               so every band member sees and edits the same plan.
--   is_band()   true only for the band's sign-in emails.
-- Only signed-in band emails can read or write it. Fans and anyone else get nothing.

create or replace function public.is_band()
returns boolean
language sql
stable
set search_path = public, pg_temp
as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) in (
    'dana@nytegaze.com', 'augie@nytegaze.com', 'naya@nytegaze.com',
    'josh@nytegaze.com', 'band@nytegaze.com', 'nytegaze.ca@gmail.com'
  )
$$;

create table if not exists public.band_docs (
  id         text primary key,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by text
);

alter table public.band_docs enable row level security;

drop policy if exists band_docs_read  on public.band_docs;
drop policy if exists band_docs_write on public.band_docs;
drop policy if exists band_docs_edit  on public.band_docs;
create policy band_docs_read  on public.band_docs for select to authenticated using (public.is_band());
create policy band_docs_write on public.band_docs for insert to authenticated with check (public.is_band());
create policy band_docs_edit  on public.band_docs for update to authenticated using (public.is_band()) with check (public.is_band());

revoke all on public.band_docs from anon, public;
grant select, insert, update on public.band_docs to authenticated;

-- live updates for the Band Room
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'band_docs') then
    alter publication supabase_realtime add table public.band_docs;
  end if;
end $$;

notify pgrst, 'reload schema';
