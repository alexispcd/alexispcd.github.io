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
import Boite from '../../ui/Boite'
import Texte from '../../ui/Texte'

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
      <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[8], p: space[16], textAlign: 'left' }}>
        <Texte component="h2" noWrap sx={{ ...textStyles['titre-barre'], fontWeight: 700, minWidth: 0 }}>
          {compte.email}
        </Texte>
        <Boite sx={{ display: 'flex', flexDirection: 'column' }}>
          <Texte variant="secondaire" sx={{ color: 'muted' }}>{phraseDates(compte)}</Texte>
          {desactivation && <Texte variant="secondaire" sx={{ color: 'muted' }}>{desactivation}</Texte>}
        </Boite>
        <Boite sx={{ display: 'flex', flexWrap: 'wrap', gap: space[8] }}>
          {pastillesFiche(compte, moi).map((p) => (
            <Pastille key={p.texte} variante={p.pleine ? 'pleine' : 'contour'}>{p.texte}</Pastille>
          ))}
        </Boite>
      </Boite>

      <Boite sx={{ ...filetHaut, flexShrink: 0 }}>
        <Texte variant="etiquette" component="h3" sx={{ display: 'block', color: 'muted', px: space[16], pt: space[12], pb: space[4] }}>
          Modules
        </Texte>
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
            <Boite sx={{ ...filetHaut, display: 'flex', alignItems: 'center', gap: space[12], px: space[16], py: space[8] }}>
              <Texte variant="secondaire" sx={{ flex: '1 1 0', color: 'muted' }}>{phraseChangements(changements)}</Texte>
              <Bouton petit onClick={onEnregistrer}>Enregistrer</Bouton>
            </Boite>
          )}
        </Apparition>
      </Boite>

      {estAdmin && (
        <Texte variant="secondaire" sx={{ ...filetHaut, color: 'muted', textAlign: 'center', py: space[14], px: space[16] }}>
          Compte administrateur : ni désactivation ni suppression.
        </Texte>
      )}
    </FeuilleFlottante>
  )
}

export default FicheCompte
