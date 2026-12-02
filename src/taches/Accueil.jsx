import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Box, Typography } from '@mui/material'
import { SPACE_BAS, space } from '../styles/tokens'
import { DUREES } from '../lib/durees'
import { texteErreur } from '../lib/reseau'
import Carte from '../ui/Carte'
import BoutonIcone from '../ui/BoutonIcone'
import BarreAttente from '../ui/BarreAttente'
import { TroisPoints } from '../ui/Icones'
import { useFinAttente } from '../ui/useFinAttente'
import { useMessage } from '../ui/useMessage'
import CarteSysteme from '../components/CarteSysteme'
import LigneTache from './LigneTache'
import SaisieJour from './SaisieJour'
import Points from './Points'
import { useGlisser } from './useGlisser'
import { keyframes } from '@emotion/react'
import { DURATION, EASE } from '../styles/motion'
import { sansMouvement } from '../ui/appui'
import { consommerFinChargement } from '../ui/finChargement'
import { useFlip } from './useFlip'
import { aujourdhuiLocal, deplacerLocal, pointsDe, sectionsParJour } from './jours'
import { deplacerTache, getTaches, rouvrirTache, terminerTache } from './donnees'

const fondu = keyframes`from { opacity: 0; } to { opacity: 1; }`

// Dernière liste lue, gardée le temps de la session : revenir sur l'accueil la montre
// tout de suite, puis la relit sans barre.
let derniere = null

const lire = () => getTaches(aujourdhuiLocal())

/**
 * Accueil : une carte par jour, d'aujourd'hui au dernier jour qui a une tâche, avec
 * en bas de chaque jour un champ pour ajouter une tâche (SaisieJour).
 */
