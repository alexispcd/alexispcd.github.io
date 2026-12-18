import { useLocation, useNavigate } from 'react-router-dom'
import { focusContourInterieur } from './appui'
import { SPACE_BAS, textStyles } from '../styles/tokens'
import { EASE, avecRetour } from '../styles/motion'
import { FLOTTANT, HAUTEUR_BARRE, MARGE_BARRE, RAYON_BARRE } from './barreFlottante'
import { useBarre } from './useBarre'
import Boite from './Boite'
import Appuyable from './Appuyable'
import { marquerChangementOnglet } from './changementOnglet'

const RAYON_PASTILLE = RAYON_BARRE - MARGE_BARRE

/**
 * Barre d'onglets flottante (capsule) de Repas et de Meloflow : `onglets` =
 * [{ chemin, libelle, Icone }] dans l'ordre de la barre. La pastille de l'onglet
 * actif glisse d'un onglet à l'autre (320 ms). Concentrique aux coins de l'écran
 * quand l'app est installée bord à bord (voir barreFlottante.js).
 */
const BarreOnglets = ({ onglets }) => {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { cote, bas } = useBarre()
  const actif = Math.max(0, onglets.findIndex((o) => o.chemin === pathname))

  return (
    <Boite
      component="nav"
      aria-label="Onglets"
      sx={{
        position: 'fixed', zIndex: 1100, left: cote, right: cote,
        bottom: bas == null ? SPACE_BAS : `${bas}px`,
        height: HAUTEUR_BARRE, p: `${MARGE_BARRE}px`, boxSizing: 'border-box',
        borderRadius: `${RAYON_BARRE}px`, display: 'flex',
        // Exception au Design System, choisie pour Repas (puis Meloflow) : ombre portée, pour que la
        // barre flotte au-dessus du contenu. Fond plein, sans flou (14 décembre 2026).
        ...FLOTTANT,
      }}
    >
      <Boite sx={{ position: 'relative', display: 'flex', flex: 1 }}>
        <Boite
          aria-hidden
          sx={{
            position: 'absolute', top: 0, bottom: 0, left: 0, width: `${100 / onglets.length}%`,
            borderRadius: `${RAYON_PASTILLE}px`, bgcolor: 'color-mix(in srgb, var(--ink) 8%, transparent)',
            transform: `translateX(${actif * 100}%)`, transition: `transform 320ms ${EASE}`,
            '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
          }}
        />
        {onglets.map(({ chemin, libelle, Icone }, i) => (
          <Appuyable
            key={chemin}
            aria-current={i === actif ? 'page' : undefined}
            onClick={() => {
              if (i === actif) return
              marquerChangementOnglet()
              navigate(chemin, { replace: true })
            }}
            sx={{
              position: 'relative', flex: 1, flexDirection: 'column', gap: '2px',
              borderRadius: `${RAYON_PASTILLE}px`,
              color: i === actif ? 'text.primary' : 'text.secondary',
              ...textStyles.legende, fontSize: 11, fontWeight: i === actif ? 700 : 600,
              transition: avecRetour('color 200ms'),
              ...focusContourInterieur,
              // Pas de couleur au toucher (Repas et Meloflow) : la pastille qui glisse suffit.
              '&::after': { display: 'none' },
            }}
          >
            <Icone taille={22} />
            {libelle}
          </Appuyable>
        ))}
      </Boite>
    </Boite>
  )
}

export default BarreOnglets
