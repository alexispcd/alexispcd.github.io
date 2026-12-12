import { useCallback, useState } from 'react'
import { useAppCtx } from '../../lib/context'
import { DUREES } from '../../lib/durees'
import { space } from '../../styles/tokens'
import {
  createUser, deleteUser, disableUser, enableUser, reinviteUser, setUserModules,
} from '../../lib/admin'
import BarreAttente from '../../ui/BarreAttente'
import FeuilleFlottante from '../../ui/FeuilleFlottante'
import { useAction } from '../../ui/useAction'
import { assignableModules } from '../registry'
import { changerComptes, relireComptes } from './magasin'
import { nombreChangements, titreDesactivation, titreSuppression } from './comptes'
import FicheCompte from './FicheCompte'
import FeuilleAjout from './FeuilleAjout'

// La carte d'attente annule l'écart de la colonne : son propre écart s'ouvre et se
// replie avec elle (comme Sources de données).
const ATTENTE_SX = { mb: `-${space[12]}`, '& .MuiCollapse-wrapperInner': { pb: space[12] } }

const SAISIE_VIDE = { email: '', modules: [] }

const echecRelecture = (err) => console.error('[admin] relecture des comptes :', err)

/**
 * Fiche, ajout et confirmations d'un compte, communs à la liste et à « Tous les
 * comptes ». Chaque action réseau ferme la feuille, montre sa carte d'attente en tête
 * de page puis son Message.
 * Renvoie { ouvrirFiche(id), ouvrirAjout(), occupe, attentes, feuilles } : `attentes`
 * se pose en tête de la Page, `feuilles` n'importe où dedans.
 */
