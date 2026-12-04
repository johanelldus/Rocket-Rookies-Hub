-- =====================================================================
-- 0002_schema.sql – Komplettes MVP-Datenmodell des Rocket Rookies Hub
-- Voraussetzung: 0001_basis.sql wurde ausgeführt.
-- Im Supabase SQL-Editor einmal komplett ausführen.
--
-- Grundregeln:
--   * Jede Tabelle hat id, owner_id, created_at, updated_at.
--   * owner_id wird automatisch mit der ID des eingeloggten Nutzers gefüllt.
--   * Row-Level-Security: Jeder sieht und ändert nur eigene Zeilen.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Aufzählungstypen (Enums)
--    Die Beträge der Stufen stehen in der App (src/lib/typen.ts),
--    damit Preisänderungen kein Schema-Update brauchen.
-- ---------------------------------------------------------------------
create type public.partner_stufe as enum (
  'Startschuss-Partner',
  'Loipenpartner',
  'Visierpartner',
  'Nullrunden-Partner',
  'Einzelpartner',
  'Hauptsponsor'
);

create type public.partner_status as enum (
  'Interessent',
  'in Verhandlung',
  'aktiv',
  'ausgelaufen'
);

create type public.vertrag_typ as enum ('Hauptvertrag', 'Teilvertrag');

create type public.leistung_kategorie as enum (
  'Logo/Branding',
  'Social Media',
  'Presse/Website',
  'Event/Promo',
  'Athletenauftritt',
  'Reporting',
  'Sonstiges'
);

create type public.leistung_status as enum ('offen', 'in Arbeit', 'erledigt');

create type public.schiesshand as enum ('links', 'rechts');

create type public.athlet_kontakt_typ as enum (
  'Athlet',
  'Erziehungsberechtigte/r',
  'Notfallkontakt'
);


-- ---------------------------------------------------------------------
-- 2. Tabellen
-- ---------------------------------------------------------------------

-- Partner (Sponsoren) ---------------------------------------------------
create table public.partner (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  name        text not null,
  branche     text,
  website     text,
  logo_pfad   text,
  stufe       public.partner_stufe,
  status      public.partner_status not null default 'Interessent',
  notizen     text
);

-- Ansprechpartner bei einem Partner -------------------------------------
create table public.partner_kontakt (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),

  partner_id        uuid not null references public.partner (id) on delete cascade,
  name              text not null,
  rolle             text,
  email             text,
  telefon           text,
  ist_hauptkontakt  boolean not null default false
);

-- Sponsorenverträge -----------------------------------------------------
create table public.vertrag (
  id                    uuid primary key default gen_random_uuid(),
  owner_id              uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),

  partner_id            uuid not null references public.partner (id) on delete cascade,
  typ                   public.vertrag_typ not null default 'Hauptvertrag',
  beginn                date,
  ende                  date,
  kuendigungsfrist_tage integer check (kuendigungsfrist_tage >= 0),
  volumen_geld          numeric(12, 2) check (volumen_geld >= 0),
  volumen_sach          text,
  verlaengerungsoption  boolean not null default false,
  pdf_pfad              text,
  notizen               text,

  constraint vertrag_ende_nach_beginn check (ende is null or beginn is null or ende >= beginn)
);

-- Athletinnen und Athleten ----------------------------------------------
-- (vor "leistung" angelegt, weil leistung.athlet_id darauf verweist)
-- Bewusst KEINE Gesundheitsdaten.
create table public.athlet (
  id                      uuid primary key default gen_random_uuid(),
  owner_id                uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),

  vorname                 text not null,
  nachname                text not null,
  geburtsdatum            date,
  foto_pfad               text,
  verein                  text,
  schule_ausbildung       text,
  trainingsgruppe         text,
  kaderstatus             text,
  disziplin               text,
  schiesshand             public.schiesshand,
  lizenznummer            text,
  groesse_bekleidung      text,
  groesse_rennanzug       text,
  ausweis_gueltig_bis     date,
  bildrechte_einwilligung boolean not null default false,
  bildrechte_datum        date,
  aktiv                   boolean not null default true,
  notizen                 text
);

-- Kontakte eines Athleten (Notfallkontakt: nur Name + Telefon) ----------
create table public.athlet_kontakt (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  athlet_id   uuid not null references public.athlet (id) on delete cascade,
  typ         public.athlet_kontakt_typ not null,
  name        text not null,
  telefon     text,
  email       text,

  constraint notfallkontakt_ohne_email check (typ <> 'Notfallkontakt' or email is null)
);

-- Leistungen, die WIR dem Sponsor schulden -------------------------------
create table public.leistung (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),

  vertrag_id      uuid not null references public.vertrag (id) on delete cascade,
  partner_id      uuid not null references public.partner (id) on delete cascade,
  titel           text not null,
  kategorie       public.leistung_kategorie not null default 'Sonstiges',
  soll_anzahl     integer not null default 1 check (soll_anzahl >= 0),
  ist_anzahl      integer not null default 0 check (ist_anzahl >= 0),
  faellig_am      date,
  status          public.leistung_status not null default 'offen',
  nachweis_pfad   text,
  nachweis_link   text,
  athlet_id       uuid references public.athlet (id) on delete set null,
  notizen         text
);

-- Leistungen, die der SPONSOR uns schuldet (Geld, Fahrzeug, Material) ----
create table public.gegenleistung_sponsor (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  vertrag_id   uuid not null references public.vertrag (id) on delete cascade,
  was          text not null,
  betrag       numeric(12, 2) check (betrag >= 0),
  faellig_am   date,
  eingegangen  boolean not null default false,
  notizen      text
);


