import { useState } from 'react'
import { Box, Typography } from '@mui/material'
import Compteur from '../ui/Compteur'
import FeuilleFlottante from '../ui/FeuilleFlottante'
import { blocFeuille, titreFeuille } from './styles'

/**
 * « Ajouter à cuisiner » depuis la liste des plats : le nombre de parts, réglé par
 * défaut sur les parts habituelles du plat. Remontée à chaque ouverture (clé du parent).
 */
const FeuilleCuisiner = ({ ouverte, plat, onFermer, onAjouter }) => {
  const [portions, setPortions] = useState(plat?.usual_portions ?? 4)
  if (!plat) return null
  return (
    <FeuilleFlottante
      ouverte={ouverte}
      onFermer={onFermer}
      libelleAria={`Cuisiner ${plat.name}`}
      lignes={[{ libelle: 'Ajouter à cuisiner', onClick: () => onAjouter(portions) }]}
      fermerLibelle="Annuler"
    >
      <Typography variant="titre-barre" component="h2" sx={titreFeuille}>{plat.name}</Typography>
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

export default FeuilleCuisiner
