import { Box, ButtonBase, Typography } from '@mui/material'
import Compteur from '../ui/Compteur'
import FeuilleFlottante from '../ui/FeuilleFlottante'
import { ChevronDroit, Flocon } from '../ui/Icones'
import { appuiLigne, focusContourInterieur } from '../ui/appui'
import { space } from '../styles/tokens'
import { blocFeuille, titreFeuille } from './styles'
import { ligneDePart } from './menus'

const lignePlat = {
  ...blocFeuille, flexDirection: 'row', alignItems: 'center', gap: space[12], width: '100%',
  minHeight: 60, py: space[8], textAlign: 'left', justifyContent: 'flex-start',
  ...appuiLigne, ...focusContourInterieur,
}

/**
 * Actions d'un repas rempli : titre et « 3 parts pour 2 personnes », un plat par ligne
 * (toucher ouvre ses actions : Modifier, Voir la recette, Supprimer), le nombre de
 * personnes, puis Déplacer et Dehors.
 */
const FeuilleRepas = ({
  ouverte, titre, sousTitre, parts, places, onPlaces, onPlat, onDeplacer, onDehors, onFermer,
}) => (
  <FeuilleFlottante
    ouverte={ouverte}
    onFermer={onFermer}
    libelleAria={titre}
    lignes={[
      { libelle: 'Déplacer', onClick: onDeplacer },
      { libelle: 'Dehors', onClick: onDehors },
    ]}
  >
    <Box sx={titreFeuille}>
      <Typography variant="titre-barre" component="h2">{titre}</Typography>
      <Typography variant="secondaire" sx={{ color: 'muted' }}>{sousTitre}</Typography>
    </Box>
    {parts.map((p) => (
      <ButtonBase key={p.id} onClick={() => onPlat(p)} aria-label={`${p.nom}, ${ligneDePart(p)}`} sx={lignePlat}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="corps-fort" component="span" sx={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {p.nom}
          </Typography>
          <Typography variant="legende" component="span" sx={{ color: 'muted', display: 'flex', alignItems: 'center', gap: space[4] }}>
            {p.source === 'freezer' && <Flocon taille={12} />}
            {ligneDePart(p)}
          </Typography>
        </Box>
        <Box component="span" sx={{ display: 'flex', color: 'muted', flexShrink: 0 }}><ChevronDroit taille={20} /></Box>
      </ButtonBase>
    ))}
    <Box sx={{ ...blocFeuille, py: 0 }}>
      <Compteur
        libelle={(
          <>
            <Box component="span" sx={{ display: 'block' }}>Personnes</Box>
            <Typography variant="legende" component="span" sx={{ display: 'block', color: 'muted' }}>
              Parts mangées à ce repas
            </Typography>
          </>
        )}
        valeur={places}
        min={1}
        max={12}
        onChange={onPlaces}
        labelMoins="Une personne de moins"
        labelPlus="Une personne de plus"
        sx={{ py: space[8] }}
      />
    </Box>
  </FeuilleFlottante>
)

export default FeuilleRepas
