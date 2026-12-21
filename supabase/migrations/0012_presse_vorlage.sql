-- =====================================================================
-- 0012 – Pressemitteilungen: formatierter Text und Export-Vorlage
--
-- pressemitteilung.text_format  formatierter Text aus dem Editor (JSON).
--                               "text" bleibt als reiner Text bestehen
--                               (Suche, Anreißer, ältere PMs).
-- presse_vorlage                eine Zeile: Fußtext, Sponsor-Logo und
--                               Schriftdateien für den PDF-Export.
-- Bucket "vorlagen"             privat, nur PNG und Schriftdateien.
-- =====================================================================

-- 1. Formatierter Text
alter table public.pressemitteilung
  add column text_format jsonb check (jsonb_typeof(text_format) = 'object');

-- 2. Vorlage (höchstens eine Zeile je Nutzer)
create table public.presse_vorlage (
  id                          uuid primary key default gen_random_uuid(),
  owner_id                    uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  created_at                  timestamptz not null default now(),
  updated_at                  timestamptz not null default now(),

  fusstext                    text,   -- kleiner Text am Ende der letzten Seite
  logo_pfad                   text,   -- Sponsor-Logo oben links (PNG)
  schrift_normal_pfad         text,
  schrift_fett_pfad           text,
  schrift_kursiv_pfad         text,
  schrift_fett_kursiv_pfad    text
);

create trigger setze_updated_at before update on public.presse_vorlage
  for each row execute function public.setze_updated_at();

alter table public.presse_vorlage enable row level security;

create policy "nur_eigene_zeilen" on public.presse_vorlage
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

grant select, insert, update, delete on public.presse_vorlage to authenticated;
revoke all on public.presse_vorlage from anon;

-- 3. Privater Bucket mit derselben Owner-Regel wie in 0001
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vorlagen', 'vorlagen', false, 5242880, array['image/png', 'font/ttf'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "hub_vorlagen_eigene" on storage.objects
  for all to authenticated
  using (bucket_id = 'vorlagen' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'vorlagen' and (storage.foldername(name))[1] = (select auth.uid())::text);
