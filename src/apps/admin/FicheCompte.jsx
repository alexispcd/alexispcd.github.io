import { Box, Typography } from '@mui/material'
import { border, space, textStyles } from '../../styles/tokens'
import FeuilleFlottante from '../../ui/FeuilleFlottante'
import LigneSaisie from '../../ui/LigneSaisie'
import Pastille from '../../ui/Pastille'
import Bouton from '../../ui/Bouton'
import Apparition from '../../ui/Apparition'
import { assignableModules } from '../registry'
import {
  nombreChangements, pastillesFiche, phraseChangements, phraseDates, phraseDesactivation,
} from './comptes'

const filetHaut = { borderTop: `${border.filet} solid`, borderColor: 'line' }

/**
 * Fiche d'un compte, en FeuilleFlottante (usage fiche) : e-mail, dates, pastilles,
 * modules à cocher, barre « Enregistrer » après un changement, puis les actions.
 * - compte : le compte affiché (gardé par le parent pendant que la feuille descend).
 * - modules, onModules : modules cochés dans la fiche, tenus par le parent pour qu'un
 *   changement qui n'a pas abouti reste en attente à la réouverture.
 * - onEnregistrer, onDesactiver, onReactiver, onRenvoyer, onSupprimer ; onFermer.
 */
const FicheCompte = ({
  ouverte, compte, moi, modules, onModules, onFermer,
  onEnregistrer, onDesactiver, onReactiver, onRenvoyer, onSupprimer,
}) => {
  if (!compte) return <FeuilleFlottante ouverte={false} />
  const changements = nombreChangements(compte.modules, modules)
  const estAdmin = compte.role === 'admin'
  const desactivation = phraseDesactivation(compte)

  const basculer = (id) => onModules(modules.includes(id) ? modules.filter((m) => m !== id) : [...modules, id])

  const lignes = estAdmin ? [] : [
    compte.disabled
      ? { libelle: 'Réactiver le compte', sansFermer: true, onClick: onReactiver }
      : { libelle: 'Désactiver le compte', sansFermer: true, onClick: onDesactiver },
    !compte.last_sign_in_at && !compte.disabled && { libelle: 'Renvoyer l\'invitation', sansFermer: true, onClick: onRenvoyer },
    { libelle: 'Supprimer le compte', sansFermer: true, onClick: onSupprimer },
  ].filter(Boolean)

  return (
    <FeuilleFlottante ouverte={ouverte} onFermer={onFermer} libelleAria={compte.email} lignes={lignes}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: space[8], p: space[16], textAlign: 'left' }}>
        <Typography component="h2" noWrap sx={{ ...textStyles['titre-barre'], fontWeight: 700, minWidth: 0 }}>
          {compte.email}
        </Typography>
        <Box sx={{ display: 'flex', flexDirection: 'column' }}>
          <Typography variant="secondaire" sx={{ color: 'muted' }}>{phraseDates(compte)}</Typography>
          {desactivation && <Typography variant="secondaire" sx={{ color: 'muted' }}>{desactivation}</Typography>}
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: space[8] }}>
          {pastillesFiche(compte, moi).map((p) => (
            <Pastille key={p.texte} variante={p.pleine ? 'pleine' : 'contour'}>{p.texte}</Pastille>
          ))}
        </Box>
      </Box>

      <Box sx={{ ...filetHaut, flexShrink: 0 }}>
        <Typography variant="etiquette" component="h3" sx={{ display: 'block', color: 'muted', px: space[16], pt: space[12], pb: space[4] }}>
          Modules
        </Typography>
        {assignableModules().map((m) => (
          <LigneSaisie
            key={m.id}
            type="cocher"
            libelle={m.name}
            coche={modules.includes(m.id)}
            onClick={() => basculer(m.id)}
          />
        ))}
        <Apparition ouvert={changements > 0}>
          {changements > 0 && (
            <Box sx={{ ...filetHaut, display: 'flex', alignItems: 'center', gap: space[12], px: space[16], py: space[8] }}>
              <Typography variant="secondaire" sx={{ flex: '1 1 0', color: 'muted' }}>{phraseChangements(changements)}</Typography>
              <Bouton petit onClick={onEnregistrer}>Enregistrer</Bouton>
            </Box>
          )}
        </Apparition>
      </Box>

      {estAdmin && (
        <Typography variant="secondaire" sx={{ ...filetHaut, color: 'muted', textAlign: 'center', py: space[14], px: space[16] }}>
          Compte administrateur : ni désactivation ni suppression.
        </Typography>
      )}
    </FeuilleFlottante>
  )
}

export default FicheCompte
