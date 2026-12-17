import { useEffect, useState } from 'react'
import { HAUT_BARRE } from '../components/AppHeader'
import CarteSysteme from '../components/CarteSysteme'
import { DUREES } from '../lib/durees'
import { radius, space } from '../styles/tokens'
import Page from '../ui/Page'
import Carte from '../ui/Carte'
import LigneSaisie from '../ui/LigneSaisie'
import Pastille from '../ui/Pastille'
import FeuilleFlottante from '../ui/FeuilleFlottante'
import BarreAttente from '../ui/BarreAttente'
import { useAction } from '../ui/useAction'
import { useAuRetour } from '../ui/useAuRetour'
import { useFinAttente } from '../ui/useFinAttente'
import { useMessage } from '../ui/useMessage'
import Boite from '../ui/Boite'
import Texte from '../ui/Texte'
import EnTete from './EnTete'
import { carteConnexion, lireRetourSpotify } from './connexion'
import { connecterSpotify, deconnecterSpotify, lireAccueil, reprendreConnexion } from './spotify'
import { useAppNavigate } from '../hooks/useAppNavigate'
import Collecte from './Collecte'
import { lireCollecte, synchroniser } from './collecteApi'

// La carte d'attente annule l'écart de la colonne : son propre écart s'ouvre et se
// replie avec elle (comme Sources de données).
const ATTENTE_SX = { mb: `-${space[12]}`, '& .repli-interieur': { pb: space[12] } }

// Retour de l'autorisation Spotify, lu une fois au chargement puis retiré de l'adresse.
// L'échec n'est dit qu'une fois, même si l'accueil est remonté.
const retourSpotify = lireRetourSpotify(window.location.search)
let echecADire = retourSpotify ? !retourSpotify.ok : false
if (retourSpotify) {
  const { pathname, hash } = window.location
  window.history.replaceState(window.history.state, '', `${pathname}${retourSpotify.search}${hash}`)
}

