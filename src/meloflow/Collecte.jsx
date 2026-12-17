import { space } from '../styles/tokens'
import Boite from '../ui/Boite'
import Texte from '../ui/Texte'
import { compter, resumeCollecte } from './collecte'

/**
 * État de la collecte, en bas de l'accueil : écoutes enregistrées et titres likés,
 * depuis quand, la dernière mise à jour et son éventuel échec. Les actions (mettre à
 * jour, importer) sont dans les trois points de la barre du haut. `collecte` à null :
 * rien n'est affiché.
 */
const Collecte = ({ collecte }) => {
  if (!collecte) return null
  const resume = resumeCollecte(collecte, collecte.luLe)
  return (
    <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[4], px: space[4], pt: space[8] }}>
      <Texte variant="secondaire" sx={{ color: 'muted' }}>
        {`Collecte : ${compter(resume.ecoutes, 'écoute')} et ${compter(resume.likes, 'titre liké', 'titres likés')}. ${resume.phrase}`}
      </Texte>
      {resume.erreur && (
        <Texte variant="secondaire" sx={{ fontWeight: 600 }}>
          Dernière collecte en échec : {resume.erreur}
        </Texte>
      )}
    </Boite>
  )
}

export default Collecte
