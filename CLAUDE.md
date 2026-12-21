# Rocket Rookies Hub

Interne Web-App für die Teamleitung der **Rocket Rookies** (Biathlon-Nachwuchsteam am Bundesstützpunkt Oberwiesenthal, Träger: Olympiaförderkreis Leistungszentrum Oberwiesenthal e.V.).

Zwei Module auf einer gemeinsamen Datenbank:

1. **Sponsoring-Dashboard**: Partner, Ansprechpartner, Sponsorenverträge, Tracking der vertraglich zugesagten Gegenleistungen (Fälligkeit, Status, Nachweis).
2. **Athletenprofile**: Profile der ca. 17 Athletinnen und Athleten (Stammdaten, Kontakte, Organisatorisches, Fristen).

- Einziger Nutzer vorerst: Johan (Teamleitung). Datenmodell muss spätere Rollen (Trainer, Geschäftsführung) ohne Umbau zulassen.
- Oberflächensprache: **Deutsch**. Commit-Messages: **Deutsch**.

## Festlegungen

- Nur Rocket Rookies, **keine Elldus-Einzelathleten**.
- **Keine Gesundheitsdaten** (keine Allergien, Sportmedizin o. Ä.). Notfallkontakt = nur Name + Telefon.
- **Athletenverträge nicht** im Hub. Sponsorenverträge schon.
- **Kostenlos**: Supabase Free + GitHub Pages.

## Stack

