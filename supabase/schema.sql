-- WordRaven: database for syncing a user's data between devices.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
-- Safe to run again: it only creates what is missing and replaces the functions.
--
-- One table holds every synced record. Each record belongs to one user, and
-- row-level security makes sure a user can only ever read or change their own.
-- API keys are never stored here.

create table if not exists public.records (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  kind       text        not null check (kind in ('lookup', 'flag', 'verb', 'spend', 'settings', 'known', 'read', 'article', 'drill', 'level')),
  id         text        not null check (octet_length(id) between 1 and 200),
  data       jsonb,
  deleted    boolean     not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, id),
  -- One record is small (a lookup is about 1 KB); this stops abuse.
  constraint records_data_size check (data is null or pg_column_size(data) <= 32768)
);

-- The kinds allowed, for a table made before 'known' (words marked as known in bulk),
-- before 'read' and 'article' (the words and fingerprints of checked paragraphs), before
-- 'drill' (what was practised in the conjugation quiz), or before 'level' (how hard Claude
-- found an article).
alter table public.records drop constraint if exists records_kind_check;
alter table public.records add constraint records_kind_check
  check (kind in ('lookup', 'flag', 'verb', 'spend', 'settings', 'known', 'read', 'article', 'drill', 'level'));

-- Devices fetch what changed since their last sync.
create index if not exists records_user_updated on public.records (user_id, updated_at);

alter table public.records enable row level security;

drop policy if exists "own records: read" on public.records;
drop policy if exists "own records: add" on public.records;
drop policy if exists "own records: change" on public.records;
drop policy if exists "own records: remove" on public.records;
create policy "own records: read"   on public.records for select to authenticated using ((select auth.uid()) = user_id);
create policy "own records: add"    on public.records for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own records: change" on public.records for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own records: remove" on public.records for delete to authenticated using ((select auth.uid()) = user_id);

-- The server sets the time of every change (devices' clocks may differ), and a
-- lookup's hint depth only ever goes up: the deepest hint shown on any device wins.
create or replace function public.records_before_write() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  if tg_op = 'UPDATE' and new.kind = 'lookup' and old.data is not null and new.data is not null then
    new.data := jsonb_set(
      new.data, '{hintsShown}',
      to_jsonb(greatest(coalesce((old.data ->> 'hintsShown')::int, 1), coalesce((new.data ->> 'hintsShown')::int, 1)))
    );
  end if;
  if tg_op = 'INSERT' and (select count(*) from public.records r where r.user_id = new.user_id) >= 200000 then
    raise exception 'Too many records for one user';
  end if;
  return new;
end $$;

drop trigger if exists records_before_write on public.records;
create trigger records_before_write before insert or update on public.records
  for each row execute function public.records_before_write();

-- "Delete my account": removes the user, and with them all their records.
create or replace function public.delete_my_account() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid();
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
