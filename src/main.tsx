import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'

// Schutz gegen Clickjacking: Läuft die App in einem fremden iframe, nichts anzeigen.
// (GitHub Pages erlaubt keinen X-Frame-Options-Header, deshalb hier im Code.)
if (window.top !== window.self) {
  throw new Error('Rocket Rookies Hub darf nicht eingebettet werden.')
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
