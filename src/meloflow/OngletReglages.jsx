import { useEffect, useState } from 'react'
import { useAppNavigate } from '../hooks/useAppNavigate'
import { DUREES } from '../lib/durees'
import { space } from '../styles/tokens'
import Appuyable from '../ui/Appuyable'
import Bouton from '../ui/Bouton'
import Carte from '../ui/Carte'
import LigneSaisie from '../ui/LigneSaisie'
import FeuilleFlottante from '../ui/FeuilleFlottante'
import BarreAttente from '../ui/BarreAttente'
import { useAction } from '../ui/useAction'
import Boite from '../ui/Boite'
import Texte from '../ui/Texte'
import Onglet from './Onglet'
import CarteSpotify from './CarteSpotify'
import { ATTENTE_SX } from './styles'
import { Pochette } from './Stats'
import { compter, lignesEnrichissement, resumeCollecte } from './collecte'
import { lireCollecte, lireEnrichissementBrut, synchroniser } from './collecteApi'
import { majMagasin } from './magasin'
import { chargerStats, periodeMemorisee } from './statsCharge'
import { deconnecterSpotify } from './spotify'

/** Ligne d'information : libellé à gauche, valeur muted à droite, filet entre deux. */
const LigneInfo = ({ libelle, valeur }) => (
  <Boite sx={{
    display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: space[12], minHeight: '56px', px: space[16],
    '& + &': { borderTop: '1px solid var(--line)' },
  }}>
    <Texte variant="corps">{libelle}</Texte>
    <Texte variant="corps" sx={{ color: 'muted', fontVariantNumeric: 'tabular-nums' }}>{valeur}</Texte>
  </Boite>
)

/**
 * Onglet Réglages (variante A, choix d'Alexis du 19 décembre 2026) : profil
 * Spotify en tête, une action par carte (mise à jour, import), avancement du
 * classement et du tempo (lu à l'ouverture, rien n'apparaît si la lecture
 * échoue), puis « Déconnecter Spotify ». Le compte du Cairn s'ouvre par le bouton de la barre du haut. Sans compte Spotify utilisable : la carte qui débloque.
 */
const OngletReglages = () => {
  const navigate = useAppNavigate()
  const [feuille, setFeuille] = useState(false)
  const [enrichissement, setEnrichissement] = useState(null)

  useEffect(() => {
    let annule = false
    lireEnrichissementBrut().then(
      (brut) => { if (!annule) setEnrichissement(lignesEnrichissement(brut)) },
      (err) => console.error('[meloflow] enrichissement :', err),
    )
    return () => { annule = true }
  }, [])
  const deconnexion = useAction({
    attente: 'Déconnexion de Spotify',
    duree: DUREES.sources,
    echec: 'La déconnexion de Spotify n\'a pas abouti. Réessaie.',
  })
  const miseAJour = useAction({
    attente: 'Mise à jour depuis Spotify',
    duree: DUREES.synchroMeloflow,
    echec: (err) => (err?.lisible && err.message) || 'La mise à jour n\'a pas abouti. Réessaie.',
  })
  const occupe = deconnexion.enCours || miseAJour.enCours

  const deconnecter = async () => {
    const { ok } = await deconnexion.lancer(deconnecterSpotify)
    if (ok) majMagasin({ statut: { etat: 'absente', profil: null } })
  }

  // Collecte tout de suite, puis relit l'état et les statistiques (même si elle a
  // échoué : l'erreur est enregistrée avec l'état).
  const mettreAJour = async () => {
    if (occupe) return
    await miseAJour.lancer(synchroniser)
    const [collecte, stats] = await Promise.all([
      lireCollecte().catch((err) => {
        console.error('[meloflow] collecte :', err)
        return null
      }),
      chargerStats(periodeMemorisee()),
    ])
    majMagasin((e) => ({ collecte: collecte ?? e.collecte, stats: stats ?? e.stats }))
  }

  return (
    <Onglet titre="Réglages">
      {({ statut, collecte }) => {
        const connecte = statut.etat === 'connectee'
        const resume = collecte ? resumeCollecte(collecte, collecte.luLe) : null
        return (
          <>
            <BarreAttente place="carte" {...deconnexion.barre} sx={ATTENTE_SX} />
            <BarreAttente place="carte" {...miseAJour.barre} sx={ATTENTE_SX} />
            {connecte ? (
              <>
                <Boite sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: space[4], pb: space[8] }}>
                  <Pochette image={statut.profil?.image ?? null} rond taille={96} />
                  <Texte variant="titre-section" component="p" noWrap sx={{ pt: space[8], maxWidth: '100%' }}>
                    {statut.profil?.nom ?? 'Compte Spotify'}
                  </Texte>
                  <Texte variant="secondaire" sx={{ color: 'muted' }}>Connecté à Spotify</Texte>
                </Boite>
                <Carte sx={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[12] }}>
                  <Boite sx={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                    <Texte variant="corps-fort">Dernière mise à jour</Texte>
                    {resume && <Texte variant="secondaire" sx={{ color: 'muted' }}>{resume.maj}</Texte>}
                  </Boite>
                  <Bouton petit onClick={mettreAJour} disabled={occupe} raisonDansBarre>Mettre à jour</Bouton>
                </Carte>
                {resume?.erreur && (
                  <Texte variant="secondaire" sx={{ fontWeight: 600, px: space[4] }}>
                    Dernière collecte en échec : {resume.erreur}
                  </Texte>
                )}
                <Carte sansMarge>
                  <LigneSaisie
                    libelle="Importer ton historique"
                    libelleFort
                    sousLigne={resume ? `${compter(resume.ecoutes, 'écoute')} et ${compter(resume.likes, 'titre liké', 'titres likés')}` : undefined}
                    onClick={() => { if (!occupe) navigate('/import', { direction: 'forward' }) }}
                  />
                </Carte>
                {enrichissement && (
                  <Carte sansMarge>
                    <LigneInfo libelle="Titres classés" valeur={enrichissement.classement} />
                    <LigneInfo libelle="Tempo connu" valeur={enrichissement.tempo} />
                  </Carte>
                )}
                <Appuyable
                  onClick={() => { if (!occupe) setFeuille(true) }}
                  sx={{ alignSelf: 'center', minHeight: '44px', px: space[16] }}
                >
                  <Texte variant="corps-fort" component="span">Déconnecter Spotify</Texte>
                </Appuyable>
              </>
            ) : <CarteSpotify etat={statut.etat} />}

            <FeuilleFlottante
              ouverte={feuille}
              onFermer={() => setFeuille(false)}
              titre="Meloflow oublie l'accès à ton compte. Ton compte Spotify n'est pas modifié."
              lignes={[{ libelle: 'Déconnecter Spotify', onClick: deconnecter }]}
              fermerLibelle="Annuler"
            />
          </>
        )
      }}
    </Onglet>
  )
}

export default OngletReglages
