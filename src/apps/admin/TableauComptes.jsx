import { border, space, textStyles } from '../../styles/tokens'
import Carte from '../../ui/Carte'
import Pastille from '../../ui/Pastille'
import { appuiLigne, focusContourInterieur } from '../../ui/appui'
import { colonneConnexion, etiquetteLigne } from './comptes'
import Boite from '../../ui/Boite'
import Appuyable from '../../ui/Appuyable'
import Texte from '../../ui/Texte'

// Trois colonnes : E-mail (coupé s'il est long), État (pastille seulement s'il y a
// lieu), Connexion (« mar 8 déc »).
const COLONNES = { display: 'grid', gridTemplateColumns: '1fr auto 84px', alignItems: 'center', gap: space[8], px: space[16] }
const filet = { borderTop: `${border.filet} solid`, borderColor: 'line' }
const enTete = { ...textStyles.etiquette, color: 'muted' }

/** Tableau des comptes de l'Administration (variante A) : une ligne de 44 px par compte, qui ouvre sa fiche. */
const TableauComptes = ({ comptes, moi, disabled, onOuvrir }) => (
  <Carte sansMarge role="table" aria-label="Comptes">
    <Boite role="row" sx={{ ...COLONNES, py: space[8] }}>
      <Texte role="columnheader" component="span" sx={enTete}>E-mail</Texte>
      <Texte role="columnheader" component="span" sx={enTete}>État</Texte>
      <Texte role="columnheader" component="span" sx={{ ...enTete, textAlign: 'right' }}>Connexion</Texte>
    </Boite>
    {comptes.map((c) => {
      const etat = etiquetteLigne(c, moi)
      return (
        <Appuyable
          key={c.id}
          role="row"
          disabled={disabled}
          onClick={() => onOuvrir(c.id)}
          sx={{ ...COLONNES, width: '100%', minHeight: '44px', textAlign: 'left', ...filet, ...appuiLigne, ...focusContourInterieur }}
        >
          <Texte role="cell" variant="corps" noWrap sx={{ minWidth: 0 }}>{c.email ?? c.id}</Texte>
          <Boite role="cell" sx={{ display: 'flex' }}>
            {etat && <Pastille variante={etat === 'Toi' ? 'pleine' : 'contour'} sx={{ py: '1px' }}>{etat}</Pastille>}
          </Boite>
          <Texte role="cell" variant="secondaire" sx={{ color: 'muted', textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
            {colonneConnexion(c)}
          </Texte>
        </Appuyable>
      )
    })}
  </Carte>
)

export default TableauComptes
