import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { Box, ButtonBase, Typography } from '@mui/material'
import { keyframes } from '@emotion/react'
import { space } from '../styles/tokens'
import { DUREES } from '../lib/durees'
import { texteErreur } from '../lib/reseau'
import { HEADER_HEIGHT } from '../components/AppHeader'
import CarteSysteme from '../components/CarteSysteme'
import Page from '../ui/Page'
import Carte from '../ui/Carte'
import Bouton from '../ui/Bouton'
import BarreBas from '../ui/BarreBas'
import BarreAttente from '../ui/BarreAttente'
import Pastille from '../ui/Pastille'
import FeuilleFlottante from '../ui/FeuilleFlottante'
import { appuiLigne, focusContourInterieur, sansMouvement } from '../ui/appui'
import { DURATION, EASE } from '../styles/motion'
import { useAction } from '../ui/useAction'
import { useFinAttente } from '../ui/useFinAttente'
import { useMessage } from '../ui/useMessage'
import EnTete from './EnTete'
import CaseTache from './CaseTache'
import {
  aujourdhuiLocal, dateCourte, formatEcheance, jourAffiche, libelleHeure, libellePoints, libellePriorite, nomJour, pointsDe,
} from './jours'
import { cocherEtape, expliquerTache, getTache, rouvrirTache, supprimerTache, terminerTache } from './donnees'

const DUREE_EXPLICATION = 9000

// Étapes et explication qui arrivent après « Expliquer comment faire » : en fondu.
const fondu = keyframes`from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; }`
const entree = { animation: `${fondu} ${DURATION.open}ms ${EASE}`, ...sansMouvement() }

const Etiquette = ({ children }) => (
  <Typography variant="etiquette" component="span" sx={{ color: 'muted' }}>{children}</Typography>
)

/** Pastille du jour : « Aujourd'hui », « Demain », « Jeudi 3 déc » ou « Faite ». */
const libelleJour = (tache, aujourdhui) => {
  if (tache.status === 'done') return 'Faite'
  const jour = jourAffiche(tache, aujourdhui)
  const nom = nomJour(jour, aujourdhui)
  return jour === aujourdhui || nom === 'Demain' ? nom : `${nom} ${dateCourte(jour)}`
}

