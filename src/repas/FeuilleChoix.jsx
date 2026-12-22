import { useState } from 'react'
import FeuilleFlottante from '../ui/FeuilleFlottante'
import { Flocon, Loupe } from '../ui/Icones'
import { appuiLigne, focusContourInterieur } from '../ui/appui'
import { radius, space, textStyles } from '../styles/tokens'
import { anciennete, normaliser, platsVisibles } from './plats'
import { blocFeuille, champ, titreFeuille } from './styles'
import Boite from '../ui/Boite'
import Appuyable from '../ui/Appuyable'
import Champ from '../ui/Champ'
import Texte from '../ui/Texte'

const ligne = {
  ...textStyles['corps-fort'], flexShrink: 0, minHeight: 48, px: space[12], gap: space[8],
  justifyContent: 'flex-start', textAlign: 'left', borderRadius: radius.inner, ...appuiLigne, ...focusContourInterieur,
}

const Section = ({ titre, children }) => (
  <>
    <Texte variant="etiquette" sx={{ color: 'muted', px: space[12], pt: space[8], pb: '2px' }}>{titre}</Texte>
    {children}
  </>
)

const Ligne = ({ nom, sous, icone, onClick, fort }) => (
  <Appuyable onClick={onClick} sx={{ ...ligne, ...(fort ? { bgcolor: 'bg' } : {}) }}>
    {icone}
    <Boite component="span" sx={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nom}</Boite>
    {sous && <Texte component="span" variant="legende" sx={{ color: 'muted', flexShrink: 0 }}>{sous}</Texte>}
  </Appuyable>
)

/**
 * Choisir quoi manger à un repas : Au congélateur, puis Tous les plats
 * (du moins récemment fait au plus récent), avec une recherche. En tête, « Repas pris
 * dehors » (ou l'inverse pour un repas déjà dehors) ; rien de tout ça pour un changement.
 * onChoisir({ type: 'freezer' | 'direct', ... }).
 */
const FeuilleChoix = ({
  ouverte, titre, sousTitre, plats, stock, lots, dernieres, ilYa, aujourdhui,
  dehors, remplacement, onDehors, onFinDehors, onChoisir, onFermer,
}) => {
  const [recherche, setRecherche] = useState('')
  const q = normaliser(recherche)
  const garde = (nom) => !q || normaliser(nom).includes(q)
  const auCongelo = plats.filter((p) => (stock[p.id] ?? 0) > 0 && garde(p.name))
  const tous = platsVisibles(plats, { recherche, dernieres })
  const rien = !auCongelo.length && !tous.length

  // « depuis 3 sem. » : ancienneté du plus vieux lot du plat.
  const ancienDe = (dishId) => anciennete(lots.filter((l) => l.dish_id === dishId), aujourdhui)

  return (
    <FeuilleFlottante ouverte={ouverte} onFermer={onFermer} libelleAria={titre} fermerLibelle="Annuler">
      <Boite sx={titreFeuille}>
        <Texte variant="titre-barre" component="h2">{titre}</Texte>
        {sousTitre && <Texte variant="secondaire" sx={{ color: 'muted' }}>{sousTitre}</Texte>}
      </Boite>
      <Boite sx={blocFeuille}>
        <Boite component="label" sx={{ ...champ, cursor: 'text', display: 'flex', alignItems: 'center', gap: space[8], color: 'muted' }}>
          <Loupe taille={20} />
          <Champ
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Rechercher un plat"
            inputProps={{ 'aria-label': 'Rechercher un plat', enterKeyHint: 'search' }}
            sx={{ ...textStyles.corps, fontSize: '16px', flex: 1, color: 'ink' }}
          />
        </Boite>
        <Boite sx={{ height: '46dvh', overflowY: 'auto', overscrollBehavior: 'contain', display: 'flex', flexDirection: 'column', mx: `-${space[4]}` }}>
          {!remplacement && !q && (dehors
            ? <Ligne fort nom="Ce repas n’est plus dehors" onClick={onFinDehors} />
            : <Ligne fort nom="Repas pris dehors" onClick={onDehors} />)}
          {auCongelo.length > 0 && (
            <Section titre="Au congélateur">
              {auCongelo.map((p) => {
                const age = ancienDe(p.id)
                return (
                  <Ligne
                    key={p.id}
                    nom={p.name}
                    icone={<Boite component="span" sx={{ display: 'flex', color: 'muted' }}><Flocon taille={16} /></Boite>}
                    sous={`x${stock[p.id]}${age ? `, ${age.texte.replace('Congelé ', '')}` : ''}`}
                    onClick={() => onChoisir({ type: 'freezer', plat: p, disponibles: stock[p.id] })}
                  />
                )
              })}
            </Section>
          )}
          {tous.length > 0 && (
            <Section titre="Tous les plats">
              {tous.map((p) => (
                <Ligne
                  key={p.id}
                  nom={p.name}
                  sous={ilYa(dernieres[p.id], aujourdhui)}
                  onClick={() => onChoisir({ type: 'direct', plat: p })}
                />
              ))}
            </Section>
          )}
          {rien && (
            <Texte variant="secondaire" sx={{ color: 'muted', px: space[12], py: space[16] }}>
              {plats.length ? 'Aucun plat trouvé' : 'Aucun plat pour l’instant. Crée-les dans l’onglet Plats.'}
            </Texte>
          )}
        </Boite>
      </Boite>
    </FeuilleFlottante>
  )
}

export default FeuilleChoix