- React + TypeScript + Vite
- React Router mit **HashRouter** (GitHub Pages kann keine Server-Rewrites)
- Tailwind CSS
- `@supabase/supabase-js` (Datenbank, Auth, Storage)
- Hosting: GitHub Pages, Deployment per GitHub Actions bei jedem Push auf `main`; `base` in `vite.config.ts` = `/Rocket-Rookies-Hub/`
- Design nach **Markenleitfaden** (liegt nicht im Repo): Schwarz `#191919` primär, Weiß sekundär, Türkis `#4cbbb6` und Lila `#664c9a` nur als Akzente. Ein-Font-System (Light/Medium/Bold), Überschriften Versalien + Bold, Seitentitel schwarz, Rubriken/Kartentitel lila, Kicker-Label türkis mit Sperrung .32 em (CSS-Klasse `kicker`), Fließtext Medium mit Zeilenhöhe 1,55. Schlicht, funktional, mobil gut nutzbar.
- Schrift: **Barlow Condensed** (OFL, Paket `@fontsource/barlow-condensed`, selbst ausgeliefert) als freier Ersatz für Korolev Condensed – Korolev bewusst nicht, weil keine Webfont-Lizenz und das Repo öffentlich ist.
- Logos (`src/assets/marke/`): nur Weiß auf dunkel / Schwarz auf hell, keine anderen Farbfassungen, keine Effekte, keine Verzerrung, Mindestabstand = Höhe des Raketen-Symbols. Kopfleiste: Wortmarke einzeilig weiß; Login: Signet rund weiß; Druck: Wortmarke einzeilig schwarz. Icons in `public/` (Signet weiß auf #191919). Originaldateien liegen lokal in `eingang/` (nicht im Repo).

## Sicherheit und Datenschutz (verbindlich)

- Repo ist **öffentlich** → **keine echten Daten** in Code, Seeds oder Commits. Testdaten nur fiktiv.
- Supabase-URL und Anon-Key nur über Umgebungsvariablen (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`): lokal `.env.local`, beim Deployment GitHub Actions Secrets. `.env*` steht in `.gitignore` (außer `.env.example` ohne Werte).
- **Niemals den `service_role`-Key** im Frontend oder im Repo.
- Supabase Auth mit E-Mail + Passwort, **öffentliche Registrierung deaktiviert** (Nutzer werden im Supabase-Dashboard angelegt).
- **RLS auf jeder Tabelle**: jede Tabelle hat `owner_id uuid default auth.uid()`; Policies erlauben Lesen/Schreiben nur bei `owner_id = auth.uid()`.
- Storage-Buckets `logos`, `vertraege`, `nachweise`, `athleten-fotos`, `vorlagen` sind **privat**; Zugriff nur über Signed URLs; gleiche Owner-Regel (Pfad beginnt mit der User-ID).
- Supabase-Region: Frankfurt (EU).
- Kontaktdaten Minderjähriger → Datensparsamkeit, nur die unten definierten Felder.
- **Content-Security-Policy** als `<meta>` (nur im Build, Plugin in `vite.config.ts`): Skripte nur von der eigenen Seite, Verbindungen nur zu `self` + `*.supabase.co`. Neue externe Dienste müssen dort ergänzt werden. Keine Inline-Skripte, kein `dangerouslySetInnerHTML`.
- Links aus Eingabefeldern nur über `sichererLink()` / `linkFehler()` (`src/lib/sicherheit.ts`) ausgeben bzw. speichern – nur http(s).
- Keine SVG-Uploads (Migration 0006), App bricht in fremden iframes ab (`main.tsx`), `referrer: no-referrer`.
- Sicherheits-Audit 07.12.2026: Ohne Login live geprüft – kein Lesen/Schreiben auf Tabellen/View, Storage leer, GraphQL aus, Registrierung aus, keine Secrets/`.env` in der Git-Historie, `npm audit` sauber.

## Datenmodell (MVP)

Schema als SQL-Migrationen in `supabase/migrations/`. Feldnamen deutsch, snake_case. Jede Tabelle zusätzlich: `id uuid pk`, `owner_id`, `created_at`, `updated_at`.

| Tabelle | Felder |
| --- | --- |
| `partner` | name, branche, website, logo_pfad, stufe (Enum: Startschuss-Partner 1.500 €, Loipenpartner 3.000 €, Visierpartner 5.000 €, Nullrunden-Partner 10.000 €, Einzelpartner, Hauptsponsor), status (Enum: Interessent, in Verhandlung, aktiv, ausgelaufen), notizen |
| `partner_kontakt` | partner_id, name, rolle, email, telefon, ist_hauptkontakt |
| `vertrag` | partner_id, typ (Enum: Hauptvertrag, Teilvertrag), beginn, ende, kuendigungsfrist_tage, volumen_geld (numeric, €), volumen_sach (Text), verlaengerungsoption (bool), pdf_pfad, notizen |
| `leistung` | vertrag_id, partner_id, titel, kategorie (Enum: Logo/Branding, Social Media, Presse/Website, Event/Promo, Athletenauftritt, Reporting, Sonstiges), soll_anzahl, ist_anzahl, faellig_am, status (Enum: offen, in Arbeit, erledigt), nachweis_pfad, nachweis_link, athlet_id (optional), notizen |
| `gegenleistung_sponsor` | vertrag_id, was (z. B. Zahlung, Fahrzeug, Material), betrag, faellig_am, eingegangen (bool), notizen |
| `athlet` | vorname, nachname, geburtsdatum, geschlecht (w/m, seit 0011), foto_pfad, verein, schule_ausbildung, trainingsgruppe, kaderstatus, disziplin, schiesshand (links/rechts), groesse_bekleidung, groesse_rennanzug, bildrechte_einwilligung (bool), bildrechte_datum, aktiv (bool), notizen |
| `athlet_kontakt` | athlet_id, typ (Enum: Athlet, Erziehungsberechtigte/r, Notfallkontakt), name, telefon, email |

**View `fristen`** (Union aller anstehenden Termine): Vertragsende, letzter Kündigungstag (`ende - kuendigungsfrist_tage`), Leistungen (`faellig_am`, nicht erledigt), Sponsor-Gegenleistungen (nicht eingegangen), Geburtstage. (Lizenznummer und Ausweis-Gültigkeit seit 0007 bewusst entfernt – werden nicht erfasst.) Die View muss mit `security_invoker = true` angelegt werden, damit RLS greift.

**Erfüllungsquote je Vertrag** = erledigte Leistungen / alle Leistungen (alternativ Σ ist_anzahl / Σ soll_anzahl).

## Bau-Reihenfolge

Eine Iteration nach der anderen; nach jeder testen und committen.

0. **Setup**: Vite-Projekt, Tailwind, Supabase-Client, Login-Seite, geschützte Routen, GitHub-Actions-Deployment auf Pages. Ziel: Login funktioniert live.
1. **Sponsoring-Kern**: Partnerliste (Stufe, Status, Vertragsende), Partner-Detailseite mit Ansprechpartnern, Verträge anlegen/bearbeiten, PDF-Upload, Logo-Upload.
2. **Leistungstracking**: Leistungen pro Vertrag; Leistungsboard über alle Partner (sortiert nach Fälligkeit, Filter Partner/Status/Kategorie); Status per Klick; Nachweis hochladen/verlinken; Erfüllungsquote je Partner.
3. **Athletenprofile**: Kaderübersicht (Kacheln/Tabelle, Filter Trainingsgruppe/Jahrgang/Kaderstatus), Profilseite mit Reitern (Stammdaten, Organisatorisches, Kontakte, Notizen), Vollständigkeits-Ampel.
4. **Startseite „Heute im Hub“**: fällige Leistungen nächste 14 Tage, Fristen nächste 90 Tage (Farbe nach 30/60/90), Athleten mit fehlenden Angaben, Kennzahlen (aktive Partner, Sponsoringvolumen der Saison, Erfüllungsquote gesamt).
5. **Absicherung und Exporte**: Backup-Button (alle Tabellen als CSV/JSON), Lehrgangs-Teilnehmerliste als CSV/PDF (Name, Jahrgang, Notfallkontakt, Größen), wöchentlicher GitHub-Actions-Ping an Supabase gegen Inaktivitäts-Pause.

6. **Wettkämpfe & Auswertung**: Ergebnis-PDF (Deutschlandpokal, eigene Test-App) oder CSV der Test-App importieren, automatische Erkennung, Vorschau, nur eigene Athlet/innen speichern; manuelle Eingabe. Danach Auswertung Gruppe + je Athlet (Sommer/Winter getrennt).

7. **Presse**: Redaktionsplan (Status Idee → in Arbeit → zur Freigabe → geplant → veröffentlicht), Archiv mit frei verschachtelbaren Ordnern und PDF-Import (nur Text, PDF wird nicht gespeichert), Reporting/Pressespiegel (Datum, Medium, Art, Journalist/in, Link, Nachweis).

8. **Social & Web**: monatliche Auswertung je Kanal (Instagram, Website) – Kennzahlen fest vorgegeben, Zahlen werden von Hand aus den Statistik-Tools übernommen.

**Später (nicht jetzt):** Partner-Report als PDF, Akquise-Pipeline, Kontakthistorie, Rollen für Trainer/GF.

## Arbeitsweise

- Vor größeren Entscheidungen (neue Bibliothek, Schema-Änderung) kurz erklären und abstimmen.
- Kleine, nachvollziehbare Commits mit deutschen Commit-Messages.
- Für Klick-Schritte in Supabase/GitHub (Projekt, Secrets, Auth, Pages) eine kurze Schritt-für-Schritt-Anleitung liefern.
- Code verständlich halten – Johan pflegt die App später selbst weiter. Lieber einfach und explizit als clever.

## Projektstand

- [x] Iteration 0 – Setup: live unter https://johanelldus.github.io/Rocket-Rookies-Hub/, Login getestet.
- [x] Iteration 1 – Sponsoring-Kern: live und getestet (Migrationen 0002 + 0003 ausgeführt). Partnerliste zeigt Laufzeit des aktuellen Vertrags.
- [x] Iteration 2 – Leistungstracking: live und getestet.
- [x] Iteration 3 – Athletenprofile + Gegenleistungen Sponsor (auf der Partnerseite je Vertrag): live und getestet. Danach: Häkchen „auch Notfallkontakt“ (0004), Bild-Performance (Bündeln/Cache/Verkleinern; Altbestand einmalig optimiert, Werkzeug wieder entfernt).
- [x] Iteration 4 – Startseite „Heute im Hub“: live und getestet. Offen: Ob `volumen_geld` Jahres- oder Gesamtbetrag ist (aktuell: volle Summe je berührter Saison).
- [ ] Iteration 5 – Absicherung und Exporte: Code fertig und deployed; Migration 0005 ausführen + Keepalive-Workflow testen ausstehend.
- [ ] Iteration 7 – Presse: deployed, Migration 0009 + Import der alten PMs ausstehend.
- [x] Iteration 8 – Social & Web: live und getestet.
- [ ] Presse-Editor + PDF-Export der PM: deployed, Migration 0012 + Vorlage ausfüllen ausstehend.
- [ ] Wertungsklassen (AK + Geschlecht): deployed, Migration 0011 + Geschlecht im Kader eintragen ausstehend.
- [ ] Iteration 6 – Wettkämpfe: Schritt 1 (Schema 0008, Import, manuelle Eingabe) live und mit echten PDFs getestet. Schritt 2 (Gruppenauswertung + Profil-Reiter „Wettkämpfe“) deployed, Test ausstehend.

## Konventionen im Code

- Migrationen: `0001_basis.sql` (updated_at-Funktion, Buckets, Storage-Policies), `0002_schema.sql` (komplettes MVP-Schema inkl. View `fristen`). `0003_rechte.sql` (GRANTs), `0004_…` (Häkchen „auch Notfallkontakt“), `0005_ping.sql` (Funktion `ping()` für Keepalive, einzige Freigabe an `anon`), `0006_keine_svg_logos.sql`, `0007_ohne_lizenz_und_ausweis.sql` (Spalten gelöscht, View ohne Ausweis), `0008_wettkaempfe.sql` (Tabellen `wettkampf`, `wettkampf_ergebnis`), `0009_presse.sql` (Tabellen `presse_ordner`, `pressemitteilung`, `veroeffentlichung`; View `fristen` + geplante PMs), `0010_social_web.sql` (Tabelle `kanal_monat`), `0011_geschlecht.sql` (Spalte `athlet.geschlecht` w/m für Wertungsklassen), `0012_presse_vorlage.sql` (Spalte `pressemitteilung.text_format`, Tabelle `presse_vorlage`, Bucket `vorlagen`). Neue Änderungen immer als neue Datei `000X_….sql`, bestehende nicht nachträglich ändern.
- **Jede neue Tabelle/View braucht ein `grant … to authenticated`** (nie an `anon`) – das Supabase-Projekt gibt neue Tabellen nicht automatisch frei, sonst „permission denied for table …“. RLS regelt dann die Zeilen.
- Typen: `src/lib/typen.ts` von Hand passend zum Schema pflegen (keine Codegenerierung). Stufen-Beträge stehen dort, nicht in der DB.
- Dateien: `src/lib/dateien.ts` (`dateiHochladen`, `dateiLoeschen`, `useSignedUrl`, `dateiOeffnen`). Pfade beginnen immer mit `<user-id>/…` – sonst greifen die Storage-Policies nicht.
- Formular-Bausteine und Button-Klassen: `src/components/Formular.tsx`.
- Hilfsfunktionen für Datum/Euro/Zahleneingabe: `src/lib/format.ts`.
- Leistungen: `src/lib/leistungen.ts` (Erfüllungsquote = erledigte / alle Leistungen; Ist/Soll nur als Fortschritt angezeigt), Liste `src/components/LeistungListe.tsx` (Status-Klick, +1), Balken `src/components/Quote.tsx`.
- Athleten: `src/lib/athleten.ts` (Alter, Jahrgang, Vollständigkeits-Ampel: rot = Geburtsdatum/Notfallkontakt/Erziehungsberechtigte bei <18/Bildrechte fehlen; gelb = Foto, Verein, Trainingsgruppe, Kaderstatus, Größen fehlen). Trainingsgruppe/Kaderstatus/Verein sind Freitext mit Vorschlagslisten (datalist).
- Notfallkontakt: nur Name + Telefon – E-Mail-Feld wird ausgeblendet, DB-Constraint erzwingt es zusätzlich.
- Erziehungsberechtigte/r kann per Häkchen `ist_notfallkontakt` zugleich Notfallkontakt sein (Migration 0004). Notfallkontakte immer über `istNotfallkontakt()` aus `typen.ts` ermitteln (wichtig für Ampel und spätere Lehrgangsliste).
- Bilder: `useSignedUrl` bündelt Link-Anfragen und cached sie 6 h (sessionStorage, wird beim Abmelden geleert). Fotos/Logos vor dem Upload mit `bildVerkleinern()` auf 512 px WebP.
- Saison: `src/lib/saison.ts` – 1. Mai bis 30. April. Sponsoringvolumen der Saison = Summe `volumen_geld` aller Verträge, deren Laufzeit die Saison berührt (nicht anteilig). Erfüllungsquote gesamt = über die Leistungen dieser Verträge.
- Startseite `src/pages/Start.tsx`: Zeitfenster als Konstanten oben (14 Tage Leistungen, 90 Tage Fristen; Farben ≤30 rot / ≤60 gelb / sonst türkis). Fristen kommen aus der View `fristen`; Karte „Fällig“ zeigt Leistungen und geplante Pressemitteilungen (nicht veröffentlicht) der nächsten 14 Tage inkl. überfälliger, mit Status-Klick; diese erscheinen unter Fristen nicht doppelt. Vergangene Fristen nur bei offenen Gegenleistungen.
- Export: `src/pages/Export.tsx` (JSON-Komplettbackup + CSV je Tabelle; Tabellenliste `TABELLEN` bei neuen Tabellen ergänzen). CSV-Helfer `src/lib/export.ts` (Semikolon, UTF-8-BOM für Excel).
- Lehrgangsliste `src/pages/athlet/Lehrgangsliste.tsx`: CSV + Druckansicht (PDF über Browser-Druck, keine PDF-Bibliothek). Layout blendet Kopf/Menü mit `print:hidden` aus.
- Keepalive: `.github/workflows/keepalive.yml` ruft Mo + Do `rpc/ping` auf. GitHub deaktiviert geplante Workflows nach 60 Tagen ohne Repo-Aktivität → dann in „Actions“ wieder aktivieren.
- Beim Löschen von Partner/Vertrag: Datei-Pfade vorher ermitteln, Dateien erst NACH erfolgreichem DB-Löschen entfernen.
- Seiten unter `src/pages/<modul>/`, Routen in `src/App.tsx`, Menü in `src/components/Layout.tsx`.
- Datenzugriff direkt mit `supabase.from(...)` in den Seiten (kein zusätzlicher State-Manager).
- Wettkämpfe: Seiten `src/pages/wettkampf/`, Erkennung `src/lib/wettkampf/parser.ts` (reine Logik, ohne Supabase – Formate: DSV-Deutschlandpokal-Ergebnisliste und Test-App als PDF/CSV), PDF-Text über `pdfText.ts` (pdf.js, dynamisch geladen, läuft komplett im Browser). **Die PDF wird nicht gespeichert**, und es werden **nur Ergebnisse eigener Athlet/innen** übernommen (Zuordnung über Name + Jahrgang, in der Vorschau korrigierbar). Bezugswerte (Teilnehmer, Siegerzeit, beste Laufzeit, Laufrang) werden beim Import aus der ganzen Altersklasse berechnet und am Ergebnis gespeichert. `fehler` = Fehler je Schießeinlage, Reihenfolge wie `wettkampf.auflage` (z. B. `llss`). Laufzeit-Vergleiche nutzen Netto-Laufzeit, falls vorhanden. Sommer = Skiroller/Cross, Winter = Ski (`istSommer()`). Zeiten in Sekunden (numeric), Anzeige mit `zeitText()`. **Rückstände/Platz immer je Wertungsklasse** (DSV: Jugend I AK16 w/m, Jugend I AK17 w/m, Jugend II AK18/19 w/m) – nie bezogen auf die eigene Gruppe. DP-Listen haben je Klasse einen Block (Werte aus der Liste). Test-App-Listen werten alle zusammen und haben nur „AK18“ ohne w/m → `testWertungBerechnen()` verwirft Platz/Rückstand der Liste und rechnet je `wertungsklasse(ak, athlet.geschlecht)` neu (beim Import und per Knopf „Je AK neu berechnen“ auf der Wettkampfseite). Namensabgleich `zuordnen()`: Nachname in Versalien inkl. ß („GROß“, `istVersal()`), Jahrgang zuerst; passt der Jahrgang nicht, reicht ein eindeutiger Name (Hinweis im Import). Erneuter Import eines vorhandenen Wettkampfs (gleiches Datum/Name/Art) ergänzt nur fehlende Ergebnisse.
- Auswertung: Rechenlogik `src/lib/wettkampf/auswertung.ts` (`kennzahlen()`: Trefferquote gesamt/liegend/stehend bei 5 Schuss je Einlage, Null-Fehler-Quote, Ø Rückstand %, Ø Lauf-Rückstand %, Ø Platz/Laufrang relativ = Platz ÷ Teilnehmer, DP-Punkte, Ø Schießzeit). Filter immer Saison + Sommer/Winter getrennt, optional ohne Testwettkämpfe. Gruppenseite `/wettkaempfe/auswertung`, Profil-Reiter `AthletWettkaempfe.tsx` (vergleicht mit allen Ergebnissen der Gruppe im selben Zeitraum; Reiter per `?reiter=Wettkämpfe` vorwählbar). Einzelnes Rennen (`WettkampfDetail.tsx`): Karte „Rückstand auf Platz 1“ – Gesamtzeit- und Lauf-Rückstand in % zur Sieger- bzw. besten Laufzeit der Altersklasse als Balken (gemeinsame Skala), Ø und Bestwert des Teams; `rueckstandProzent()`/`laufRueckstandProzent()` rechnen aus Sieger-/Bestzeit nach, falls der %-Wert fehlt. Platzierungen (`platzierungen()`, `PlatzierungsUebersicht`): Siege, Podien (Top 3), Top 6, Top 10 kumulativ, **nur offizielle Winterwettkämpfe** (`istOffiziellWinter()`: Ski + kein Testwettkampf), je Saison + alle Saisons; auf der Wettkampfliste mit Tabelle je Athlet/in, im Profil-Reiter für die Person. Diagramm `src/components/Verlauf.tsx`: eigenes SVG (keine Chart-Bibliothek), eine Linie in Lila + gestrichelte Bezugslinie, Tooltip bei Hover/Tippen.
- Presse: Seiten `src/pages/presse/` (Reiter `PresseNav`), Logik `src/lib/presse/`. Eine PM = ein Datensatz; Redaktionsplan = Status ≠ veröffentlicht, Archiv = veröffentlicht. Textformat (`text.ts`): Leerzeile = Absatz, `## ` = Zwischenüberschrift, `---` = Trennlinie, danach klein (Ort/Datum, Sponsor-Fußzeile); angezeigt nur über `<PmText>`, kein HTML. PDF-Import: `pdfStuecke.ts` liest Textstücke mit Schriftgröße/Schrift, `erkennung.ts` erkennt Titel (größere Schrift), Absätze (größerer Zeilenabstand), Zwischenüberschriften (Titelschrift bzw. kurze Zeile mit „:“), Kleingedrucktes und „Ort, den TT.MM.JJJJ Autor“; Ergebnislisten werden erkannt und nicht vorausgewählt. Ordner: `presse_ordner.eltern_id` (Löschen entfernt Unterordner, PMs landen in „Ohne Ordner“). Nachweise der Veröffentlichungen im Bucket `nachweise` unter `<user-id>/presse/…`. PDF-Öffnen gemeinsam über `src/lib/pdf.ts` (auch für den Wettkampf-Import).
- PM-Editor und Export: `PmEditor.tsx` (TipTap, wird nur bei Bedarf geladen; `nurLesen` = Leseansicht). Formatierter Text liegt als JSON in `text_format`; `text` wird beim Speichern immer mitgeschrieben (Suche, Vorschau, Kopieren). Umwandlung in beide Richtungen: `dokument.ts`; ältere PMs ohne `text_format` werden beim Öffnen umgewandelt. „Export der PM (PDF)“: `pdfInhalt.ts` beschreibt das Layout (Maße, Schriftgrößen – hier das Format ändern), `pdfExport.ts` lädt Vorlage/Schrift und erzeugt die Datei im Browser (pdfmake). Logos auf jeder Seite, Fußtext nur auf der letzten. Fußtext, Sponsor-Logo und Schrift (Verdana, vier Schnitte) pflegt Johan unter Presse → Vorlage; sie liegen im privaten Bucket `vorlagen` und gehören **nicht ins öffentliche Repo** (Verdana ist lizenzpflichtig). Fehlt ein Schnitt, wird DejaVu Sans verwendet. Tabellen: TipTap `TableKit`, im PDF `tabelleZuPdf()` (Spaltenbreiten, verbundene Zellen, Kopfzeile wiederholt sich), in `text` als „a | b“ je Zeile. Seitenenden im Editor (`Seitenenden.tsx`): 0,5 s nach jeder Eingabe wird das echte PDF-Layout berechnet und die Umbrüche daraus als Linien gezeigt – keine eigene Schätzung. Neue Formate im Editor müssen auch in `pdfInhalt.ts` ergänzt werden.
- Social & Web: Kanäle und Kennzahlen stehen in `src/lib/kanaele.ts` (`KANAELE`; Arten zahl/dauer/text). Eine Zeile `kanal_monat` je Kanal + Monat (immer der 1.), Werte als JSON in `werte` → Kennzahl ergänzen ohne Migration, `schluessel` bestehender Kennzahlen nie umbenennen. Seiten `src/pages/kanaele/` (Übersicht `/kanaele?kanal=…` mit Saison, Kacheln + Vergleich zum Vormonat, Verlauf, Monatstabelle; Formular `/kanaele/:kanal/:monat` mit Vormonatswerten als Orientierung). Insights oben: „Saison gesamt“ über die abgeschlossenen Monate (`saisonWert()`: Summe, Ø bei Dauer, letzter Stand bei Followerstand, häufigster Text) und der zuletzt abgeschlossene Monat mit Vergleich zum Vormonat; der laufende Monat zählt nicht. Startseite erinnert unter „Fällig“, wenn der Vormonat für einen Kanal fehlt. Instagram: `follower` = **neue Follower im Monat** (Zuwachs, darf negativ sein); `follower_stand` muss nur in einem Monat eingetragen werden, die übrigen Monate rechnet `staendeBerechnen()` über den Zuwachs vor/zurück (bricht bei fehlenden Monaten ab; berechnete Werte kursiv/„berechnet“).
- Git-Autor im Repo: `johanelldus <johanelldus@users.noreply.github.com>` (keine private E-Mail im öffentlichen Repo).
