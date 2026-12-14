import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Box, Typography } from '@mui/material'
import BoutonIcone from '../ui/BoutonIcone'
import FeuilleFlottante from '../ui/FeuilleFlottante'
import Pastille from '../ui/Pastille'
import { ChevronRetour, TroisPoints } from '../ui/Icones'
import { radius, space } from '../styles/tokens'
import { DURATION, transition } from '../styles/motion'
import { FLOTTANT } from '../ui/barreFlottante'
import { HAUT_BARRE, HAUTEUR_BARRE_HAUT, MARGE_BARRE_HAUT } from '../ui/barreHaut'

// Hauteur de la barre du haut sous l'inset haut de l'iPhone (16 px d'écart, boutons
// de 44 px). Lue par les éléments fixes qui se posent sous elle (feuilles, loader).
export const HEADER_HEIGHT = HAUTEUR_BARRE_HAUT
// Bas de la barre depuis le haut de l'écran, inset compris : marge haute des pages.
export { HAUT_BARRE }

const CAPSULE = { ...FLOTTANT, borderRadius: radius.pill, pointerEvents: 'auto' }
const ANIM = { transition: transition(['opacity', 'transform'], DURATION.fade), '@media (prefers-reduced-motion: reduce)': { transition: 'none' } }

/**
 * Barre du haut des pages de module (lot « header C », 14 décembre 2026) : aucun fond,
 * le contenu défile dessous et sous l'heure. Boutons flottants en capsules floutées
 * (comme la BarreBas), à 16 px sous l'inset haut :
 * - à gauche, le rond retour (onBack, label « Retour ») ;
 * - au centre, le titre dans une capsule, seulement quand `titreVisible` est faux (le
 *   grand titre de la page est sorti de l'écran, ou la page n'en a pas) ;
 * - à droite, une capsule avec la pastille facultative (« 2 / 9 » de l'assistant), les
 *   trois points s'il y a des actions, puis le bouton à l'initiale du compte.
 * Props : titre, actions ([{ label, onClick, disabled }] dans une FeuilleFlottante,
 * titreActions son titre), pastille, compte ({ initiale, onClick }), onBack,
 * titreVisible, feuilleDouce (Tâches). La feuille se ferme au changement de route.
 */
const AppHeader = ({ titre, actions = [], titreActions, pastille, compte, onBack, titreVisible = false, feuilleDouce = false, sx = {} }) => {
  const [ouverte, setOuverte] = useState(false)

  // AppHeader n'est jamais démonté : ajustement pendant le rendu plutôt qu'un effet,
  // pas de rendu intermédiaire avec la feuille ouverte sur la nouvelle page.
  const { pathname } = useLocation()
  const [cheminFeuille, setCheminFeuille] = useState(pathname)
  if (cheminFeuille !== pathname) {
    setCheminFeuille(pathname)
    setOuverte(false)
  }

  const aDesActions = actions.length > 0
  const capsuleTitre = Boolean(titre) && !titreVisible

  return (
    <Box sx={{
      position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: space[8],
      height: '44px', mt: `${MARGE_BARRE_HAUT}px`, px: space[16], boxSizing: 'content-box',
      pointerEvents: 'none',
      ...sx,
    }}>
      <Box sx={{ display: 'flex', flexShrink: 0, minWidth: '44px' }}>
        {onBack && (
          <BoutonIcone label="Retour" onClick={onBack} sx={CAPSULE}>
            <ChevronRetour taille={22} />
          </BoutonIcone>
        )}
      </Box>

      {/* Titre en capsule, centré sur l'écran tant qu'il tient entre les boutons. */}
      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', justifyContent: 'center' }}>
        {titre && (
          <Box
            aria-hidden={!capsuleTitre}
            sx={{
              ...CAPSULE, ...ANIM,
              pointerEvents: 'none',
              height: '44px', px: space[16], maxWidth: '100%', minWidth: 0,
              display: 'flex', alignItems: 'center',
              opacity: capsuleTitre ? 1 : 0,
              transform: capsuleTitre ? 'none' : 'translateY(-4px)',
            }}
          >
            <Typography variant="titre-barre" component="span" noWrap>{titre}</Typography>
          </Box>
        )}
      </Box>

      <Box sx={{ display: 'flex', flexShrink: 0, minWidth: '44px', justifyContent: 'flex-end' }}>
        {(aDesActions || pastille || compte) && (
          <Box sx={{ ...CAPSULE, display: 'flex', alignItems: 'center', height: '44px', pl: pastille ? space[4] : 0 }}>
            {pastille && <Pastille variante="contour">{pastille}</Pastille>}
            {aDesActions && (
              <BoutonIcone label="Actions" onClick={() => setOuverte(true)}>
                <TroisPoints taille={22} />
              </BoutonIcone>
            )}
            {compte && (
              <BoutonIcone compte label="Mon compte" onClick={compte.onClick} sx={{ bgcolor: 'transparent' }}>
                <Box component="span" sx={{ width: '36px', height: '36px', borderRadius: radius.pill, bgcolor: 'chip', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {compte.initiale}
                </Box>
              </BoutonIcone>
            )}
          </Box>
        )}
      </Box>

      <FeuilleFlottante
        douce={feuilleDouce}
        ouverte={ouverte && aDesActions}
        onFermer={() => setOuverte(false)}
        titre={titreActions || undefined}
        lignes={actions.map((a) => ({ libelle: a.label, onClick: a.onClick, disabled: a.disabled }))}
      />
    </Box>
  )
}

export default AppHeader
