import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import Porte from './Porte.jsx'

// Pepettes, servi sur /pepettes/ : la carte (scripts classiques de public/pepettes/lib/,
// hors du build) n'est chargée qu'une fois la connexion et le module vérifiés par la Porte.

// Sans cet écouteur vide et passif, :active ne réagit pas au doigt sur iPhone.
document.addEventListener('touchstart', () => {}, { passive: true })

// Service worker propre à Pepettes, limité à /pepettes/ (public/pepettes/sw.js).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('/pepettes/sw.js', { scope: '/pepettes/' }).catch((err) => {
    console.error('[pepettes] service worker', err)
  })
}

const SCRIPTS = ['maplibre-gl.js', 'pmtiles.js', 'basemaps.js', 'carte.js']

// Un script après l'autre : chacun lit ce que le précédent a posé sur window.
const charger = (nom) => new Promise((resolve, reject) => {
  const script = document.createElement('script')
  script.src = `/pepettes/lib/${nom}`
  script.onload = resolve
  script.onerror = () => reject(new Error(`script ${nom}`))
  document.body.appendChild(script)
})

const conteneur = document.getElementById('porte')
const racine = createRoot(conteneur)
let ouverte = false

const ouvrir = async () => {
  if (ouverte) return
  ouverte = true
  // Appelée depuis un effet de la Porte : on la démonte une fois ce rendu fini.
  await new Promise((resolve) => setTimeout(resolve))
  // La Porte part avec ses styles globaux, puis la page retrouve ses couleurs.
  racine.unmount()
  conteneur.remove()
  document.body.classList.remove('dark')
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', '#eef0f2'))
  try {
    for (const nom of SCRIPTS) await charger(nom)
  } catch (err) {
    console.error('[pepettes] carte', err)
    document.getElementById('err')?.classList.add('show')
  }
}

racine.render(
  <StrictMode>
    <Porte onOuvrir={ouvrir} />
  </StrictMode>,
)
