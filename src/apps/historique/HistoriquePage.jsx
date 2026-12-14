import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import ZoneDefilement from '../../ui/ZoneDefilement'
import { HAUT_BARRE } from '../../components/AppHeader'
import GrandTitre from '../../ui/GrandTitre'
import CarteSysteme from '../../components/CarteSysteme'
import { useAppNavigate } from '../../hooks/useAppNavigate'
import { useAppCtx } from '../../lib/context'
import { DUREES } from '../../lib/durees'
import { getHistorique } from '../../lib/historique'
import { SPACE_BAS, border, radius, space } from '../../styles/tokens'
import BarreAttente from '../../ui/BarreAttente'
import Carte from '../../ui/Carte'
import MarqueSeance from '../../ui/MarqueSeance'
import { appuiLigne, focusContour } from '../../ui/appui'
import { useFinAttente } from '../../ui/useFinAttente'
import { todayISO } from '../training/constants'
import { construireFrise } from './frise'
import { useAuRetour } from '../../ui/useAuRetour'
import { usePositionDefilement } from '../../ui/usePositionDefilement'
import Boite from '../../ui/Boite'
import Appuyable from '../../ui/Appuyable'
import Texte from '../../ui/Texte'

const GRILLE = { display: 'grid', gridTemplateColumns: '52px 10px minmax(0, 1fr)', columnGap: space[12] }
const COLONNE_RAIL = { display: 'flex', flexDirection: 'column', alignItems: 'center' }
const CORPS = { minWidth: 0, pb: space[14] }
const FILET = { display: 'block', height: border.filet, alignSelf: 'center', bgcolor: 'line', mb: space[14] }

// Rail de 2 px sous la marque, jusqu'à la ligne suivante ; coupé avant un mois et en bas.
const Rail = ({ fin }) => (
  <Boite
    component="span"
    aria-hidden="true"
    sx={{ flex: '1 1 0', width: border.contour, minHeight: space[8], borderRadius: radius.pill, bgcolor: fin ? 'transparent' : 'line' }}
  />
)

const ColonneDate = ({ texte, aujourdhui }) => (
  <Texte
    variant="legende"
    component="span"
    sx={{ pt: '1px', fontVariantNumeric: 'tabular-nums', color: aujourdhui ? 'ink' : 'muted', fontWeight: aujourdhui ? 700 : 400 }}
  >
    {texte ?? ''}
  </Texte>
)

const MARQUE = {
  repos: { etat: 'aucune' },
  course: { etat: 'course' },
}

/** Contenu d'une séance ou du jalon de course : titre, chiffres, légende. */
const ContenuSeance = ({ e }) => (
  <>
    <Texte variant="corps-fort" component="span">{e.titre}</Texte>
    {e.chiffres && (
      <Texte variant="secondaire" component="span" sx={{ color: 'muted', fontVariantNumeric: 'tabular-nums' }}>{e.chiffres}</Texte>
    )}
    {e.legende && (
      <Texte variant="legende" component="span" sx={{ color: 'muted', fontVariantNumeric: 'tabular-nums' }}>{e.legende}</Texte>
    )}
  </>
)

const Ligne = ({ e, onOuvrir }) => {
  if (e.type === 'mois') return null
  if (e.type === 'filet') {
    return (
      <Boite sx={GRILLE}>
        <Boite component="span" sx={FILET} />
        <Boite component="span" sx={COLONNE_RAIL}><Rail fin={e.finRail} /></Boite>
        <Boite component="span" sx={FILET} />
      </Boite>
    )
  }
  if (e.type === 'debut') {
    return (
      <Boite sx={GRILLE}>
        <span />
        <Boite component="span" sx={COLONNE_RAIL}><Rail fin={e.finRail} /></Boite>
        <Boite sx={CORPS}>
          <Texte variant="etiquette" component="span" sx={{ color: 'muted', textTransform: 'uppercase' }}>{e.texte}</Texte>
        </Boite>
      </Boite>
    )
  }
  const marque = e.type === 'seance' ? e.marque : MARQUE[e.type]
  return (
    <Boite sx={GRILLE}>
      <ColonneDate texte={e.date} aujourdhui={e.aujourdhui} />
      <Boite component="span" sx={{ ...COLONNE_RAIL, pt: space[4], gap: space[4] }}>
        <MarqueSeance etat={marque.etat} zone={marque.zone} />
        <Rail fin={e.finRail} />
      </Boite>
      <Boite sx={CORPS}>
        {e.type === 'repos' && (
          <Texte variant="secondaire" component="span" sx={{ display: 'block', color: 'muted' }}>Repos</Texte>
        )}
        {e.type === 'course' && (
          <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[2] }}><ContenuSeance e={e} /></Boite>
        )}
        {e.type === 'seance' && (
          <Appuyable
            onClick={() => onOuvrir(e.lien)}
            sx={{
              display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: space[2],
              width: '100%', textAlign: 'left', color: 'ink', borderRadius: radius.inner,
              ...appuiLigne,
              // Le calque déborde un peu du texte, comme sur la planche.
              '&::after': { backgroundColor: 'var(--ink)', inset: '-4px -8px' },
              ...focusContour,
            }}
          >
            <ContenuSeance e={e} />
          </Appuyable>
        )}
      </Boite>
    </Boite>
  )
}