export const useGestionComptes = (comptes) => {
  const { user, refreshAccess } = useAppCtx()
  const moi = user?.id
  // 'fiche' | 'quitter' | 'desactiver' | 'supprimer' | 'ajout' | null
  const [feuille, setFeuille] = useState(null)
  // Compte visé, gardé pendant que la feuille descend et pendant l'action.
  const [cibleId, setCibleId] = useState(null)
  // Modules changés dans la fiche et pas encore enregistrés, par compte : un
  // enregistrement qui n'a pas abouti reste en attente à la réouverture.
  const [enAttente, setEnAttente] = useState({})
  const [saisie, setSaisie] = useState(SAISIE_VIDE)

  const cible = comptes.find((c) => c.id === cibleId) ?? null
  const modulesFiche = cible ? (enAttente[cible.id] ?? cible.modules) : []

  const modules = useAction({
    attente: 'Enregistrement des modules', duree: DUREES.administration,
    succes: (r) => (r?.aRecharger ? 'Modules enregistrés. Recharge pour les appliquer.' : 'Modules enregistrés'),
    echec: 'Les modules n\'ont pas pu être enregistrés. Réessaie.',
  })
  const desactivation = useAction({
    attente: 'Désactivation du compte', duree: DUREES.administration,
    succes: 'Compte désactivé', echec: 'Le compte n\'a pas pu être désactivé. Réessaie.',
  })
  const reactivation = useAction({
    attente: 'Réactivation du compte', duree: DUREES.administration,
    succes: 'Compte réactivé', echec: 'Le compte n\'a pas pu être réactivé. Réessaie.',
  })
  const suppression = useAction({
    attente: 'Suppression du compte', duree: DUREES.administration,
    succes: 'Compte supprimé', echec: 'Le compte n\'a pas pu être supprimé. Réessaie.',
  })
  const renvoi = useAction({
    attente: 'Nouvel envoi de l\'invitation', duree: DUREES.administration,
    succes: 'Invitation renvoyée', echec: 'L\'invitation n\'a pas pu être renvoyée. Réessaie.',
  })
  const invitation = useAction({
    attente: 'Envoi de l\'invitation', duree: DUREES.administration,
    succes: (email) => `Invitation envoyée à ${email}`,
    echec: (err) => (err?.status === 409
      ? 'Un compte existe déjà avec cet e-mail.'
      : 'L\'invitation n\'a pas pu être envoyée. Réessaie.'),
  })
  const actions = [modules, desactivation, reactivation, suppression, renvoi, invitation]
  const occupe = actions.some((a) => a.enCours)

  const majCompte = (id, patch) => changerComptes((liste) => liste.map((c) => (c.id === id ? { ...c, ...patch } : c)))
  const oublierAttente = (id) => setEnAttente((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== id)))

  const ouvrirFiche = (id) => {
    setCibleId(id)
    setFeuille('fiche')
  }
  // Stable : posée dans la barre du haut par un effet de la page.
  const ouvrirAjout = useCallback(() => setFeuille('ajout'), [])
  const fermer = () => setFeuille(null)

  // Fermer la fiche avec un changement demande confirmation.
  const fermerFiche = () => {
    if (cible && nombreChangements(cible.modules, modulesFiche) > 0) setFeuille('quitter')
    else fermer()
  }

  const enregistrer = async () => {
    const { id } = cible
    const voulus = modulesFiche
    fermer()
    const { ok } = await modules.lancer(async () => {
      const res = await setUserModules(id, voulus)
      majCompte(id, { modules: res.modules })
      // Tes propres droits : l'Accueil et les routes suivent tout de suite.
      if (id === moi) {
        try {
          await refreshAccess()
        } catch (err) {
          console.error('[admin] refreshAccess :', err)
          return { aRecharger: true }
        }
      }
      return {}
    })
    if (ok) oublierAttente(id)
  }

  const desactiver = async () => {
    const { id } = cible
    const { ok } = await desactivation.lancer(() => disableUser(id))
    // La date de désactivation vient du serveur : relue sans attente.
    if (ok) {
      majCompte(id, { disabled: true })
      relireComptes().catch(echecRelecture)
    }
  }

  const reactiver = async () => {
    const { id } = cible
    const { ok } = await reactivation.lancer(() => enableUser(id))
    if (ok) majCompte(id, { disabled: false, banned_until: null })
  }

  const supprimer = async () => {
    const { id } = cible
    const { ok } = await suppression.lancer(() => deleteUser(id))
    if (ok) {
      changerComptes((liste) => liste.filter((c) => c.id !== id))
      oublierAttente(id)
    }
  }

  // Le compte est recréé avec un nouvel id : la liste est relue.
  const renvoyer = async () => {
    const { id } = cible
    const { ok } = await renvoi.lancer(() => reinviteUser(id))
    if (ok) {
      oublierAttente(id)
      relireComptes().catch(echecRelecture)
    }
  }

  const inviter = async () => {
    const { email, modules: mods } = saisie
    fermer()
    const { ok } = await invitation.lancer(async () => {
      await createUser(email.trim(), mods)
      return email.trim().toLowerCase()
    })
    if (!ok) return
    setSaisie(SAISIE_VIDE)
    // Compte créé : un échec de la relecture ne change pas ce résultat.
    relireComptes().catch(echecRelecture)
  }

  const attentes = actions.map((a) => (
    <BarreAttente key={a.barre.phrase} place="carte" {...a.barre} sx={ATTENTE_SX} />
  ))

  const feuilles = (
    <>
      <FicheCompte
        ouverte={feuille === 'fiche'}
        compte={cible}
        moi={moi}
        modules={modulesFiche}
        onModules={(mods) => setEnAttente((e) => ({ ...e, [cible.id]: mods }))}
        onFermer={fermerFiche}
        onEnregistrer={enregistrer}
        onDesactiver={() => setFeuille('desactiver')}
        onReactiver={() => { fermer(); reactiver() }}
        onRenvoyer={() => { fermer(); renvoyer() }}
        onSupprimer={() => setFeuille('supprimer')}
      />
      <FeuilleFlottante
        ouverte={feuille === 'quitter'}
        onFermer={() => setFeuille('fiche')}
        titre="Tes changements ne sont pas enregistrés."
        lignes={[{ libelle: 'Quitter sans enregistrer', sansFermer: true, onClick: () => { fermer(); if (cible) oublierAttente(cible.id) } }]}
        fermerLibelle="Rester"
      />
      <FeuilleFlottante
        ouverte={feuille === 'desactiver'}
        onFermer={() => setFeuille('fiche')}
        titre={cible ? titreDesactivation(cible) : ''}
        lignes={[{ libelle: 'Désactiver le compte', sansFermer: true, onClick: () => { fermer(); desactiver() } }]}
        fermerLibelle="Annuler"
      />
      <FeuilleFlottante
        ouverte={feuille === 'supprimer'}
        onFermer={() => setFeuille('fiche')}
        titre={cible ? titreSuppression(cible, assignableModules()) : ''}
        lignes={[{ libelle: 'Supprimer le compte', sansFermer: true, onClick: () => { fermer(); supprimer() } }]}
        fermerLibelle="Annuler"
      />
      <FeuilleAjout
        ouverte={feuille === 'ajout'}
        saisie={saisie}
        onSaisie={setSaisie}
        onInviter={inviter}
        onFermer={fermer}
      />
    </>
  )

  return { ouvrirFiche, ouvrirAjout, occupe, attentes, feuilles }
}