-- ---------------------------------------------------------------------
-- 3. Indizes auf Fremdschlüsseln und owner_id (für schnelle Abfragen)
-- ---------------------------------------------------------------------
create index on public.partner (owner_id);
create index on public.partner_kontakt (partner_id);
create index on public.partner_kontakt (owner_id);
create index on public.vertrag (partner_id);
create index on public.vertrag (owner_id);
create index on public.athlet (owner_id);
create index on public.athlet_kontakt (athlet_id);
create index on public.athlet_kontakt (owner_id);
create index on public.leistung (vertrag_id);
create index on public.leistung (partner_id);
create index on public.leistung (athlet_id);
create index on public.leistung (owner_id);
create index on public.gegenleistung_sponsor (vertrag_id);
create index on public.gegenleistung_sponsor (owner_id);


-- ---------------------------------------------------------------------
-- 4. updated_at automatisch setzen + Row-Level-Security
--    Für jede Tabelle dieselben Schritte, daher als Schleife.
-- ---------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'partner', 'partner_kontakt', 'vertrag', 'athlet',
    'athlet_kontakt', 'leistung', 'gegenleistung_sponsor'
  ]
  loop
    -- Trigger für updated_at
    execute format(
      'create trigger setze_updated_at before update on public.%I
         for each row execute function public.setze_updated_at()', t);

    -- RLS einschalten
    execute format('alter table public.%I enable row level security', t);

    -- Eine Policy für alles: nur eigene Zeilen lesen/anlegen/ändern/löschen
    execute format(
      'create policy "nur_eigene_zeilen" on public.%I
         for all to authenticated
         using (owner_id = (select auth.uid()))
         with check (owner_id = (select auth.uid()))', t);
  end loop;
end;
$$;


-- ---------------------------------------------------------------------
-- 5. View "fristen": alle Termine in einer Liste
--    security_invoker = true  →  die RLS der Tabellen gilt auch hier.
--    Spalten: datum, art, titel, partner_id, athlet_id, bezug_id
--    Die App filtert nach Zeitraum (z. B. nächste 90 Tage).
-- ---------------------------------------------------------------------
create view public.fristen
with (security_invoker = true)
as
  -- Vertragsende
  select v.ende                          as datum,
         'Vertragsende'                  as art,
         p.name || ' – ' || v.typ        as titel,
         p.id                            as partner_id,
         null::uuid                      as athlet_id,
         v.id                            as bezug_id
  from public.vertrag v
  join public.partner p on p.id = v.partner_id
  where v.ende is not null

  union all
  -- Letzter Kündigungstag
  select v.ende - v.kuendigungsfrist_tage,
         'Kündigungsfrist',
         p.name || ' – letzter Kündigungstag',
         p.id, null, v.id
  from public.vertrag v
  join public.partner p on p.id = v.partner_id
  where v.ende is not null and v.kuendigungsfrist_tage is not null

  union all
  -- Offene Leistungen gegenüber Sponsoren
  select l.faellig_am,
         'Leistung',
         p.name || ': ' || l.titel,
         p.id, l.athlet_id, l.id
  from public.leistung l
  join public.partner p on p.id = l.partner_id
  where l.faellig_am is not null and l.status <> 'erledigt'

  union all
  -- Ausstehende Gegenleistungen der Sponsoren
  select g.faellig_am,
         'Gegenleistung Sponsor',
         p.name || ': ' || g.was,
         p.id, null, g.id
  from public.gegenleistung_sponsor g
  join public.vertrag v on v.id = g.vertrag_id
  join public.partner p on p.id = v.partner_id
  where g.faellig_am is not null and not g.eingegangen

  union all
  -- Ausweis / Reisepass läuft ab
  select a.ausweis_gueltig_bis,
         'Ausweis',
         a.vorname || ' ' || a.nachname || ' – Ausweis läuft ab',
         null, a.id, a.id
  from public.athlet a
  where a.aktiv and a.ausweis_gueltig_bis is not null

  union all
  -- Nächster Geburtstag (heute zählt mit)
  select n.naechster,
         'Geburtstag',
         a.vorname || ' ' || a.nachname || ' wird '
           || extract(year from age(n.naechster, a.geburtsdatum))::int,
         null, a.id, a.id
  from public.athlet a
  cross join lateral (
    select case
             when (a.geburtsdatum + make_interval(years => extract(year from age(current_date, a.geburtsdatum))::int))::date = current_date
               then current_date
             else (a.geburtsdatum + make_interval(years => extract(year from age(current_date, a.geburtsdatum))::int + 1))::date
           end as naechster
  ) n
  where a.aktiv and a.geburtsdatum is not null;


-- ---------------------------------------------------------------------
-- 6. Upload-Grenzen der Buckets (Dateityp + Größe)
-- ---------------------------------------------------------------------
update storage.buckets
   set file_size_limit = 2 * 1024 * 1024,
       allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
 where id in ('logos', 'athleten-fotos');

update storage.buckets
   set file_size_limit = 20 * 1024 * 1024,
       allowed_mime_types = array['application/pdf']
 where id = 'vertraege';

update storage.buckets
   set file_size_limit = 20 * 1024 * 1024,
       allowed_mime_types = array['application/pdf', 'image/png', 'image/jpeg', 'image/webp']
 where id = 'nachweise';
