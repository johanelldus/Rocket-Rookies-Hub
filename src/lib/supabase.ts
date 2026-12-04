import { createClient } from '@supabase/supabase-js'

// Werte kommen aus .env.local (lokal) bzw. GitHub Actions Secrets (Deployment).
const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !anonKey) {
  throw new Error(
    'Supabase-Konfiguration fehlt: VITE_SUPABASE_URL und VITE_SUPABASE_ANON_KEY in .env.local setzen (siehe .env.example).',
  )
}

export const supabase = createClient(url, anonKey)
