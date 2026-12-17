import { useAppNavigate } from '../hooks/useAppNavigate'
import { space } from '../styles/tokens'
import Carte from '../ui/Carte'
import Bouton from '../ui/Bouton'
import Appuyable from '../ui/Appuyable'
import { appuiLigne } from '../ui/appui'
import { ChevronDroit } from '../ui/Icones'
import Boite from '../ui/Boite'
import Texte from '../ui/Texte'
import Onglet from './Onglet'
import CarteSpotify from './CarteSpotify'
import Mosaique from './Mosaique'
import { adresseDuMois, etatPlaylist } from './playlist'
import { aujourdhuiParis, libellePeriode } from './stats'

/**
 * Onglet Playlists (lot M3, choix d'Alexis du 17 décembre 2026) : la playlist du
 * mois en cours en tête, puis les playlists déjà créées, de la plus récente à la
 * plus ancienne. Chacune ouvre le créateur de son mois.
 */
const OngletPlaylists = () => {
  const navigate = useAppNavigate()
  const ouvrir = (mois) => navigate(`/playlist/${adresseDuMois(mois)}`, { direction: 'forward' })
  const mois = `${aujourdhuiParis().slice(0, 7)}-01`

  return (
    <Onglet titre="Playlists">
      {({ statut, playlists }) => {
        if (statut.etat !== 'connectee') return <CarteSpotify etat={statut.etat} />
        const liste = playlists ?? []
        const duMois = liste.find((p) => p.mois === mois) ?? null
        const passees = liste.filter((p) => p.mois !== mois)
        return (
          <>
            <Carte sx={{ gap: space[16] }}>
              <Boite sx={{ display: 'flex', gap: space[16], alignItems: 'center' }}>
                <Mosaique images={duMois?.pochettes ?? []} mois={mois} taille={88} />
                <Boite sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: space[4] }}>
                  <Texte variant="etiquette" sx={{ color: 'muted' }}>PLAYLIST DU MOIS</Texte>
                  <Texte variant="titre-barre" sx={{ fontWeight: 700 }}>{libellePeriode({ type: 'mois', debut: mois })}</Texte>
                  <Texte variant="secondaire" sx={{ color: 'muted' }}>
                    {duMois ? etatPlaylist(duMois) : 'En cours · à créer quand tu veux'}
                  </Texte>
                </Boite>
              </Boite>
              <Bouton pleineLargeur onClick={() => ouvrir(mois)}>
                {duMois ? 'Voir la playlist' : 'Préparer la playlist'}
              </Bouton>
            </Carte>

            <Texte variant="titre-section" component="h2" sx={{ px: space[4], pt: space[8] }}>Tes playlists</Texte>
            {passees.length === 0 ? (
              <Texte variant="secondaire" sx={{ color: 'muted', px: space[4] }}>
                Les playlists que tu crées s&apos;ajoutent ici. Tu peux aussi préparer celle d&apos;un mois passé depuis le créateur.
              </Texte>
            ) : (
              <Carte sansMarge>
                {passees.map((p) => (
                  <Appuyable
                    key={p.mois}
                    onClick={() => ouvrir(p.mois)}
                    sx={{
                      display: 'flex', alignItems: 'center', gap: space[12], minHeight: '64px', px: space[16], py: space[8],
                      textAlign: 'left', width: '100%', justifyContent: 'flex-start',
                      '& + &': { borderTop: '1px solid var(--line)' },
                      ...appuiLigne,
                    }}
                  >
                    <Mosaique images={p.pochettes ?? []} taille={44} />
                    <Boite sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                      <Texte variant="corps-fort" noWrap>{libellePeriode({ type: 'mois', debut: p.mois })}</Texte>
                      <Texte variant="secondaire" sx={{ color: 'muted' }}>{etatPlaylist(p)}</Texte>
                    </Boite>
                    <Boite component="span" sx={{ display: 'flex', color: 'muted' }}><ChevronDroit taille={16} /></Boite>
                  </Appuyable>
                ))}
              </Carte>
            )}
          </>
        )
      }}
    </Onglet>
  )
}

export default OngletPlaylists
