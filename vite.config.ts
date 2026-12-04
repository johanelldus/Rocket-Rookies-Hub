import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// "base" muss dem Repo-Namen entsprechen, sonst findet GitHub Pages die Dateien nicht.
export default defineConfig({
  base: '/Rocket-Rookies-Hub/',
  plugins: [react(), tailwindcss()],
  build: { chunkSizeWarningLimit: 1000 },
})
