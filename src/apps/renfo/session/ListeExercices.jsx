import { border, radius, size, space } from '../../../styles/tokens'
import Carte from '../../../ui/Carte'
import { ligneBouton } from '../compose/ligne'
import ExerciseThumb from './ExerciseThumb'
import PastillesExercice from './PastillesExercice'
import Boite from '../../../ui/Boite'
import Appuyable from '../../../ui/Appuyable'
import Texte from '../../../ui/Texte'

/**
 * Liste « Ajouter un exercice » et « Remplacer » (lot R7), partagée par la page
 * Remplacer de la séance et par Modifier : titre, sous-ligne, puis une carte par
 * section (étiquette facultative), une ligne de 64 px par exercice (vignette, nom,
 * pastilles de matériel). Contenu seul : la page qui l'affiche pose le conteneur.
 * - sections : [{ cle, titre (ou null), exercices: [Exercise] }].
 * - onChoisir(slug) ; desactive : lignes ignorées (remplacement en cours).
 */
const ListeExercices = ({ titre, sousLigne, sections, onChoisir, desactive = false }) => (
  <>
    <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[4], px: space[4] }}>
      <Texte variant="titre-section" component="h2" sx={{ textWrap: 'balance' }}>{titre}</Texte>
      <Texte variant="secondaire" sx={{ color: 'muted' }}>{sousLigne}</Texte>
    </Boite>
    {sections.length ? sections.map((section) => (
      <Boite key={section.cle} component="section" sx={{ display: 'flex', flexDirection: 'column', gap: space[8] }}>
        {section.titre && (
          <Texte variant="etiquette" component="h2" sx={{ color: 'muted', px: space[4] }}>{section.titre}</Texte>
        )}
        <Carte sx={{ py: space[4], px: space[16], gap: 0 }}>
          {section.exercices.map((ex, i) => (
            <Appuyable
              key={ex.slug}
              disabled={desactive}
              onClick={() => onChoisir(ex.slug)}
              sx={{
                ...ligneBouton,
                minHeight: size.ligneDouble,
                py: space[8],
                borderTop: i > 0 ? `${border.filet} solid` : 'none',
                borderColor: 'line',
                '&.est-desactive': { color: 'ink' },
              }}
            >
              <ExerciseThumb slug={ex.slug} size={40} radius={radius.inner} sansContour />
              <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[4], flex: '1 1 0', minWidth: 0 }}>
                <Texte variant="corps-fort" component="span">{ex.name}</Texte>
                <PastillesExercice slug={ex.slug} bandeGenerique />
              </Boite>
            </Appuyable>
          ))}
        </Carte>
      </Boite>
    )) : (
      <Texte variant="secondaire" sx={{ color: 'muted', px: space[4] }}>
        Aucun autre exercice possible avec ton matériel.
      </Texte>
    )}
  </>
)

export default ListeExercices
