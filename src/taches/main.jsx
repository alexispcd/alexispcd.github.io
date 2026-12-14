import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../index.css'
import { suivreHauteurEcran } from '../lib/hauteurEcran'

suivreHauteurEcran()
import App from './App.jsx'

// Sans cet écouteur vide et passif, :active ne réagit pas au doigt sur iPhone.
document.addEventListener('touchstart', () => {}, { passive: true })

// Service worker propre à Tâches, limité à /taches/ (public/taches/sw.js).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('/taches/sw.js', { scope: '/taches/' }).catch((err) => {
    console.error('[taches] service worker', err)
  })
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
