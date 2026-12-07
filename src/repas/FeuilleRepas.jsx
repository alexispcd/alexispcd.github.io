import { Box, Typography } from '@mui/material'
import Bouton from '../ui/Bouton'
import Compteur from '../ui/Compteur'
import FeuilleFlottante from '../ui/FeuilleFlottante'
import { Flocon } from '../ui/Icones'
import { space } from '../styles/tokens'
import { blocFeuille, titreFeuille } from './styles'

/**
 * Actions d'un repas : pour chaque plat, Changer et Pas mangé ; le nombre de places ;
 * puis Déplacer le repas et Repas pris dehors.
 */
const FeuilleRepas = ({
  ouverte, titre, parts, places, onPlaces, onChanger, onPasMange, onDeplacer, onDehors, onFermer,
}) => (
  <FeuilleFlottante
    ouverte={ouverte}
    onFermer={onFermer}
    libelleAria={titre}
    lignes={[
      { libelle: 'Déplacer le repas', onClick: onDeplacer },
      { libelle: 'Repas pris dehors', onClick: onDehors },
    ]}
  >
    <Typography variant="titre-barre" component="h2" sx={titreFeuille}>{titre}</Typography>
    {parts.map((p) => (
      <Box key={p.id} sx={{ ...blocFeuille, flexDirection: 'row', alignItems: 'center', minHeight: 56, py: space[8], pr: space[12] }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="corps-fort" noWrap>{p.nom}</Typography>
          <Typography variant="legende" sx={{ color: 'muted', display: 'flex', alignItems: 'center', gap: space[4] }}>
            {p.source === 'freezer' && <Flocon taille={12} />}
            {`${p.portions} part${p.portions > 1 ? 's' : ''}${p.source === 'freezer' ? ' du congélateur' : ''}`}
          </Typography>
        </Box>
        <Bouton variante="chip" petit onClick={() => onChanger(p)} sx={{ px: space[12], flexShrink: 0 }}>Changer</Bouton>
        <Bouton variante="chip" petit onClick={() => onPasMange(p)} sx={{ px: space[12], flexShrink: 0 }}>Pas mangé</Bouton>
      </Box>
    ))}
    <Box sx={{ ...blocFeuille, py: 0 }}>
      <Compteur
        libelle="Places"
        valeur={places}
        min={1}
        max={12}
        onChange={onPlaces}
        labelMoins="Une place de moins"
        labelPlus="Une place de plus"
      />
    </Box>
  </FeuilleFlottante>
)

export default FeuilleRepas
