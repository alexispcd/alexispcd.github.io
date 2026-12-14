import { EXERCISE_INDEX } from '../../../../supabase/functions/_shared/strength/catalog.ts'
import { border, radius, size, space, textStyles } from '../../../styles/tokens'
import FeuilleFlottante from '../../../ui/FeuilleFlottante'
import { ChevronDroit } from '../../../ui/Icones'
import { appuiLigne, focusContourInterieur } from '../../../ui/appui'
import { bandOf, photoUrl } from '../content'
import { ligneDose } from './seance'
import PastillesExercice from './PastillesExercice'
import Boite from '../../../ui/Boite'
import Appuyable from '../../../ui/Appuyable'
import Texte from '../../../ui/Texte'

const filet = `${border.filet} solid`

const ligneDoseSx = {
  display: 'flex',
  alignItems: 'center',
  gap: space[8],
  width: '100%',
  minHeight: size.ligne,
  py: space[4],
  justifyContent: 'flex-start',
  textAlign: 'left',
  color: 'ink',
  borderTop: filet,
  borderBottom: filet,
  borderColor: 'line',
  ...appuiLigne,
  ...focusContourInterieur,
}

// Même place que la ligne de dose, en texte : rien à ajuster (page séance).
const doseTexteSx = {
  display: 'flex',
  alignItems: 'center',
  minHeight: size.ligne,
  py: space[4],
  borderTop: filet,
  borderBottom: filet,
  borderColor: 'line',
}

// Rendus internes (fonctions, pas des composants : un composant par fichier).
const photo = (src, legende) => (
  <Boite key={legende} sx={{ flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column', gap: space[4], alignItems: 'center' }}>
    <Boite sx={{ width: '100%', aspectRatio: '4 / 3', borderRadius: radius.inner, overflow: 'hidden', bgcolor: '#ffffff' }}>
      <Boite component="img" src={src} alt={legende} sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
    </Boite>
    <Texte variant="legende" sx={{ color: 'muted' }}>{legende}</Texte>
  </Boite>
)

const section = (etiquette, texte) => (
  <Boite key={etiquette} sx={{ display: 'flex', flexDirection: 'column', gap: space[2] }}>
    <Texte variant="etiquette" component="h3" sx={{ color: 'muted' }}>{etiquette}</Texte>
    <Texte variant="corps">{texte}</Texte>
  </Boite>
)

/**
 * Fiche d'un exercice, en FeuilleFlottante (usage fiche) : nom, pastilles, ligne de
 * dose (avec « Ajuster » si elle se règle, sinon en texte), photos, Installation,
 * Mouvement, Conseil, puis les lignes d'action et « Fermer ».
 * - cible : { dose, block } de l'exercice, gardée par le parent pendant la fermeture.
 * - modifiable : la dose se règle tout de suite (player, séance à faire au nouveau format).
 * - sansRemplacer : pas de « Remplacer l'exercice » (fiche ouverte dans le player).
 * - enAttente : fiche ouverte depuis Modifier : « Ajuster » (réglage en attente),
 *   « Remplacer l'exercice » et « Retirer l'exercice » (onRetirer), en attente
 *   jusqu'à « Enregistrer ».
 * - onModifierSeance : ligne « Modifier la séance » (page séance, séance modifiable).
 */
const FicheExercice = ({
  ouverte, onFermer, cible, bandsUsed, bands, modifiable, sansRemplacer = false, enAttente = false,
  onAjuster, onRemplacer, onRetirer, onModifierSeance,
}) => {
  const dose = cible?.dose
  const ex = dose ? EXERCISE_INDEX[dose.slug] : null
  const depart = dose ? photoUrl(dose.slug, 0) : null
  let lignes = []
  if (enAttente) {
    lignes = [
      { libelle: "Remplacer l'exercice", onClick: onRemplacer },
      { libelle: "Retirer l'exercice", onClick: onRetirer },
    ]
  } else if (modifiable && !sansRemplacer) {
    lignes = [{ libelle: "Remplacer l'exercice", onClick: onRemplacer }]
  } else if (onModifierSeance) {
    lignes = [{ libelle: 'Modifier la séance', onClick: onModifierSeance }]
  }
  const ajustable = modifiable || enAttente

  return (
    <FeuilleFlottante
      ouverte={ouverte && Boolean(ex)}
      onFermer={onFermer}
      libelleAria={ex ? `Fiche de l'exercice ${ex.name}` : "Fiche de l'exercice"}
      lignes={lignes}
    >
      {ex && (
        <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[12], p: space[16], textAlign: 'left' }}>
          <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[8] }}>
            <Texte component="h2" sx={{ ...textStyles['titre-barre'], fontWeight: 700 }}>{ex.name}</Texte>
            <PastillesExercice slug={dose.slug} kg={bandOf(dose, bandsUsed)} bands={bands} />
          </Boite>
          {!ajustable && (
            <Boite sx={doseTexteSx}>
              <Texte variant="secondaire" component="span" sx={{ color: 'muted', fontVariantNumeric: 'tabular-nums' }}>
                {ligneDose(dose, bandsUsed, cible.block)}
              </Texte>
            </Boite>
          )}
          {ajustable && (
            <Appuyable aria-label="Ajuster l'exercice" onClick={onAjuster} sx={ligneDoseSx}>
              <Texte variant="corps-fort" component="span" sx={{ flex: '1 1 0', minWidth: 0, fontVariantNumeric: 'tabular-nums' }}>
                {ligneDose(dose, bandsUsed, cible.block)}
              </Texte>
              <Texte variant="corps-fort" component="span">Ajuster</Texte>
              <Boite component="span" sx={{ display: 'flex', flexShrink: 0, color: 'muted' }}><ChevronDroit taille={16} /></Boite>
            </Appuyable>
          )}
          {depart && (
            <Boite sx={{ display: 'flex', gap: space[12] }}>
              {photo(depart, 'Départ')}
              {photo(photoUrl(dose.slug, 1), 'Arrivée')}
            </Boite>
          )}
          {ex.setup && section('Installation', ex.setup)}
          {section('Mouvement', ex.description)}
          {section('Conseil', ex.tip)}
        </Boite>
      )}
    </FeuilleFlottante>
  )
}

export default FicheExercice
