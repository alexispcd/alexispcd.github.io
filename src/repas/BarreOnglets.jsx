import { Box, ButtonBase } from '@mui/material'
import { useLocation, useNavigate } from 'react-router-dom'
import { focusContourInterieur } from '../ui/appui'
import { SPACE_BAS, textStyles } from '../styles/tokens'
import { EASE, avecRetour } from '../styles/motion'
import { HAUTEUR_BARRE, MARGE_BARRE, OMBRE_FLOTTANTE, RAYON_BARRE } from '../ui/barreFlottante'
import { useBarre } from '../ui/useBarre'
import { ONGLETS } from './onglets'

const RAYON_PASTILLE = RAYON_BARRE - MARGE_BARRE

/**
 * Barre d'onglets flottante (capsule), dans l'ordre Menus, Courses, Plats. La
 * pastille de l'onglet actif glisse d'un onglet à l'autre (320 ms). Concentrique aux
 * coins de l'écran quand l'app est installée bord à bord (voir ecran.js).
 */
const BarreOnglets = () => {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { cote, bas } = useBarre()
  const actif = Math.max(0, ONGLETS.findIndex((o) => o.chemin === pathname))

  return (
    <Box
      component="nav"
      aria-label="Onglets"
      sx={{
        position: 'fixed', zIndex: 1100, left: cote, right: cote,
        bottom: bas == null ? SPACE_BAS : `${bas}px`,
        height: HAUTEUR_BARRE, p: `${MARGE_BARRE}px`, boxSizing: 'border-box',
        borderRadius: `${RAYON_BARRE}px`, display: 'flex',
        // Exception au Design System, choisie pour Repas (maquette validée) : flou et
        // ombre portée, pour que la barre flotte au-dessus du contenu qui défile.
        bgcolor: 'color-mix(in srgb, var(--surface) 90%, transparent)',
        backdropFilter: 'blur(18px)', WebkitBackdropFilter: 'blur(18px)',
        boxShadow: `${OMBRE_FLOTTANTE}, inset 0 0 0 1px var(--line)`,
      }}
    >
      <Box sx={{ position: 'relative', display: 'flex', flex: 1 }}>
        <Box
          aria-hidden
          sx={{
            position: 'absolute', top: 0, bottom: 0, left: 0, width: `${100 / ONGLETS.length}%`,
            borderRadius: `${RAYON_PASTILLE}px`, bgcolor: 'color-mix(in srgb, var(--ink) 8%, transparent)',
            transform: `translateX(${actif * 100}%)`, transition: `transform 320ms ${EASE}`,
            '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
          }}
        />
        {ONGLETS.map(({ chemin, libelle, Icone }, i) => (
          <ButtonBase
            key={chemin}
            aria-current={i === actif ? 'page' : undefined}
            onClick={() => { if (i !== actif) navigate(chemin, { replace: true }) }}
            sx={{
              position: 'relative', flex: 1, flexDirection: 'column', gap: '2px',
              borderRadius: `${RAYON_PASTILLE}px`,
              color: i === actif ? 'text.primary' : 'text.secondary',
              ...textStyles.legende, fontSize: 11, fontWeight: i === actif ? 700 : 600,
              transition: avecRetour('color 200ms'),
              ...focusContourInterieur,
            }}
          >
            <Icone taille={22} />
            {libelle}
          </ButtonBase>
        ))}
      </Box>
    </Box>
  )
}

export default BarreOnglets
