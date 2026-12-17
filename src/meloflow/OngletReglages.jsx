import { useEffect, useState } from 'react'
import { useAppNavigate } from '../hooks/useAppNavigate'
import { DUREES } from '../lib/durees'
import { initialeDe, useCompte } from '../lib/compteCtx'
import { radius, space } from '../styles/tokens'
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

const Etiquette = ({ children }) => (
  <Texte variant="etiquette" sx={{ color: 'muted', px: space[4], pt: space[8] }}>{children}</Texte>
)

const ligneInfoSx = {
  display: 'flex', flexDirection: 'column', justifyContent: 'center', minHeight: '56px', px: space[16], py: space[8],
  '& + &': { borderTop: '1px solid var(--line)' },
}

/**
 * Onglet Réglages : compte Spotify (profil, mise à jour, import, déconnexion),
 * état de la collecte, avancement des genres et du tempo (lot M4, lu à
 * l'ouverture, rien n'apparaît si la lecture échoue), puis le compte du Cairn (page Compte : apparence,
 * déconnexion). Sans compte Spotify utilisable : la carte qui débloque.
 */
const OngletReglages = () => {
  const navigate = useAppNavigate()
  const { user } = useCompte()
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
    echec: (err) => err?.message || 'La mise à jour n\'a pas abouti. Réessaie.',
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
            <Etiquette>SPOTIFY</Etiquette>
            {connecte ? (
              <Carte sansMarge>
                <Boite sx={{ display: 'flex', alignItems: 'center', gap: space[12], minHeight: '64px', px: space[16] }}>
                  <Pochette image={statut.profil?.image ?? null} rond />
                  <Boite sx={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                    <Texte variant="corps-fort" noWrap>{statut.profil?.nom ?? 'Compte Spotify'}</Texte>
                    <Texte variant="secondaire" sx={{ color: 'muted' }}>Connecté</Texte>
                  </Boite>
                </Boite>
                <LigneSaisie
                  libelle="Mettre à jour maintenant"
                  sousLigne={resume?.phrase}
                  onClick={mettreAJour}
                />
                <LigneSaisie
                  libelle="Importer ton historique"
                  sousLigne={resume ? `${compter(resume.ecoutes, 'écoute')} et ${compter(resume.likes, 'titre liké', 'titres likés')}` : undefined}
                  onClick={() => { if (!occupe) navigate('/import', { direction: 'forward' }) }}
                />
                <LigneSaisie libelle="Déconnecter Spotify" onClick={() => { if (!occupe) setFeuille(true) }} />
              </Carte>
            ) : <CarteSpotify etat={statut.etat} />}
            {connecte && resume?.erreur && (
              <Texte variant="secondaire" sx={{ fontWeight: 600, px: space[4] }}>
                Dernière collecte en échec : {resume.erreur}
              </Texte>
            )}

            {connecte && enrichissement && (
              <>
                <Etiquette>ENRICHISSEMENT</Etiquette>
                <Carte sansMarge>
                  <Boite sx={ligneInfoSx}>
                    <Texte variant="corps">Genres</Texte>
                    <Texte variant="legende" sx={{ color: 'muted' }}>{enrichissement.genres}</Texte>
                  </Boite>
                  <Boite sx={ligneInfoSx}>
                    <Texte variant="corps">Tempo</Texte>
                    <Texte variant="legende" sx={{ color: 'muted' }}>{enrichissement.tempo}</Texte>
                  </Boite>
                  {enrichissement.energie && (
                    <Boite sx={ligneInfoSx}>
                      <Texte variant="corps">Énergie</Texte>
                      <Texte variant="legende" sx={{ color: 'muted' }}>{enrichissement.energie}</Texte>
                    </Boite>
                  )}
                </Carte>
                {enrichissement.enCours && (
                  <Texte variant="secondaire" sx={{ color: 'muted', px: space[4] }}>
                    Complété petit à petit toutes les 30 minutes : MusicBrainz n'accepte qu'une demande par seconde.
                  </Texte>
                )}
                <Texte variant="secondaire" sx={{ color: 'muted', px: space[4] }}>
                  Énergie des moods : volume du titre (Deezer) 60 %, tempo quand il est connu 25 %, genre de l'artiste
                  15 %. Elle est ensuite rangée de 0 à 100 sur ta bibliothèque : chaque mood garde environ un quart de tes titres.
                </Texte>
              </>
            )}

            <Etiquette>COMPTE</Etiquette>
            <Carte sansMarge>
              <LigneSaisie
                gauche={(
                  <Boite sx={{
                    width: '40px', height: '40px', borderRadius: radius.pill, bgcolor: 'chip', flexShrink: 0,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700,
                  }}>
                    {initialeDe(user)}
                  </Boite>
                )}
                libelle="Ton compte du Cairn"
                sousLigne="Apparence, déconnexion"
                onClick={() => navigate('/compte', { direction: 'forward' })}
              />
            </Carte>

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
