-- =====================================================================
-- 0005_ping.sql – Lebenszeichen gegen das Pausieren des Gratis-Projekts
--
-- Supabase pausiert Free-Projekte nach einigen Tagen ohne Aktivität.
-- Die GitHub Action ".github/workflows/keepalive.yml" ruft diese Funktion
-- regelmäßig auf. Sie liest KEINE Daten und gibt nur 'ok' zurück –
-- deshalb darf sie auch ohne Login (Rolle anon) aufgerufen werden.
-- =====================================================================

create or replace function public.ping()
returns text
language sql
stable
set search_path = ''
as $$
  select 'ok'::text;
$$;

revoke all on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;
