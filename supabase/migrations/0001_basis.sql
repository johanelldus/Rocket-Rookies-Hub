-- =====================================================================
-- 0001_basis.sql – Grundlagen für den Rocket Rookies Hub
-- Im Supabase SQL-Editor ausführen (oder per `supabase db push`).
-- Enthält KEINE Fachtabellen – die kommen ab Iteration 1.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Trigger-Funktion: setzt updated_at bei jeder Änderung automatisch.
--    Wird später an jede Tabelle gehängt:
--    create trigger setze_updated_at before update on <tabelle>
--      for each row execute function public.setze_updated_at();
-- ---------------------------------------------------------------------
create or replace function public.setze_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 2. Private Storage-Buckets
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values
  ('logos',          'logos',          false),
  ('vertraege',      'vertraege',      false),
  ('nachweise',      'nachweise',      false),
  ('athleten-fotos', 'athleten-fotos', false)
on conflict (id) do update set public = false;

-- ---------------------------------------------------------------------
-- 3. Storage-Policies (Owner-Regel)
--    Konvention: Jeder Dateipfad beginnt mit der User-ID,
--    z. B. "<user-id>/partner/<partner-id>/logo.png".
--    Zugriff nur, wenn der erste Ordner = eigene User-ID ist.
-- ---------------------------------------------------------------------
drop policy if exists "hub_dateien_lesen"     on storage.objects;
drop policy if exists "hub_dateien_anlegen"   on storage.objects;
drop policy if exists "hub_dateien_aendern"   on storage.objects;
drop policy if exists "hub_dateien_loeschen"  on storage.objects;

create policy "hub_dateien_lesen" on storage.objects
  for select to authenticated
  using (
    bucket_id in ('logos', 'vertraege', 'nachweise', 'athleten-fotos')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "hub_dateien_anlegen" on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('logos', 'vertraege', 'nachweise', 'athleten-fotos')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "hub_dateien_aendern" on storage.objects
  for update to authenticated
  using (
    bucket_id in ('logos', 'vertraege', 'nachweise', 'athleten-fotos')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id in ('logos', 'vertraege', 'nachweise', 'athleten-fotos')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "hub_dateien_loeschen" on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('logos', 'vertraege', 'nachweise', 'athleten-fotos')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