/** Détail d'une tâche : lecture seule ; Modifier et Supprimer dans les trois points. */
const TachePage = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { afficher } = useMessage()
  const [etat, setEtat] = useState({ status: 'loading', tache: null, essai: 0 })
  const attente = useFinAttente(etat.status === 'loading')
  const [confirmer, setConfirmer] = useState(false)

  const retour = () => (location.key === 'default' ? navigate('/', { replace: true }) : navigate(-1))

  useEffect(() => {
    let annule = false
    getTache(id).then(
      (tache) => { if (!annule) setEtat((e) => ({ ...e, status: tache ? 'ready' : 'absente', tache })) },
      (err) => {
        console.error('[taches] tâche', err)
        if (!annule) setEtat((e) => ({ ...e, status: 'error' }))
      },
    )
    return () => { annule = true }
  }, [id, etat.essai])

  const statut = useAction({
    attente: etat.tache?.status === 'done' ? 'Réouverture de la tâche' : 'Tâche marquée comme faite',
    duree: DUREES.actionCourte,
    echec: "La tâche n'a pas pu être mise à jour. Réessaie.",
  })
  const suppression = useAction({
    attente: 'Suppression de la tâche',
    duree: DUREES.actionCourte,
    succes: 'Tâche supprimée.',
    echec: "La tâche n'a pas pu être supprimée. Réessaie.",
  })
  const explication = useAction({
    attente: "Préparation de l'explication",
    duree: DUREE_EXPLICATION,
    echec: "L'explication n'a pas pu être préparée. Réessaie.",
  })

  const tache = etat.tache
  const poser = (maj) => setEtat((e) => ({ ...e, tache: maj }))

  const basculer = async () => {
    const faite = tache.status === 'done'
    const { ok } = await statut.lancer(() => (faite ? rouvrirTache(tache.id) : terminerTache(tache.id)))
    if (ok) retour()
  }

  const supprimer = async () => {
    const { ok } = await suppression.lancer(() => supprimerTache(tache.id))
    if (ok) navigate('/', { replace: true })
  }

  const expliquer = async () => {
    const { ok, valeur } = await explication.lancer(() => expliquerTache(tache.id))
    if (ok && valeur?.tache) poser(valeur.tache)
  }

  const basculerEtape = async (index) => {
    const avant = tache
    const etapes = tache.steps.map((e, i) => (i === index ? { ...e, fait: !e.fait } : e))
    poser({ ...tache, steps: etapes })
    try {
      const { tache: maj } = await cocherEtape(tache.id, index, etapes[index].fait)
      if (maj) poser(maj)
    } catch (e) {
      poser(avant)
      afficher(texteErreur(e, "L'étape n'a pas pu être cochée. Réessaie."))
    }
  }

  const actions = tache ? [
    { label: 'Modifier la tâche', onClick: () => navigate(`/tache/${tache.id}/modifier`) },
    { label: 'Supprimer la tâche', onClick: () => setConfirmer(true) },
  ] : []
  const entete = <EnTete titre="Tâche" onBack={retour} actions={actions} titreActions={tache?.title} />

  if (attente.visible) {
    return (
      <Box sx={{ height: '100%', pt: `${HEADER_HEIGHT}px` }}>
        {entete}
        <BarreAttente place="page" duree={DUREES.chargementPage} {...attente} />
      </Box>
    )
  }

  if (etat.status !== 'ready') {
    return (
      <Page>
        {entete}
        <CarteSysteme
          titre="Tâche introuvable"
          phrase={etat.status === 'absente' ? 'Elle a peut-être été supprimée.' : "Elle n'a pas pu être chargée."}
          bouton={etat.status === 'absente' ? "Retour à l'accueil" : 'Réessayer'}
          onClick={() => (etat.status === 'absente'
            ? navigate('/', { replace: true })
            : setEtat((e) => ({ ...e, status: 'loading', essai: e.essai + 1 })))}
        />
      </Page>
    )
  }

  const aujourdhui = aujourdhuiLocal()
  const faite = tache.status === 'done'
  const etapes = Array.isArray(tache.steps) ? tache.steps : []
  const faites = etapes.filter((e) => e.fait).length
  const occupe = statut.enCours || suppression.enCours

  const bas = (
    <BarreBas>
      {statut.barre.visible
        ? <BarreAttente place="barre" {...statut.barre} sx={{ flex: 1 }} />
        : (
          <Bouton pleineLargeur variante={faite ? 'chip' : 'ink'} onClick={basculer} disabled={occupe} raisonDansBarre>
            {faite ? 'Rouvrir la tâche' : 'Marquer comme faite'}
          </Bouton>
        )}
    </BarreBas>
  )

  return (
    <Page bas={bas}>
      {entete}
      <BarreAttente place="carte" {...suppression.barre} />

      <Carte sx={{ gap: space[8] }}>
        <Pastille sx={{ alignSelf: 'flex-start' }}>{libelleJour(tache, aujourdhui)}</Pastille>
        <Typography variant="titre-section" component="h1" sx={faite ? { textDecoration: 'line-through', color: 'muted' } : null}>
          {tache.title}
        </Typography>
        {!faite && (tache.fixed || tache.remind_at) && (
          <Typography variant="secondaire" sx={{ color: 'muted' }}>
            {[tache.fixed && 'Jour fixe', tache.remind_at && `Rappel à ${libelleHeure(tache.remind_at)}`].filter(Boolean).join(' · ')}
          </Typography>
        )}
        <Box component="dl" sx={{
          m: 0, mt: space[4], pt: space[12], borderTop: '1px solid', borderColor: 'line',
          display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: space[8],
        }}>
          {[
            ['Échéance', formatEcheance(tache.deadline) ?? 'Aucune'],
            ['Effort', libellePoints(pointsDe(tache))],
            ['Priorité', libellePriorite(tache.priority)],
          ].map(([terme, valeur]) => (
            <Box key={terme} sx={{ display: 'flex', flexDirection: 'column', gap: space[4] }}>
              <Box component="dt"><Etiquette>{terme}</Etiquette></Box>
              <Typography component="dd" variant="corps-fort" sx={{ m: 0 }}>{valeur}</Typography>
            </Box>
          ))}
        </Box>
      </Carte>

      {tache.notes && (
        <Carte sx={{ gap: space[8] }}>
          <Etiquette>Précisions</Etiquette>
          <Typography variant="corps" sx={{ whiteSpace: 'pre-wrap' }}>{tache.notes}</Typography>
        </Carte>
      )}

      {etapes.length > 0 && (
        <Carte sansMarge sx={{ pt: space[14], pb: space[4], ...entree }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', px: space[16], pb: space[4] }}>
            <Etiquette>Étapes</Etiquette>
            <Typography variant="secondaire" sx={{ color: 'muted' }}>{faites} sur {etapes.length}</Typography>
          </Box>
          {etapes.map((etape, i) => (
            <ButtonBase
              key={i}
              role="checkbox"
              aria-checked={Boolean(etape.fait)}
              onClick={() => basculerEtape(i)}
              sx={{
                display: 'flex', alignItems: 'center', gap: space[4], justifyContent: 'flex-start',
                minHeight: '52px', pr: space[16], pl: '2px', textAlign: 'left', width: '100%',
                borderTop: '1px solid', borderColor: 'line', ...appuiLigne, ...focusContourInterieur,
              }}
            >
              <CaseTache faite={Boolean(etape.fait)} decor />
              <Typography variant="corps" sx={etape.fait ? { color: 'muted', textDecoration: 'line-through' } : null}>
                {etape.titre}
              </Typography>
            </ButtonBase>
          ))}
        </Carte>
      )}

      <Carte sx={{ gap: space[8] }}>
        <Etiquette>Comment faire</Etiquette>
        {tache.explanation ? (
          <Typography variant="corps" sx={{ whiteSpace: 'pre-wrap', ...entree }}>{tache.explanation}</Typography>
        ) : explication.barre.visible ? (
          <BarreAttente place="barre" {...explication.barre} />
        ) : (
          <>
            <Typography variant="secondaire" sx={{ color: 'muted' }}>
              Des étapes et une explication pour t&apos;aider à t&apos;y mettre.
            </Typography>
            <Bouton variante="chip" pleineLargeur onClick={expliquer}>Expliquer comment faire</Bouton>
          </>
        )}
      </Carte>

      <FeuilleFlottante
        ouverte={confirmer}
        onFermer={() => setConfirmer(false)}
        titre="La tâche sera supprimée pour de bon."
        lignes={[{ libelle: 'Supprimer la tâche', onClick: supprimer }]}
        fermerLibelle="Annuler"
      />
    </Page>
  )
}

export default TachePage
