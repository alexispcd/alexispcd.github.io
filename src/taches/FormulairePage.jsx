import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { Box, InputBase, Typography } from '@mui/material'
import { radius, space, textStyles } from '../styles/tokens'
import { DUREES } from '../lib/durees'
import { HEADER_HEIGHT } from '../components/AppHeader'
import CarteSysteme from '../components/CarteSysteme'
import Page from '../ui/Page'
import Apparition from '../ui/Apparition'
import Carte from '../ui/Carte'
import Bouton from '../ui/Bouton'
import BoutonIcone from '../ui/BoutonIcone'
import BarreBas from '../ui/BarreBas'
import BarreAttente from '../ui/BarreAttente'
import ControleSegmente from '../ui/ControleSegmente'
import { Croix } from '../ui/Icones'
import { useAction } from '../ui/useAction'
import { useFinAttente } from '../ui/useFinAttente'
import EnTete from './EnTete'
import { PRIORITES, aujourdhuiLocal } from './jours'
import { getTache, modifierTache } from './donnees'

const EFFORTS = [
  { valeur: 1, libelle: '1 point' },
  { valeur: 2, libelle: '2 points' },
  { valeur: 3, libelle: '3 points' },
]

const champ = {
  ...textStyles.corps, fontSize: '16px', bgcolor: 'chip', borderRadius: radius.inner,
  px: space[12], py: space[12], width: '100%',
}

const Etiquette = ({ children, htmlFor }) => (
  <Typography variant="etiquette" component="label" htmlFor={htmlFor} sx={{ color: 'muted' }}>{children}</Typography>
)

const MODES = [
  { valeur: 'auto', libelle: 'Automatique' },
  { valeur: 'fixe', libelle: 'Jour fixe' },
]

const vide = { title: '', deadline: '', priority: 'normale', points: null, notes: '', mode: 'auto', jour: '', rappel: '' }