/** Historique des séances : frise commune à la course et au Renfo. */
const HistoriquePage = () => {
  const { access } = useAppCtx()
  const navigate = useAppNavigate()
  const location = useLocation()
  const [chargement, setChargement] = useState({ status: 'loading', essai: 0 })
  const attente = useFinAttente(chargement.status === 'loading')
  // Retour au premier plan : relecture sans barre.
  useAuRetour(
    () => getHistorique(access).then((donnees) => setChargement((c) => ({ ...c, status: 'ready', donnees }))),
    { desactive: chargement.status !== 'ready' },
  )
  useEffect(() => {
    let annule = false
    getHistorique(access).then(
      (donnees) => { if (!annule) setChargement((c) => ({ ...c, status: 'ready', donnees })) },
      (err) => {
        console.error('[historique] chargement :', err)
        if (!annule) setChargement((c) => ({ ...c, status: 'error' }))
      },
    )
    return () => { annule = true }
  }, [access, chargement.essai])

  const frise = useMemo(() => {
    if (chargement.status !== 'ready') return null
    const { seances, plans, renfo } = chargement.donnees
    return construireFrise({ seances, plans, renfo, aujourdhui: todayISO() })
  }, [chargement])

  const affichee = !attente.visible && Boolean(frise) && !frise.vide
  // Retour depuis une séance (chevron ou geste) : la frise reprend sa position.
  // Ouverte depuis Training ou Renfo : elle repart en haut.
  const brancherPosition = usePositionDefilement('cairn-historique-scroll', affichee)

  const ouvrir = (lien) => {
    navigate(lien, {
      direction: 'forward',
      state: { retour: '/historique', retourEtat: { ...location.state, reprise: true } },
    })
  }

  if (attente.visible) {
    return (
      <Boite sx={{ height: '100%', pt: HAUT_BARRE }}>
        <BarreAttente place="page" duree={DUREES.chargementPage} {...attente} />
      </Boite>
    )
  }

  const haut = { px: space[16], pt: `calc(${HAUT_BARRE} + ${space[16]})` }

  if (chargement.status === 'error') {
    return (
      <Boite sx={haut}>
        <GrandTitre sx={{ mb: space[12] }} />
        <CarteSysteme
          titre="Impossible de charger l'historique"
          phrase="Les données n'ont pas pu être chargées."
          bouton="Réessayer"
          onClick={() => setChargement((c) => ({ ...c, status: 'loading', essai: c.essai + 1 }))}
        />
      </Boite>
    )
  }
  if (!frise) return null

  if (frise.vide) {
    return (
      <Boite sx={haut}>
        <Carte sx={{ gap: space[4], p: space[16] }}>
          <Texte variant="titre-barre" component="h1" sx={{ fontWeight: 700 }}>Aucune séance faite</Texte>
          <Texte variant="secondaire" sx={{ color: 'muted' }}>
            Tes séances de course et de Renfo apparaîtront ici une fois validées.
          </Texte>
        </Carte>
      </Boite>
    )
  }

  return (
    <ZoneDefilement ref={brancherPosition}>
      <Boite sx={{ ...haut, pb: SPACE_BAS, display: 'flex', flexDirection: 'column' }}>
        <GrandTitre sx={{ mb: space[16] }} />
        {frise.elements.map((e, i) => (e.type === 'mois' ? (
          <Boite
            key={e.cle}
            sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: space[12], px: space[4], pt: i === 0 ? 0 : '6px', pb: space[12] }}
          >
            <Texte variant="titre-section" component="h2">{e.titre}</Texte>
            <Texte variant="secondaire" component="span" sx={{ color: 'muted', fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>
              {e.total}
            </Texte>
          </Boite>
        ) : (
          <Ligne key={e.cle} e={e} onOuvrir={ouvrir} />
        )))}
      </Boite>
    </ZoneDefilement>
  )
}

export default HistoriquePage
