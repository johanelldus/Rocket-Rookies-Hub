import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * Content-Security-Policy (nur im fertigen Build, im Entwicklungsmodus würde sie Vite stören).
 * GitHub Pages kann keine eigenen HTTP-Header setzen – deshalb als <meta>-Tag.
 * Wirkung: Der Browser führt nur Skripte von der eigenen Seite aus und
 * schickt Daten nur an die eigene Seite und an Supabase.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'", // für style="width: …" bei Fortschrittsbalken
  "img-src 'self' data: blob: https://*.supabase.co",
  "font-src 'self'",
  "connect-src 'self' https://*.supabase.co",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ')

function sicherheitsHeader(): Plugin {
  return {
    name: 'sicherheits-header',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(
        '<meta charset="UTF-8" />',
        `<meta charset="UTF-8" />
    <meta http-equiv="Content-Security-Policy" content="${CSP}" />
    <meta name="referrer" content="no-referrer" />`,
      )
    },
  }
}

// "base" muss dem Repo-Namen entsprechen, sonst findet GitHub Pages die Dateien nicht.
export default defineConfig({
  base: '/Rocket-Rookies-Hub/',
  plugins: [react(), tailwindcss(), sicherheitsHeader()],
  build: { chunkSizeWarningLimit: 1000 },
})
