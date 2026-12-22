import { useSyncExternalStore } from 'react'
import { callFunction } from '../lib/functions'
import { radius, size } from '../styles/tokens'
import { zoneElargie } from '../ui/appui'
import Appuyable from '../ui/Appuyable'
import Boite from '../ui/Boite'
import { creerLecteur } from './lecteur'
import Pochette from './Pochette'

const lecteur = creerLecteur({
  chercherUrl: async (id) => {
    const reponse = await callFunction('meloflow', { action: 'extrait', id })
    return typeof reponse?.url === 'string' ? reponse.url : null
  },
  creerAudio: () => new Audio(),
})

// Le son s'arrête en changeant de page.
if (typeof window !== 'undefined') window.addEventListener('hashchange', () => lecteur.arreter())

/** Statut de lecture d'un titre : 'charge', 'joue', 'absent' ou null. */
const useLecture = (id) => {
  const etat = useSyncExternalStore(lecteur.abonner, lecteur.etat)
  return etat.id === id ? etat.statut : null
}

// Icônes pleines aux coins arrondis (retour d'Alexis du 19 décembre 2026).
const Triangle = ({ taille }) => (
  <svg width={taille} height={taille} viewBox="0 0 24 24" aria-hidden fill="#fff">
    <path d="M7.5 5.2v13.6a1.2 1.2 0 0 0 1.8 1l11-6.8a1.2 1.2 0 0 0 0-2L9.3 4.2a1.2 1.2 0 0 0-1.8 1z" />
  </svg>
)
const Pause = ({ taille }) => (
  <svg width={taille} height={taille} viewBox="0 0 24 24" aria-hidden fill="#fff">
    <rect x="5.5" y="4.5" width="4.5" height="15" rx="1.8" />
    <rect x="14" y="4.5" width="4.5" height="15" rx="1.8" />
  </svg>
)

/**
 * Pochette d'un titre qui lance son extrait de 30 s (variante B, choix d'Alexis du
 * 19 décembre 2026) : triangle blanc posé sur la pochette ; en lecture, la pochette
 * s'assombrit et montre la pause. Sans extrait chez Deezer, le triangle s'efface.
 */
const PochetteLecture = ({ titre, taille = 42, rayon }) => {
  const statut = useLecture(titre.id)
  const actif = statut === 'joue' || statut === 'charge'
  // Zone à toucher de 44 px autour d'une petite pochette.
  const debord = (parseInt(size.cible, 10) - taille) / 2
  const icone = Math.min(Math.round(taille * 0.38), 44)
  return (
    <Appuyable
      aria-label={actif ? `Arrêter ${titre.nom}` : `Écouter un extrait de ${titre.nom}`}
      aria-pressed={actif}
      onClick={(e) => {
        e.stopPropagation()
        lecteur.basculer(titre.id)
      }}
      sx={{ flexShrink: 0, borderRadius: rayon ?? radius.small, zIndex: 1, ...(debord > 0 ? zoneElargie(`${debord}px`) : null) }}
    >
      <Pochette image={titre.image} taille={taille} rayon={rayon} />
      <Boite aria-hidden sx={{
        position: 'absolute', inset: 0, borderRadius: 'inherit', display: 'flex', alignItems: 'center', justifyContent: 'center',
        bgcolor: actif ? 'rgba(0, 0, 0, 0.45)' : 'transparent',
        filter: actif ? 'none' : 'drop-shadow(0 1px 2px rgba(0, 0, 0, 0.45))',
        opacity: statut === 'absent' ? 0.35 : 1,
        transition: 'background-color 150ms',
      }}>
        {/* Extrait en route : icône fixe et atténuée, pleine quand le son part. */}
        <Boite component="span" sx={{ display: 'flex', opacity: statut === 'charge' ? 0.5 : 1 }}>
          {actif ? <Pause taille={icone} /> : <Triangle taille={icone} />}
        </Boite>
      </Boite>
    </Appuyable>
  )
}

export default PochetteLecture
