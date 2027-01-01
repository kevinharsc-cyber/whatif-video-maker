-- PROJEKT KEVIN: Datenbank, privater Fotospeicher und Schritte-Schnittstelle.
-- Vorher unter "Authentication > Users" genau einen Nutzer anlegen. Darf mehrfach ausgeführt werden.

create table if not exists public.kevin_owner (
  einzig     boolean primary key default true check (einzig),
  user_id    uuid not null references auth.users (id) on delete cascade,
  token_hash text
);
alter table public.kevin_owner enable row level security;   -- keine Regel = von außen nicht lesbar
revoke all on public.kevin_owner from anon, authenticated;

do $$
declare n int;
begin
  if not exists (select 1 from public.kevin_owner) then
    select count(*) into n from auth.users;
    if n = 0 then raise exception 'Bitte zuerst unter Authentication > Users deinen Nutzer anlegen.'; end if;
    if n > 1 then raise exception 'Es gibt % Nutzer. Bitte fremde Nutzer zuerst löschen.', n; end if;
    insert into public.kevin_owner (user_id) select id from auth.users;
  end if;
end $$;

create or replace function public.kevin_ist_besitzer() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.kevin_owner where user_id = (select auth.uid())) $$;
revoke all on function public.kevin_ist_besitzer() from public, anon;
grant execute on function public.kevin_ist_besitzer() to authenticated;

-- Alle Einträge (Gewicht, Sport, Mahlzeiten ...) liegen in einer Tabelle.
create table if not exists public.kevin_items (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id         text not null check (length(id) <= 80),
  kind       text not null check (length(kind) <= 20),
  day        date,
  data       jsonb not null default '{}',
  deleted    boolean not null default false,
  updated_at timestamptz not null default now(),
  server_at  timestamptz not null default clock_timestamp(),
  primary key (user_id, id)
);
create index if not exists kevin_items_server on public.kevin_items (user_id, server_at);

-- Ältere Stände dürfen neuere nicht überschreiben.
create or replace function public.kevin_stempel() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then return null; end if;
  new.server_at := clock_timestamp();
  return new;
end $$;
drop trigger if exists kevin_stempel on public.kevin_items;
create trigger kevin_stempel before insert or update on public.kevin_items
  for each row execute function public.kevin_stempel();

alter table public.kevin_items enable row level security;
revoke all on public.kevin_items from anon;
grant select, insert, update, delete on public.kevin_items to authenticated;
drop policy if exists kevin_nur_ich on public.kevin_items;
create policy kevin_nur_ich on public.kevin_items for all to authenticated
  using (user_id = (select auth.uid()) and (select public.kevin_ist_besitzer()))
  with check (user_id = (select auth.uid()) and (select public.kevin_ist_besitzer()));

-- Privater Fotospeicher
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('kevin', 'kevin', false, 10485760, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 10485760, allowed_mime_types = array['image/jpeg'];
drop policy if exists kevin_fotos_nur_ich on storage.objects;
create policy kevin_fotos_nur_ich on storage.objects for all to authenticated
  using (bucket_id = 'kevin' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.kevin_ist_besitzer()))
  with check (bucket_id = 'kevin' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.kevin_ist_besitzer()));

-- Schritte aus Apple Health: Der iPhone-Kurzbefehl meldet sich mit einem geheimen Code.
-- Mit dem Code kann man nur Schritte eintragen, nichts lesen.
create or replace function public.kevin_neuer_code() returns text
language plpgsql security definer set search_path = '' as $$
declare c text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not public.kevin_ist_besitzer() then raise exception 'Kein Zugriff' using errcode = '42501'; end if;
  update public.kevin_owner set token_hash = encode(sha256(convert_to(c, 'UTF8')), 'hex') where einzig;
  return c;
end $$;
revoke all on function public.kevin_neuer_code() from public, anon;
grant execute on function public.kevin_neuer_code() to authenticated;

create or replace function public.kevin_schritte(code text, tag text, schritte text) returns text
language plpgsql security definer set search_path = '' as $$
declare u uuid; d date; z text := regexp_replace(coalesce(schritte, ''), '[^0-9.,]', '', 'g'); n int;
begin
  select user_id into u from public.kevin_owner
   where token_hash = encode(sha256(convert_to(coalesce(code, ''), 'UTF8')), 'hex');
  if u is null then raise exception 'Code ungültig' using errcode = '42501'; end if;
  if tag ~ '^\d{4}-\d{2}-\d{2}' then d := left(tag, 10)::date;
  elsif tag ~ '^\d{1,2}\.\d{1,2}\.\d{4}' then d := to_date(substring(tag from '^\d{1,2}\.\d{1,2}\.\d{4}'), 'DD.MM.YYYY');
  else raise exception 'Datum nicht lesbar: %', left(tag, 40); end if;
  if z ~ ',' and z !~ '^\d{1,3}(,\d{3})+$' then z := replace(replace(z, '.', ''), ',', '.');  -- 8.432,5
  elsif z ~ '^\d{1,3}([.,]\d{3})+$' then z := regexp_replace(z, '[.,]', '', 'g');             -- 8.432
  end if;
  if z !~ '^\d+(\.\d*)?$' then raise exception 'Schritte nicht lesbar'; end if;
  n := round(z::numeric);
  if n > 200000 or d > current_date + 1 or d < current_date - 400 then raise exception 'Wert außerhalb des erlaubten Bereichs'; end if;
  insert into public.kevin_items (user_id, id, kind, day, data, updated_at)
  values (u, 'steps:' || d, 'steps', d, jsonb_build_object('steps', n, 'source', 'health'), clock_timestamp())
  on conflict (user_id, id) do update
    set data = excluded.data, deleted = false, updated_at = greatest(excluded.updated_at, public.kevin_items.updated_at);
  return 'ok ' || d || ' ' || n;
end $$;
revoke all on function public.kevin_schritte(text, text, text) from public;
grant execute on function public.kevin_schritte(text, text, text) to anon, authenticated;

select 'Fertig. PROJEKT KEVIN ist eingerichtet.' as ergebnis;
