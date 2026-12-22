import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { SPACE_BAS, radius, space } from '../styles/tokens'
import { FLOTTANT, HAUTEUR_BARRE, MARGE_BARRE, RAYON_BARRE } from './barreFlottante'
import { useBarre } from './useBarre'
import { useBarreBasMessage } from './useMessage'
import Apparition from './Apparition'
import Boite from './Boite'
import Texte from './Texte'

// Boutons de la capsule : pilules concentriques à la capsule (30 - 6 = 24).
const RAYON_BOUTON = `${RAYON_BARRE - MARGE_BARRE}px`
const HAUTEUR_DEDANS = `${HAUTEUR_BARRE - 2 * MARGE_BARRE}px`

/**
 * Barre du bas d'une page, en capsule flottante comme la barre d'onglets de Repas :
 * 60 px, rayon 30, marge intérieure 6, boutons en pilule de 48 px ; mêmes écarts
 * (concentrique aux coins de l'écran quand l'app est installée bord à bord, sinon
 * 16 px des côtés et SPACE_BAS en bas, voir barreFlottante.js et useBarre).
 * À poser en dernier enfant du conteneur qui défile (Page `bas`) : une cale de sa
 * hauteur garde sa place en fin de page, et la barre elle-même est fixe, rendue dans
 * body (portail). Sticky, elle suivait le rebond d'iOS en fin de défilement et
 * remontait au milieu de l'écran ; fixe et hors de la page, aucun ancêtre transformé
 * ni rebond ne la déplace.
 * - phrase : facultative, dans une pastille centrée au-dessus de la capsule, annoncée
 *   quand elle arrive (ce qui manque pour envoyer, voir BarreEnvoi).
 * - phraseId : id facultatif de la phrase, pour un aria-describedby sur le bouton.
 * - children : les boutons (ou une BarreAttente `barre`), en rangée, écartés de 6 px.
 * Le Message se pose 12 px au-dessus d'elle (useBarreBasMessage).
 */
const BarreBas = ({ phrase, phraseId, children }) => {
  const ref = useRef(null)
  useBarreBasMessage(ref)
  const { cote, bas } = useBarre()
  // Hauteur de la barre fixe, reportée sur la cale (la pastille l'agrandit).
  const [hauteur, setHauteur] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const mesurer = () => setHauteur(el.offsetHeight)
    mesurer()
    const observateur = new ResizeObserver(mesurer)
    observateur.observe(el)
    return () => observateur.disconnect()
  }, [])

  const barre = (
    <Boite
      ref={ref}
      sx={{
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 1100,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        pt: space[12],
        px: `${cote}px`,
        pb: bas == null ? SPACE_BAS : `${bas}px`,
        // Le contenu reste touchable autour de la capsule et de la pastille.
        pointerEvents: 'none',
      }}
    >
      {/* La pastille s'ouvre et se referme en hauteur : la capsule ne saute pas. */}
      <Boite aria-live="polite" sx={{ maxWidth: '100%' }}>
      <Apparition ouvert={Boolean(phrase)} sx={{ pb: space[8], maxWidth: '100%' }}>
        {phrase && (
          <Texte
            id={phraseId}
            variant="secondaire"
            sx={{
              ...FLOTTANT,
              color: 'muted',
              textAlign: 'center',
              borderRadius: radius.pill,
              px: space[12],
              py: '6px',
            }}
          >
            {phrase}
          </Texte>
        )}
      </Apparition>
      </Boite>
      <Boite
        sx={{
          ...FLOTTANT,
          alignSelf: 'stretch',
          display: 'flex',
          gap: `${MARGE_BARRE}px`,
          height: HAUTEUR_BARRE,
          p: `${MARGE_BARRE}px`,
          boxSizing: 'border-box',
          borderRadius: `${RAYON_BARRE}px`,
          pointerEvents: 'auto',
          '& > .appuyable': { height: HAUTEUR_DEDANS, borderRadius: RAYON_BOUTON },
          '& > :not(.appuyable)': { height: HAUTEUR_DEDANS, px: space[16], gap: '6px' },
        }}
      >
        {children}
      </Boite>
    </Boite>
  )

  return (
    <>
      <Boite aria-hidden sx={{ flexShrink: 0, height: `${hauteur}px` }} />
      {createPortal(barre, document.body)}
    </>
  )
}

export default BarreBas
