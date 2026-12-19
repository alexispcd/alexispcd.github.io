import { useEffect, useRef, useState } from 'react'
import { useAppNavigate } from '../hooks/useAppNavigate'
import { space } from '../styles/tokens'
import Carte from '../ui/Carte'
import Appuyable from '../ui/Appuyable'
import { appuiLigne } from '../ui/appui'
import Boite from '../ui/Boite'
import Texte from '../ui/Texte'
import PochetteLecture from './Lecture'
import { aVerifier, nomsArtistes } from './moods'

/** Lignes montrées d'abord, puis par paquets en approchant du bas. */
const PAQUET = 60

// Lignes montrées par liste, gardées le temps de la session : au retour d'une fiche,
// la liste est aussi longue qu'avant et la position de défilement se retrouve.
const limites = new Map()

const ligneSx = {
  position: 'relative', display: 'flex', alignItems: 'center', gap: space[12], px: space[16], py: space[8], minHeight: '60px',
  '& + &': { borderTop: '1px solid var(--line)' },
}

// Toute la ligne ouvre la fiche ; la pochette, posée au-dessus, lance l'extrait.
const fondSx = { position: 'absolute', inset: 0, width: '100%', ...appuiLigne }

/**
 * Ligne d'un titre : pochette (qui lance l'extrait), nom, artiste, et un point à
 * droite si le titre est à vérifier (confiance du modèle basse). Toucher ailleurs
 * ouvre sa fiche.
 */
const LigneTitre = ({ titre, onClick }) => {
  const verifier = aVerifier(titre)
  return (
    <Boite sx={ligneSx}>
      <Appuyable onClick={onClick} aria-label={verifier ? `${titre.nom}, à vérifier` : titre.nom} sx={fondSx} />
      <PochetteLecture titre={titre} taille={42} />
      <Boite sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '2px', pointerEvents: 'none' }}>
        <Texte variant="corps-fort" noWrap>{titre.nom}</Texte>
        <Texte variant="secondaire" noWrap sx={{ color: 'muted' }}>{nomsArtistes(titre)}</Texte>
      </Boite>
      {verifier && <Boite aria-hidden sx={{ width: '7px', height: '7px', borderRadius: '50%', bgcolor: 'ink', flexShrink: 0, pointerEvents: 'none' }} />}
    </Boite>
  )
}

/**
 * Liste de titres dans une carte, montrée par paquets de 60 : le suivant arrive
 * quand le bas de la liste approche de l'écran. `cle` : nom de la liste, sous
 * lequel sa longueur est gardée.
 */
const ListeTitres = ({ cle, titres }) => {
  const navigate = useAppNavigate()
  const [limite, setLimite] = useState(() => limites.get(cle) ?? PAQUET)
  const temoin = useRef(null)
  const reste = titres.length > limite

  useEffect(() => {
    limites.set(cle, limite)
  }, [cle, limite])

  useEffect(() => {
    if (!reste || !temoin.current) return undefined
    const obs = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) setLimite((l) => l + PAQUET)
    }, { rootMargin: '600px' })
    obs.observe(temoin.current)
    return () => obs.disconnect()
  }, [reste, limite])

  if (titres.length === 0) return null
  return (
    <>
      <Carte sansMarge>
        {titres.slice(0, limite).map((t) => (
          <LigneTitre key={t.id} titre={t} onClick={() => navigate(`/titre/${t.id}`, { direction: 'forward' })} />
        ))}
      </Carte>
      {reste && <Boite ref={temoin} sx={{ height: '1px' }} />}
    </>
  )
}

export default ListeTitres
