import { useState } from 'react'
import { Box, ButtonBase, InputBase, Typography } from '@mui/material'
import Compteur from '../ui/Compteur'
import FeuilleFlottante from '../ui/FeuilleFlottante'
import { Loupe } from '../ui/Icones'
import { focusContourInterieur } from '../ui/appui'
import { radius, space, textStyles } from '../styles/tokens'
import { normaliser } from './plats'
import { blocFeuille, champ, titreFeuille } from './styles'

/**
 * « Ajouter au congélateur » : choisir un plat (recherche, un plat par ligne), puis le
 * nombre de parts, réglé sur les parts habituelles du plat choisi.
 */
const FeuilleCongelateur = ({ ouverte, plats, onFermer, onAjouter }) => {
  const [recherche, setRecherche] = useState('')
  const [choisi, setChoisi] = useState(null)
  const [portions, setPortions] = useState(2)
  const q = normaliser(recherche)
  const options = plats
    .filter((p) => !p.archived && (!q || normaliser(p.name).includes(q)))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'))

  return (
    <FeuilleFlottante
      ouverte={ouverte}
      onFermer={onFermer}
      libelleAria="Ajouter au congélateur"
      lignes={[{ libelle: 'Ajouter', disabled: !choisi, onClick: () => onAjouter(choisi.id, portions) }]}
      fermerLibelle="Annuler"
    >
      <Typography variant="titre-barre" component="h2" sx={titreFeuille}>Ajouter au congélateur</Typography>
      <Box sx={blocFeuille}>
        <Box sx={{ ...champ, display: 'flex', alignItems: 'center', gap: space[8], color: 'muted' }}>
          <Loupe taille={20} />
          <InputBase
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Rechercher un plat"
            inputProps={{ 'aria-label': 'Rechercher un plat' }}
            sx={{ ...textStyles.corps, fontSize: '16px', flex: 1, color: 'text.primary' }}
          />
        </Box>
        <Box role="listbox" aria-label="Plats" sx={{ height: 208, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '2px' }}>
          {options.map((p) => {
            const actif = choisi?.id === p.id
            return (
              <ButtonBase
                key={p.id}
                role="option"
                aria-selected={actif}
                onClick={() => { setChoisi(p); setPortions(p.usual_portions) }}
                sx={{
                  ...textStyles['corps-fort'], flexShrink: 0, minHeight: 52, px: space[12], justifyContent: 'flex-start',
                  textAlign: 'left', borderRadius: radius.inner,
                  bgcolor: actif ? 'ink' : 'transparent', color: actif ? 'on-ink' : 'ink',
                  ...focusContourInterieur,
                }}
              >
                {p.name}
              </ButtonBase>
            )
          })}
        </Box>
      </Box>
      <Box sx={{ ...blocFeuille, py: 0 }}>
        <Compteur
          libelle="Parts"
          valeur={portions}
          min={1}
          max={40}
          onChange={setPortions}
          labelMoins="Une part de moins"
          labelPlus="Une part de plus"
        />
      </Box>
    </FeuilleFlottante>
  )
}

export default FeuilleCongelateur