/** Photo du profil Spotify en rond de 32 px, ou l'initiale du nom. */
const Avatar = ({ profil }) => (
  <Boite
    aria-hidden="true"
    sx={{
      width: '32px', height: '32px', flexShrink: 0, borderRadius: radius.pill, overflow: 'hidden',
      bgcolor: 'chip', display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}
  >
    {profil?.image
      ? <Boite component="img" src={profil.image} alt="" sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      : <Texte variant="secondaire" sx={{ fontWeight: 700 }}>{profil?.nom?.[0]?.toUpperCase() ?? '?'}</Texte>}
  </Boite>
)

/**
 * Accueil de Meloflow : l'état de la connexion Spotify. Sans compte relié, expiré ou
 * refusé : une carte avec l'action qui débloque. Connecté : le profil (sa feuille pour
 * déconnecter), puis la collecte (lot M1). Les statistiques et la playlist du mois
 * viendront ici.
 */
const Accueil = () => {
  const [chargement, setChargement] = useState(() => ({ status: 'loading', essai: 0, lecture: reprendreConnexion() }))
  const attente = useFinAttente(chargement.status === 'loading')
  const [feuille, setFeuille] = useState(null) // 'compte' | 'confirmation' | null
  const { afficher } = useMessage()
  const navigate = useAppNavigate()

  const connexion = useAction({
    attente: 'Connexion à Spotify',
    duree: DUREES.sources,
    echec: 'La connexion à Spotify n\'a pas abouti. Réessaie.',
  })
  const deconnexion = useAction({
    attente: 'Déconnexion de Spotify',
    duree: DUREES.sources,
    echec: 'La déconnexion de Spotify n\'a pas abouti. Réessaie.',
  })
  const miseAJour = useAction({
    attente: 'Mise à jour depuis Spotify',
    duree: DUREES.synchroMeloflow,
    echec: (err) => err?.message || 'La mise à jour n\'a pas abouti. Réessaie.',
  })

  // Échec du retour d'autorisation : dit une fois. Réussite : la page montre le profil.
  useEffect(() => {
    if (!echecADire) return
    echecADire = false
    afficher('La connexion à Spotify n\'a pas abouti. Réessaie.')
  }, [afficher])

  useEffect(() => {
    if (chargement.status !== 'loading') return undefined
    let annule = false
    const lecture = chargement.lecture ?? lireAccueil()
    lecture.then(({ statut, collecte, erreur }) => {
      if (annule) return
      if (erreur) {
        console.error('[meloflow] connexion :', erreur)
        setChargement((c) => ({ ...c, status: 'error', lecture: null }))
      } else {
        setChargement((c) => ({ ...c, status: 'ready', statut, collecte, lecture: null }))
      }
    })
    return () => { annule = true }
  }, [chargement.status, chargement.essai, chargement.lecture])

  // Retour au premier plan : après l'autorisation dans une feuille Safari (app installée),
  // l'état est relu sans barre ; un échec garde ce qui est affiché.
  useAuRetour(async () => {
    const { statut, collecte, erreur } = await lireAccueil()
    if (erreur) return
    setChargement((c) => (c.status === 'ready' ? { ...c, statut, collecte: collecte ?? c.collecte } : c))
  }, { desactive: chargement.status !== 'ready' || connexion.enCours || deconnexion.enCours || miseAJour.enCours })

  const relire = () => setChargement((c) => ({ ...c, status: 'loading', essai: c.essai + 1, lecture: null }))

  if (attente.visible) {
    return (
      <>
        <EnTete titre="Meloflow" />
        <Boite sx={{ height: '100%', pt: HAUT_BARRE }}>
          <BarreAttente place="page" duree={DUREES.sources} {...attente} />
        </Boite>
      </>
    )
  }

  if (chargement.status === 'error') {
    return (
      <Page>
        <EnTete titre="Meloflow" />
        <CarteSysteme
          titre="Ta connexion Spotify n'a pas pu être lue"
          phrase="Vérifie ta connexion, puis réessaie."
          bouton="Réessayer"
          onClick={relire}
        />
      </Page>
    )
  }

  const { etat, profil } = chargement.statut
  const carte = carteConnexion(etat)
  const occupe = connexion.enCours || deconnexion.enCours || miseAJour.enCours
  const nom = profil?.nom ?? 'Compte Spotify'

  const deconnecter = async () => {
    const { ok } = await deconnexion.lancer(deconnecterSpotify)
    if (ok) setChargement((c) => ({ ...c, statut: { etat: 'absente', profil: null } }))
  }

  // Collecte tout de suite, puis relit les chiffres (même si elle a échoué : l'erreur
  // est enregistrée avec eux).
  const mettreAJour = async () => {
    await miseAJour.lancer(synchroniser)
    try {
      const collecte = await lireCollecte()
      setChargement((c) => ({ ...c, collecte }))
    } catch (err) {
      console.error('[meloflow] collecte :', err)
    }
  }

  return (
    <Page>
      <EnTete
        titre="Meloflow"
        // Connecté : les actions de la collecte dans les trois points.
        actions={carte ? undefined : [
          { label: 'Mettre à jour maintenant', onClick: mettreAJour, disabled: occupe },
          { label: 'Importer ton historique', onClick: () => navigate('/import', { direction: 'forward' }), disabled: occupe },
        ]}
      />
      <BarreAttente place="carte" {...connexion.barre} sx={ATTENTE_SX} />
      <BarreAttente place="carte" {...deconnexion.barre} sx={ATTENTE_SX} />
      <BarreAttente place="carte" {...miseAJour.barre} sx={ATTENTE_SX} />

      {carte ? (
        <CarteSysteme
          titre={carte.titre}
          phrase={carte.phrase}
          bouton={carte.bouton}
          onClick={() => {
            if (occupe) return
            if (carte.action === 'relire') relire()
            else connexion.lancer(connecterSpotify)
          }}
        />
      ) : (
        <>
          <Carte sansMarge>
            <LigneSaisie
              type="choix"
              libelle={nom}
              libelleFort
              gauche={<Avatar profil={profil} />}
              droite={<Pastille variante="pleine">Connecté</Pastille>}
              disabled={occupe}
              onClick={() => setFeuille('compte')}
              sx={{ minHeight: '56px' }}
            />
          </Carte>
          <Collecte collecte={chargement.collecte} />
        </>
      )}

      <FeuilleFlottante
        ouverte={feuille === 'compte'}
        onFermer={() => setFeuille(null)}
        titre={`Spotify · ${nom}`}
        lignes={[{ libelle: 'Déconnecter Spotify', sansFermer: true, onClick: () => setFeuille('confirmation') }]}
      />
      <FeuilleFlottante
        ouverte={feuille === 'confirmation'}
        onFermer={() => setFeuille(null)}
        titre="Meloflow oublie l'accès à ton compte. Ton compte Spotify n'est pas modifié."
        lignes={[{ libelle: 'Déconnecter Spotify', onClick: deconnecter }]}
        fermerLibelle="Annuler"
      />
    </Page>
  )
}

export default Accueil
