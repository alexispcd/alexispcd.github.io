import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { Box, InputBase, Typography } from '@mui/material'
import { radius, space, textStyles } from '../styles/tokens'
import { DUREES } from '../lib/durees'
import { HEADER_HEIGHT } from '../components/AppHeader'
import CarteSysteme from '../components/CarteSysteme'
import Page from '../ui/Page'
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
import { PRIORITES } from './jours'
import { ajouterTache, getTache, modifierTache } from './donnees'

// Ajout : l'IA estime l'effort avant la réponse (15 s au plus côté serveur).
const DUREE_AJOUT = 3000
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

const vide = { title: '', deadline: '', priority: 'normale', points: null, notes: '' }

const depuis = (t) => ({
  title: t.title ?? '',
  deadline: t.deadline ?? '',
  priority: t.priority ?? 'normale',
  points: t.points,
  notes: t.notes ?? '',
})

/** Champs changés par rapport à la tâche d'origine, au format de la fonction `taches`. */
const changements = (avant, apres) => {
  const champs = {}
  if (apres.title.trim() !== avant.title) champs.title = apres.title.trim()
  if (apres.deadline !== avant.deadline) champs.deadline = apres.deadline || null
  if (apres.priority !== avant.priority) champs.priority = apres.priority
  if (apres.points !== avant.points && apres.points !== null) champs.points = apres.points
  if (apres.notes.trim() !== avant.notes.trim()) champs.notes = apres.notes.trim() || null
  return champs
}

/** Ajouter une tâche (/ajouter) ou la modifier (/tache/:id/modifier). */
const FormulairePage = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const modification = Boolean(id)
  const [etat, setEtat] = useState(() => (modification
    ? { status: 'loading', origine: null, saisie: vide, essai: 0 }
    : { status: 'ready', origine: null, saisie: vide, essai: 0 }))
  const attente = useFinAttente(etat.status === 'loading')

  const retour = () => (location.key === 'default' ? navigate('/', { replace: true }) : navigate(-1))

  useEffect(() => {
    if (!modification) return undefined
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
  }, [id, modification, etat.essai])

  const envoi = useAction({
    attente: modification ? 'Enregistrement de la tâche' : 'Ajout de ta tâche',
    duree: modification ? DUREES.enregistrement : DUREE_AJOUT,
    succes: (reponse) => reponse?.message ?? null,
    echec: modification ? "La tâche n'a pas pu être enregistrée. Réessaie." : "La tâche n'a pas pu être ajoutée. Réessaie.",
  })

  const saisie = etat.saisie
  const changer = (champs) => setEtat((e) => ({ ...e, saisie: { ...e.saisie, ...champs } }))
  const titreVide = saisie.title.trim() === ''
  const aEnvoyer = modification && etat.origine ? changements(etat.origine, saisie) : null
  const rienAChanger = modification && aEnvoyer && Object.keys(aEnvoyer).length === 0

  const envoyer = async () => {
    if (titreVide) return
    if (rienAChanger) {
      retour()
      return
    }
    const { ok } = await envoi.lancer(() => (modification
      ? modifierTache(id, aEnvoyer)
      : ajouterTache({
          title: saisie.title.trim(),
          deadline: saisie.deadline || null,
          priority: saisie.priority,
          notes: saisie.notes.trim() || null,
        })))
    if (ok) retour()
  }

  const titrePage = modification ? 'Modifier la tâche' : 'Nouvelle tâche'
  const entete = <EnTete titre={titrePage} onBack={retour} />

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
    <BarreBas phrase={titreVide ? "Écris ce qu'il faut faire." : undefined}>
      {envoi.barre.visible ? (
        <BarreAttente place="barre" {...envoi.barre} sx={{ flex: 1 }} />
      ) : (
        <>
          <Bouton variante="chip" onClick={retour} sx={{ flex: 1 }}>Annuler</Bouton>
          <Bouton onClick={envoyer} disabled={titreVide} raisonDansBarre sx={{ flex: 2 }}>
            {modification ? 'Enregistrer' : 'Ajouter'}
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
          autoFocus={!modification}
          multiline
          maxRows={4}
          sx={champ}
        />
      </Carte>

      <Carte sx={{ gap: space[8] }}>
        <Etiquette htmlFor="tache-echeance">Échéance</Etiquette>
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
        {!saisie.deadline && (
          <Typography variant="secondaire" sx={{ color: 'muted' }}>Facultative : sans échéance, la tâche passe quand il y a de la place.</Typography>
        )}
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

      {modification && (
        <Carte sx={{ gap: space[8] }}>
          <Etiquette>Effort</Etiquette>
          <ControleSegmente
            label="Effort"
            options={EFFORTS}
            valeur={saisie.points ?? 2}
            onChange={(points) => changer({ points })}
          />
        </Carte>
      )}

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
