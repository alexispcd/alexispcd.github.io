import Compteur from '../ui/Compteur'
import FeuilleFlottante from '../ui/FeuilleFlottante'
import { ChevronDroit, Flocon } from '../ui/Icones'
import { appuiLigne, focusContourInterieur } from '../ui/appui'
import { space } from '../styles/tokens'
import { blocFeuille, titreFeuille } from './styles'
import { ligneDePart } from './menus'
import Boite from '../ui/Boite'
import Appuyable from '../ui/Appuyable'
import Texte from '../ui/Texte'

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
    <Boite sx={titreFeuille}>
      <Texte variant="titre-barre" component="h2">{titre}</Texte>
      <Texte variant="secondaire" sx={{ color: 'muted' }}>{sousTitre}</Texte>
    </Boite>
    {parts.map((p) => (
      <Appuyable key={p.id} onClick={() => onPlat(p)} aria-label={`${p.nom}, ${ligneDePart(p)}`} sx={lignePlat}>
        <Boite sx={{ flex: 1, minWidth: 0 }}>
          <Texte variant="corps-fort" component="span" sx={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {p.nom}
          </Texte>
          <Texte variant="legende" component="span" sx={{ color: 'muted', display: 'flex', alignItems: 'center', gap: space[4] }}>
            {p.source === 'freezer' && <Flocon taille={12} />}
            {ligneDePart(p)}
          </Texte>
        </Boite>
        <Boite component="span" sx={{ display: 'flex', color: 'muted', flexShrink: 0 }}><ChevronDroit taille={20} /></Boite>
      </Appuyable>
    ))}
    <Boite sx={{ ...blocFeuille, py: 0 }}>
      <Compteur
        libelle={(
          <>
            <Boite component="span" sx={{ display: 'block' }}>Personnes</Boite>
            <Texte variant="legende" component="span" sx={{ display: 'block', color: 'muted' }}>
              Parts mangées à ce repas
            </Texte>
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
    </Boite>
  </FeuilleFlottante>
)

export default FeuilleRepas
