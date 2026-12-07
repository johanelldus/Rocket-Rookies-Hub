-- =====================================================================
-- 0006 – Keine SVG-Uploads mehr für Logos
-- SVG-Dateien können Skripte enthalten. Als <img> angezeigt sind sie
-- harmlos, direkt geöffnet nicht. Erlaubt sind nur noch Pixelbilder.
-- (Bereits hochgeladene SVG-Logos bleiben erhalten und funktionieren weiter.)
-- =====================================================================
update storage.buckets
   set allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp']
 where id in ('logos', 'athleten-fotos');