const Accueil = () => {
  const navigate = useNavigate()
  const { afficher } = useMessage()
  const [etat, setEtat] = useState(() => (derniere
    ? { status: 'ready', taches: derniere, essai: 0 }
    : { status: 'loading', taches: [], essai: 0 }))
  const attente = useFinAttente(etat.status === 'loading')
  const conteneurRef = useRef(null)

  const poser = useCallback((taches) => {
    derniere = taches
    setEtat((e) => ({ ...e, status: 'ready', taches }))
  }, [])

  const relire = useCallback(() => lire().then(poser, (err) => console.error('[taches] relecture', err)), [poser])

  useEffect(() => {
    let annule = false
    lire().then(
      (taches) => { if (!annule) poser(taches) },
      (err) => {
        console.error('[taches] chargement', err)
        if (!annule) setEtat((e) => (derniere ? e : { ...e, status: 'error' }))
      },
    )
    return () => { annule = true }
  }, [etat.essai, poser])

  // Retour au premier plan (lendemain matin, app rouverte) : relecture sans barre.
  useEffect(() => {
    const auRetour = () => { if (document.visibilityState === 'visible') relire() }
    document.addEventListener('visibilitychange', auRetour)
    return () => document.removeEventListener('visibilitychange', auRetour)
  }, [relire])

  const remplacer = (tache) => poser((derniere ?? []).map((t) => (t.id === tache.id ? tache : t)))

  const cocher = async (tache) => {
    const faite = tache.status === 'done'
    const avant = derniere
    remplacer({ ...tache, status: faite ? 'todo' : 'done', done_on: faite ? null : aujourdhuiLocal() })
    try {
      if (faite) {
        await rouvrirTache(tache.id)
        relire()
      } else {
        const { tache: maj } = await terminerTache(tache.id)
        if (maj) remplacer(maj)
      }
    } catch (e) {
      poser(avant)
      afficher(texteErreur(e, faite ? "La tâche n'a pas pu être rouverte. Réessaie." : "La tâche n'a pas pu être cochée. Réessaie."))
    }
  }

  const deposer = async (id, jour) => {
    const avant = derniere
    poser(deplacerLocal(avant, id, jour))
    try {
      await deplacerTache(id, jour)
      relire()
    } catch (e) {
      poser(avant)
      afficher(texteErreur(e, "La tâche n'a pas pu être déplacée. Réessaie."))
    }
  }

  const { poignees, section, appui, glisse, cible, clicIgnore } = useGlisser({ conteneurRef, onDeposer: deposer })
  // Après la barre de chargement, la liste arrive en fondu (comme une Page).
  const [apresChargement, setApresChargement] = useState(false)
  if (!attente.visible && etat.status !== 'loading' && !apresChargement && consommerFinChargement()) setApresChargement(true)
  // Une tâche cochée, déplacée ou replanifiée glisse à sa place ; une nouvelle apparaît en fondu.
  useFlip(conteneurRef, etat.taches)

  if (attente.visible) {
    return (
      <Box sx={{ height: '100%', pt: space[16] }}>
        <BarreAttente place="page" duree={DUREES.chargementPage} {...attente} />
      </Box>
    )
  }

  const aujourdhui = aujourdhuiLocal()
  const sections = sectionsParJour(etat.taches, aujourdhui)

  return (
    <Box ref={conteneurRef} sx={{
      height: '100%', overflowY: 'auto', overscrollBehavior: 'none', display: 'flex', flexDirection: 'column',
      animation: apresChargement ? `${fondu} ${DURATION.fade}ms ${EASE}` : undefined,
      ...sansMouvement(),
    }}>
      <Box sx={{ flex: '1 0 auto', display: 'flex', flexDirection: 'column', gap: space[24], px: space[16], pt: space[16], pb: `calc(${SPACE_BAS} + 8px)` }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Typography variant="titre-app" component="h1">Tâches</Typography>
          <BoutonIcone label="Réglages" compte onClick={() => navigate('/reglages')}>
            <TroisPoints />
          </BoutonIcone>
        </Box>

        {etat.status === 'error' ? (
          <CarteSysteme
            titre="Impossible de charger tes tâches"
            phrase="Les données n'ont pas pu être chargées."
            bouton="Réessayer"
            onClick={() => setEtat((e) => ({ ...e, status: 'loading', essai: e.essai + 1 }))}
          />
        ) : sections.map(({ jour, nom, date, taches }) => {
          const estCible = glisse && cible === jour && glisse.jour !== jour
          return (
            <Box key={jour} component="section" sx={{ display: 'flex', flexDirection: 'column', gap: space[8] }}>
              <Typography variant="titre-section" component="h2" sx={{ display: 'flex', alignItems: 'baseline', gap: space[8] }}>
                {nom}
                <Typography component="span" variant="secondaire" sx={{ color: 'muted' }}>{date}</Typography>
              </Typography>
              <Carte
                sansMarge
                ref={section(jour)}
                sx={{
                  py: space[4],
                  outline: estCible ? '2px solid' : '2px solid transparent',
                  outlineColor: estCible ? 'ink' : 'transparent',
                  outlineOffset: '-2px',
                }}
              >
                {taches.map((t, i) => (
                  <LigneTache
                    key={t.id}
                    tache={t}
                    premiere={i === 0}
                    enAppui={appui === t.id}
                    souleve={glisse?.tache.id === t.id}
                    poignees={t.status === 'todo' ? poignees(t, jour) : {}}
                    onCocher={() => cocher(t)}
                    onOuvrir={() => { if (!clicIgnore()) navigate(`/tache/${t.id}`) }}
                  />
                ))}
                <SaisieJour jour={jour} nomJour={nom} premiere={taches.length === 0} onAjoutee={relire} />
              </Carte>
            </Box>
          )
        })}
      </Box>

      {glisse && (
        <Box
          aria-hidden
          sx={{
            position: 'fixed', zIndex: 1300, pointerEvents: 'none',
            left: `${glisse.x - glisse.decalageX}px`, top: `${glisse.y - glisse.decalageY}px`,
            width: `${glisse.largeur}px`, minHeight: '60px', boxSizing: 'border-box',
            display: 'flex', alignItems: 'center', gap: '12px', px: space[16],
            bgcolor: 'surface', borderRadius: '14px', outline: '2px solid', outlineColor: 'ink',
            transform: 'scale(1.02)',
          }}
        >
          <Typography variant="corps-fort" sx={{ flex: 1, minWidth: 0 }}>{glisse.tache.title}</Typography>
          <Points points={pointsDe(glisse.tache)} />
        </Box>
      )}
    </Box>
  )
}

export default Accueil