/** « 2026-12-03T09:00 » : instant ISO en heure locale, pour un champ datetime-local. */
const versChampLocal = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  const deux = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}T${deux(d.getHours())}:${deux(d.getMinutes())}`
}

const depuis = (t) => ({
  title: t.title ?? '',
  deadline: t.deadline ?? '',
  priority: t.priority ?? 'normale',
  points: t.points,
  notes: t.notes ?? '',
  mode: t.fixed ? 'fixe' : 'auto',
  jour: t.scheduled_date ?? '',
  rappel: versChampLocal(t.remind_at),
})

/** Champs changés par rapport à la tâche d'origine, au format de la fonction `taches`. */
const changements = (avant, apres) => {
  const champs = {}
  if (apres.title.trim() !== avant.title) champs.title = apres.title.trim()
  if (apres.deadline !== avant.deadline) champs.deadline = apres.deadline || null
  if (apres.priority !== avant.priority) champs.priority = apres.priority
  if (apres.points !== avant.points && apres.points !== null) champs.points = apres.points
  if (apres.notes.trim() !== avant.notes.trim()) champs.notes = apres.notes.trim() || null
  if (apres.mode !== avant.mode || (apres.mode === 'fixe' && apres.jour !== avant.jour)) {
    champs.fixe = apres.mode === 'fixe'
    if (champs.fixe) champs.jour = apres.jour
  }
  if (apres.rappel !== avant.rappel) champs.rappel = apres.rappel || null
  return champs
}

/**
 * Modifier une tâche (/tache/:id/modifier). L'ajout se fait dans la liste, par le
 * champ en bas de chaque jour (SaisieJour).
 */
const FormulairePage = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const [etat, setEtat] = useState({ status: 'loading', origine: null, saisie: vide, essai: 0 })
  const attente = useFinAttente(etat.status === 'loading')

  const retour = () => (location.key === 'default' ? navigate('/', { replace: true }) : navigate(-1))

  useEffect(() => {
    let annule = false
    getTache(id).then(
      (t) => {
        if (annule) return
        if (!t) setEtat((e) => ({ ...e, status: 'error' }))
        else setEtat((e) => ({ ...e, status: 'ready', origine: depuis(t), saisie: depuis(t) }))
      },
      (err) => {
        console.error('[taches] formulaire', err)
        if (!annule) setEtat((e) => ({ ...e, status: 'error' }))
      },
    )
    return () => { annule = true }
  }, [id, etat.essai])

  const envoi = useAction({
    attente: 'Enregistrement de la tâche',
    duree: DUREES.enregistrement,
    echec: "La tâche n'a pas pu être enregistrée. Réessaie.",
  })

  const saisie = etat.saisie
  const changer = (champs) => setEtat((e) => ({ ...e, saisie: { ...e.saisie, ...champs } }))
  const titreVide = saisie.title.trim() === ''
  const jourManquant = saisie.mode === 'fixe' && !saisie.jour
  const raison = titreVide ? "Écris ce qu'il faut faire." : jourManquant ? 'Choisis le jour.' : undefined
  const aEnvoyer = etat.origine ? changements(etat.origine, saisie) : null
  const rienAChanger = aEnvoyer && Object.keys(aEnvoyer).length === 0

  const envoyer = async () => {
    if (raison) return
    if (rienAChanger) {
      retour()
      return
    }
    const { ok } = await envoi.lancer(() => modifierTache(id, aEnvoyer))
    if (ok) retour()
  }

  const entete = <EnTete titre="Modifier la tâche" onBack={retour} />

  if (attente.visible) {
    return (
      <Box sx={{ height: '100%', pt: `${HEADER_HEIGHT}px` }}>
        {entete}
        <BarreAttente place="page" duree={DUREES.chargementPage} {...attente} />
      </Box>
    )
  }

  if (etat.status === 'error') {
    return (
      <Page>
        {entete}
        <CarteSysteme
          titre="Tâche introuvable"
          phrase="Elle n'a pas pu être chargée."
          bouton="Réessayer"
          onClick={() => setEtat((e) => ({ ...e, status: 'loading', essai: e.essai + 1 }))}
        />
      </Page>
    )
  }

  const bas = (
    <BarreBas phrase={raison}>
      {envoi.barre.visible ? (
        <BarreAttente place="barre" {...envoi.barre} sx={{ flex: 1 }} />
      ) : (
        <>
          <Bouton variante="chip" onClick={retour} sx={{ flex: 1 }}>Annuler</Bouton>
          <Bouton onClick={envoyer} disabled={Boolean(raison)} raisonDansBarre sx={{ flex: 2 }}>
            Enregistrer
          </Bouton>
        </>
      )}
    </BarreBas>
  )

  return (
    <Page bas={bas} sx={{ pointerEvents: envoi.enCours ? 'none' : 'auto' }}>
      {entete}
      <Carte sx={{ gap: space[8] }}>
        <Etiquette htmlFor="tache-titre">Quoi</Etiquette>
        <InputBase
          id="tache-titre"
          value={saisie.title}
          onChange={(e) => changer({ title: e.target.value.slice(0, 200) })}
          placeholder="Renvoyer le dossier de la mutuelle"
          multiline
          maxRows={4}
          sx={champ}
        />
      </Carte>

      <Carte sx={{ gap: space[8] }}>
        <Etiquette>Jour</Etiquette>
        <ControleSegmente
          label="Jour"
          options={MODES}
          valeur={saisie.mode}
          onChange={(mode) => changer({ mode, jour: saisie.jour && saisie.jour >= aujourdhuiLocal() ? saisie.jour : aujourdhuiLocal() })}
        />
        {/* Un bloc sans écart : l'Apparition refermée ne laisse pas d'espace en trop. */}
        <Box>
          <Apparition ouvert={saisie.mode === 'fixe'}>
            <InputBase
              type="date"
              value={saisie.jour}
              onChange={(e) => changer({ jour: e.target.value })}
              inputProps={{ min: aujourdhuiLocal(), 'aria-label': 'Jour fixe' }}
              sx={champ}
            />
          </Apparition>
          <Apparition ouvert={saisie.mode !== 'fixe'}>
            <Typography variant="secondaire" sx={{ color: 'muted' }}>Le planning choisit le jour selon la place.</Typography>
          </Apparition>
        </Box>
      </Carte>

      <Carte sx={{ gap: space[8] }}>
        <Etiquette htmlFor="tache-rappel">Rappel</Etiquette>
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: space[8] }}>
            <InputBase
              id="tache-rappel"
              type="datetime-local"
              value={saisie.rappel}
              onChange={(e) => changer({ rappel: e.target.value })}
              sx={{ ...champ, flex: 1 }}
            />
            {saisie.rappel && (
              <BoutonIcone label="Retirer le rappel" onClick={() => changer({ rappel: '' })}>
                <Croix />
              </BoutonIcone>
            )}
          </Box>
          <Apparition ouvert={!saisie.rappel} sx={{ pt: space[8] }}>
            <Typography variant="secondaire" sx={{ color: 'muted' }}>Facultatif : une notification à cette heure-là.</Typography>
          </Apparition>
        </Box>
      </Carte>

      <Carte sx={{ gap: space[8] }}>
        <Etiquette htmlFor="tache-echeance">Échéance</Etiquette>
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: space[8] }}>
            <InputBase
              id="tache-echeance"
              type="date"
              value={saisie.deadline}
              onChange={(e) => changer({ deadline: e.target.value })}
              sx={{ ...champ, flex: 1 }}
            />
            {saisie.deadline && (
              <BoutonIcone label="Retirer l'échéance" onClick={() => changer({ deadline: '' })}>
                <Croix />
              </BoutonIcone>
            )}
          </Box>
          <Apparition ouvert={!saisie.deadline} sx={{ pt: space[8] }}>
            <Typography variant="secondaire" sx={{ color: 'muted' }}>Facultative : sans échéance, la tâche passe quand il y a de la place.</Typography>
          </Apparition>
        </Box>
      </Carte>

      <Carte sx={{ gap: space[8] }}>
        <Etiquette>Priorité</Etiquette>
        <ControleSegmente
          label="Priorité"
          options={PRIORITES}
          valeur={saisie.priority}
          onChange={(priority) => changer({ priority })}
        />
      </Carte>

      <Carte sx={{ gap: space[8] }}>
        <Etiquette>Effort</Etiquette>
        <ControleSegmente
          label="Effort"
          options={EFFORTS}
          valeur={saisie.points ?? 2}
          onChange={(points) => changer({ points })}
        />
      </Carte>

      <Carte sx={{ gap: space[8] }}>
        <Etiquette htmlFor="tache-notes">Précisions</Etiquette>
        <InputBase
          id="tache-notes"
          value={saisie.notes}
          onChange={(e) => changer({ notes: e.target.value.slice(0, 2000) })}
          placeholder="Facultatif"
          multiline
          minRows={3}
          sx={champ}
        />
      </Carte>
    </Page>
  )
}

export default FormulairePage
