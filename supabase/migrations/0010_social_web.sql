-- =====================================================================
-- 0010 – Social & Web: monatliche Auswertung
--
-- kanal_monat   eine Zeile je Kanal (z. B. Instagram, Website) und Monat.
--               Welche Kennzahlen es gibt, steht im Code
--               (src/lib/kanaele.ts) – die Werte liegen als JSON in
--               "werte", z. B. {"follower": 812, "reichweite": 5400}.
--               So kann man Kennzahlen ergänzen, ohne die DB zu ändern.
-- =====================================================================

create table public.kanal_monat (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  kanal       text not null check (length(trim(kanal)) > 0),
  monat       date not null check (extract(day from monat) = 1),   -- immer der 1. des Monats
  werte       jsonb not null default '{}'::jsonb check (jsonb_typeof(werte) = 'object'),
  notizen     text,                                                -- z. B. Top-Beitrag, Besonderheiten
  unique (owner_id, kanal, monat)
);
create index on public.kanal_monat (kanal, monat);

-- updated_at, RLS, Rechte (wie bei allen Tabellen)
create trigger setze_updated_at before update on public.kanal_monat
  for each row execute function public.setze_updated_at();

alter table public.kanal_monat enable row level security;

create policy "nur_eigene_zeilen" on public.kanal_monat
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

grant select, insert, update, delete on public.kanal_monat to authenticated;
revoke all on public.kanal_monat from anon;
