import { useMemo, useState } from 'react'
import { useAppNavigate } from '../hooks/useAppNavigate'
import { DUREES } from '../lib/durees'
import { radius, size, space, textStyles } from '../styles/tokens'
import Appuyable from '../ui/Appuyable'
import BarreAttente from '../ui/BarreAttente'
import Champ from '../ui/Champ'
import { ChevronDroit, Croix, Loupe } from '../ui/Icones'
import BoutonIcone from '../ui/BoutonIcone'
import Boite from '../ui/Boite'
import Texte from '../ui/Texte'
import Onglet from './Onglet'
import CarteSpotify from './CarteSpotify'
import ListeTitres from './ListeTitres'
import EchecTitres from './EchecTitres'
import { useReserve } from './useReserve'
import { aVerifier, listeTitres } from './moods'

const nombre = new Intl.NumberFormat('fr-FR')

// Recherche gardée le temps de la session : retrouvée au retour d'une fiche.
let rechercheGardee = ''

/**
 * Onglet Titres (maquette validée le 18 décembre 2026) : recherche, ligne « À
 * vérifier » (titres que le modèle a classés avec une confiance basse, ni
 * modifiés ni validés), puis tous les titres de la réserve, les plus écoutés
 * d'abord. Toucher un titre ouvre sa fiche.
 */
const OngletTitres = () => {
  const navigate = useAppNavigate()
  const { reserve, attente, echec, relire } = useReserve()
  const [recherche, setRechercheEtat] = useState(rechercheGardee)
  const setRecherche = (v) => {
    rechercheGardee = v
    setRechercheEtat(v)
  }
  const titres = useMemo(() => (reserve ? listeTitres(reserve, recherche) : []), [reserve, recherche])
  const nVerifier = useMemo(() => (reserve ? reserve.filter(aVerifier).length : 0), [reserve])

  return (
    <Onglet titre="Titres" pret={Boolean(reserve) && !attente.visible}>
      {({ statut }) => {
        if (statut.etat !== 'connectee') return <CarteSpotify etat={statut.etat} />
        if (attente.visible) return <BarreAttente place="section" duree={DUREES.reserveMeloflow} {...attente} />
        if (echec) return <EchecTitres onReessayer={relire} />
        return (
          <>
            <Boite component="label" sx={{
              cursor: 'text', display: 'flex', alignItems: 'center', gap: space[8], bgcolor: 'surface', borderRadius: radius.card,
              pl: space[16], pr: space[4], minHeight: size.ligne, color: 'muted',
            }}>
              <Loupe taille={20} />
              <Champ
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Rechercher"
                inputProps={{ 'aria-label': 'Rechercher un titre ou un artiste', enterKeyHint: 'search', type: 'search' }}
                sx={{ ...textStyles.corps, fontSize: '16px', flex: 1, color: 'ink' }}
              />
              {recherche && (
                <BoutonIcone label="Effacer la recherche" onClick={() => setRecherche('')} sx={{ color: 'muted' }}>
                  <Croix taille={18} />
                </BoutonIcone>
              )}
            </Boite>

            {nVerifier > 0 && !recherche && (
              <Appuyable
                onClick={() => navigate('/titres/verifier', { direction: 'forward' })}
                sx={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%',
                  bgcolor: 'surface', borderRadius: radius.card, px: space[16], minHeight: '52px',
                }}
              >
                <Texte variant="corps-fort">À vérifier</Texte>
                <Boite component="span" sx={{ display: 'flex', alignItems: 'center', gap: space[4], color: 'muted' }}>
                  <Texte variant="corps-fort" sx={{ color: 'muted' }}>{nombre.format(nVerifier)}</Texte>
                  <ChevronDroit taille={16} />
                </Boite>
              </Appuyable>
            )}

            {titres.length === 0 && recherche
              ? <Texte variant="secondaire" sx={{ color: 'muted', px: space[4] }}>Aucun titre trouvé.</Texte>
              : <ListeTitres cle="titres" titres={titres} />}
          </>
        )
      }}
    </Onglet>
  )
}

export default OngletTitres
