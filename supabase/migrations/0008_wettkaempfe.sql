-- =====================================================================
-- 0008_wettkaempfe.sql – Wettkämpfe und Ergebnisse für die Auswertung
--
-- Gespeichert werden NUR Ergebnisse der eigenen Athlet/innen.
-- Von allen anderen Startern nur Bezugswerte (Siegerzeit, beste Laufzeit,
-- Teilnehmerzahl). Die Ergebnis-PDF selbst wird nicht gespeichert.
-- =====================================================================

create type public.wettkampf_art as enum (
  'Sprint', 'Einzel', 'Kurzeinzel', 'Verfolgung', 'Massenstart', 'Supersprint', 'Sonstiges'
);
-- Ski = Winter; Skiroller und Cross = Sommer (werden getrennt ausgewertet)
create type public.wettkampf_untergrund as enum ('Ski', 'Skiroller', 'Cross');
create type public.wettkampf_kategorie as enum ('Deutschlandpokal', 'Alpencup', 'Testwettkampf', 'Sonstiges');
create type public.ergebnis_status as enum ('Ziel', 'DNF', 'DNS', 'DSQ');

create table public.wettkampf (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  datum         date not null,
  name          text not null,                 -- z. B. "1. DSV Deutschlandpokal"
  ort           text,
  art           public.wettkampf_art not null,
  untergrund    public.wettkampf_untergrund not null,
  kategorie     public.wettkampf_kategorie not null,
  auflage       text check (auflage ~ '^[ls]*$'),  -- Schießreihenfolge, z. B. 'ls', 'lsls', 'llss'
  strafrunde_s  numeric(6, 1) check (strafrunde_s >= 0), -- optional, nachträglich eintragbar
  quelle        text,                           -- z. B. "PDF Deutschlandpokal: Endergebnis_Sprint.pdf"
  notizen       text
);

create table public.wettkampf_ergebnis (
  id                       uuid primary key default gen_random_uuid(),
  owner_id                 uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),

  wettkampf_id             uuid not null references public.wettkampf (id) on delete cascade,
  athlet_id                uuid not null references public.athlet (id) on delete cascade,
  altersklasse             text,
  startnummer              integer,
  status                   public.ergebnis_status not null default 'Ziel',
  platz                    integer check (platz > 0),
  teilnehmer               integer check (teilnehmer > 0),  -- Finisher in der Altersklasse
  fehler                   integer[] check (fehler <@ array[0, 1, 2, 3, 4, 5]), -- je Schießeinlage
  strafzeit_s              numeric(8, 1),
  laufzeit_s               numeric(8, 1),
  gesamtzeit_s             numeric(8, 1),
  rueckstand_s             numeric(8, 1),
  rueckstand_prozent       numeric(6, 2),
  lauf_rueckstand_s        numeric(8, 1),
  lauf_rueckstand_prozent  numeric(6, 2),
  laufrang                 integer check (laufrang > 0),
  punkte                   integer,
  schiesszeit_s            numeric(8, 1),   -- nur wenn in der Liste vorhanden (Test-App)
  rundenzeiten_s           numeric(8, 1)[], -- dito
  netto_laufzeit_s         numeric(8, 1),   -- dito oder nachträglich eingetragen
  siegerzeit_s             numeric(8, 1),   -- Bezugswert
  beste_laufzeit_s         numeric(8, 1),   -- Bezugswert
  notizen                  text,

  unique (wettkampf_id, athlet_id)
);

create index on public.wettkampf (owner_id);
create index on public.wettkampf (datum);
create index on public.wettkampf_ergebnis (owner_id);
create index on public.wettkampf_ergebnis (wettkampf_id);
create index on public.wettkampf_ergebnis (athlet_id);

do $$
declare
  t text;
begin
  foreach t in array array['wettkampf', 'wettkampf_ergebnis']
  loop
    execute format(
      'create trigger setze_updated_at before update on public.%I
         for each row execute function public.setze_updated_at()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "nur_eigene_zeilen" on public.%I
         for all to authenticated
         using (owner_id = (select auth.uid()))
         with check (owner_id = (select auth.uid()))', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end;
$$;
