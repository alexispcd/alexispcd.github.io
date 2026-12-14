import { size, space, textStyles } from '../../../styles/tokens'
import Bouton from '../../../ui/Bouton'
import Carte from '../../../ui/Carte'
import Boite from '../../../ui/Boite'
import Texte from '../../../ui/Texte'

const valeurSx = { ...textStyles.chiffre, fontVariantNumeric: 'tabular-nums' }

// Une case du récapitulatif : étiquette, puis la valeur (et son unité en muted).
const tuile = (etiquette, valeur, unite) => (
  <Boite key={etiquette} sx={{ display: 'flex', flexDirection: 'column', gap: space[4], minWidth: 0 }}>
    <Texte variant="etiquette" sx={{ color: 'muted' }}>{etiquette}</Texte>
    <Texte component="span" sx={valeurSx}>
      {valeur}
      {unite && <Boite component="span" sx={{ ...textStyles.secondaire, fontWeight: 600, color: 'muted' }}>{` ${unite}`}</Boite>}
    </Texte>
  </Boite>
)

/**
 * Fin de séance dans le player : « Séance terminée », la phrase, le récapitulatif
 * (Temps réel, Estimé, Exercices), puis « Valider la séance » (`ink`) et « Fermer »
 * en bouton texte. Pas de coche.
 */
const EcranFin = ({ tempsReel, minutes, exercices, onValider, onFermer }) => (
  <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[24], flex: '1 0 auto' }}>
    <Boite sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: space[24], flex: '1 0 auto' }}>
      <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[8] }}>
        <Texte component="h2" sx={textStyles['titre-player']}>Séance terminée</Texte>
        <Texte variant="secondaire" sx={{ color: 'muted' }}>Beau travail. Enregistre ton ressenti pour suivre ta progression.</Texte>
      </Boite>
      <Carte sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: space[8] }}>
        {tuile('Temps réel', tempsReel)}
        {tuile('Estimé', `≈ ${minutes}`, 'min')}
        {tuile('Exercices', String(exercices))}
      </Carte>
    </Boite>
    <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[8], flexShrink: 0 }}>
      <Bouton
        variante="ink"
        niveau="page"
        pleineLargeur
        onClick={onValider}
        sx={{ ...textStyles['titre-barre'], fontWeight: 700, height: size.player }}
      >
        Valider la séance
      </Bouton>
      <Bouton variante="texte" petit pleineLargeur onClick={onFermer} sx={{ ...textStyles['corps-fort'] }}>Fermer</Bouton>
    </Boite>
  </Boite>
)

export default EcranFin
