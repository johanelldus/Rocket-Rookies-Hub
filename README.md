# Rocket Rookies Hub

Interne Web-App der Teamleitung der Rocket Rookies (Sponsoring-Dashboard + Athletenprofile).
React + TypeScript + Vite, Tailwind CSS, Supabase, gehostet auf GitHub Pages.

> Dieses Repo ist öffentlich. **Keine echten Daten, keine Keys committen.**

## Lokal starten

```bash
npm install
cp .env.example .env.local   # Werte aus Supabase eintragen
npm run dev
```

## Einrichtung (einmalig)

### Supabase
1. Auf supabase.com **New project** anlegen, Region **Central EU (Frankfurt)**, sicheres DB-Passwort speichern.
2. **Authentication → Sign In / Providers**: „Allow new users to sign up“ **ausschalten**. E-Mail-Provider bleibt aktiv.
3. **Authentication → Users → Add user → Create new user**: eigene E-Mail + Passwort, „Auto Confirm User“ anhaken.
4. **SQL Editor**: alle Dateien aus `supabase/migrations/` der Reihe nach (0001, 0002, …) einfügen und jeweils **Run**.
5. **Project Settings → API** (bzw. „API Keys“): `Project URL` und den **anon / publishable** Key kopieren. **Nicht** den `service_role`/secret Key!
6. **Authentication → URL Configuration**: Site URL = `https://johanelldus.github.io/Rocket-Rookies-Hub/`.

### GitHub
1. Repo → **Settings → Secrets and variables → Actions → New repository secret**:
   - `VITE_SUPABASE_URL` = Project URL
   - `VITE_SUPABASE_ANON_KEY` = anon / publishable Key
2. **Settings → Pages → Build and deployment → Source: „GitHub Actions“**.
3. Auf `main` pushen → unter **Actions** läuft „Deploy auf GitHub Pages“.
4. App: https://johanelldus.github.io/Rocket-Rookies-Hub/

### Keepalive
Der Workflow „Supabase wach halten“ pingt Supabase Mo + Do, damit das Gratis-Projekt nicht pausiert.
GitHub deaktiviert geplante Workflows nach 60 Tagen ohne Aktivität im Repo – dann kommt eine Mail;
unter **Actions → Supabase wach halten → Enable workflow** wieder einschalten.
