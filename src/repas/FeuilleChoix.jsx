import { useState } from 'react'
import { Box, ButtonBase, InputBase, Typography } from '@mui/material'
import FeuilleFlottante from '../ui/FeuilleFlottante'
import { Flocon, Loupe } from '../ui/Icones'
import { appuiLigne, focusContourInterieur } from '../ui/appui'
import { radius, space, textStyles } from '../styles/tokens'
import { anciennete, normaliser, platsVisibles } from './plats'
import { blocFeuille, champ, titreFeuille } from './styles'

const ligne = {
  ...textStyles['corps-fort'], flexShrink: 0, minHeight: 48, px: space[12], gap: space[8],
  justifyContent: 'flex-start', textAlign: 'left', borderRadius: radius.inner, ...appuiLigne, ...focusContourInterieur,
}

const Section = ({ titre, children }) => (
  <>
    <Typography variant="etiquette" sx={{ color: 'muted', px: space[12], pt: space[8], pb: '2px' }}>{titre}</Typography>
    {children}
  </>
)

const Ligne = ({ nom, sous, icone, onClick, fort }) => (
  <ButtonBase onClick={onClick} sx={{ ...ligne, ...(fort ? { bgcolor: 'background.default' } : {}) }}>
    {icone}
    <Box component="span" sx={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nom}</Box>
    {sous && <Typography component="span" variant="legende" sx={{ color: 'muted', flexShrink: 0 }}>{sous}</Typography>}
  </ButtonBase>
)

/**
 * Choisir quoi manger à un repas : À cuisiner, Au congélateur, puis Tous les plats
 * (du moins récemment fait au plus récent), avec une recherche. En tête, « Repas pris
 * dehors » (ou l'inverse pour un repas déjà dehors) ; rien de tout ça pour un changement.
 * onChoisir({ type: 'to_cook' | 'freezer' | 'direct', ... }).
 */
const FeuilleChoix = ({
  ouverte, titre, sousTitre, aCuisiner, plats, stock, lots, dernieres, ilYa, aujourdhui,
  dehors, remplacement, onDehors, onFinDehors, onChoisir, onFermer,
}) => {
  const [recherche, setRecherche] = useState('')
  const q = normaliser(recherche)
  const garde = (nom) => !q || normaliser(nom).includes(q)
  const parId = Object.fromEntries(plats.map((p) => [p.id, p]))

  const enListe = aCuisiner.filter((l) => parId[l.dish_id] && garde(parId[l.dish_id].name))
  const auCongelo = plats.filter((p) => (stock[p.id] ?? 0) > 0 && garde(p.name))
  const tous = platsVisibles(plats, { recherche, dernieres })
  const rien = !enListe.length && !auCongelo.length && !tous.length

  // « depuis 3 sem. » : ancienneté du plus vieux lot du plat.
  const ancienDe = (dishId) => anciennete(lots.filter((l) => l.dish_id === dishId), aujourdhui)

  return (
    <FeuilleFlottante ouverte={ouverte} onFermer={onFermer} libelleAria={titre} fermerLibelle="Annuler">
      <Box sx={titreFeuille}>
        <Typography variant="titre-barre" component="h2">{titre}</Typography>
        {sousTitre && <Typography variant="secondaire" sx={{ color: 'muted' }}>{sousTitre}</Typography>}
      </Box>
      <Box sx={blocFeuille}>
        <Box sx={{ ...champ, display: 'flex', alignItems: 'center', gap: space[8], color: 'muted' }}>
          <Loupe taille={20} />
          <InputBase
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Rechercher un plat"
            inputProps={{ 'aria-label': 'Rechercher un plat', enterKeyHint: 'search' }}
            sx={{ ...textStyles.corps, fontSize: '16px', flex: 1, color: 'text.primary' }}
          />
        </Box>
        <Box sx={{ height: '46dvh', overflowY: 'auto', overscrollBehavior: 'contain', display: 'flex', flexDirection: 'column', mx: `-${space[4]}` }}>
          {!remplacement && !q && (dehors
            ? <Ligne fort nom="Ce repas n’est plus dehors" onClick={onFinDehors} />
            : <Ligne fort nom="Repas pris dehors" onClick={onDehors} />)}
          {enListe.length > 0 && (
            <Section titre="À cuisiner">
              {enListe.map((l) => (
                <Ligne
                  key={l.id}
                  nom={parId[l.dish_id].name}
                  sous={`x${l.portions}`}
                  onClick={() => onChoisir({ type: 'to_cook', plat: parId[l.dish_id], ligne: l, disponibles: l.portions })}
                />
              ))}
            </Section>
          )}
          {auCongelo.length > 0 && (
            <Section titre="Au congélateur">
              {auCongelo.map((p) => {
                const age = ancienDe(p.id)
                return (
                  <Ligne
                    key={p.id}
                    nom={p.name}
                    icone={<Box component="span" sx={{ display: 'flex', color: 'muted' }}><Flocon taille={16} /></Box>}
                    sous={`x${stock[p.id]}${age ? ` · ${age.texte.replace('Congelé ', '')}` : ''}`}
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
            <Typography variant="secondaire" sx={{ color: 'muted', px: space[12], py: space[16] }}>
              {plats.length ? 'Aucun plat trouvé' : 'Aucun plat pour l’instant. Crée-les dans l’onglet Plats.'}
            </Typography>
          )}
        </Box>
      </Box>
    </FeuilleFlottante>
  )
}

export default FeuilleChoix
