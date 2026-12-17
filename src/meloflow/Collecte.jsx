import { space } from '../styles/tokens'
import BandeauChiffres from '../ui/BandeauChiffres'
import Boite from '../ui/Boite'
import Texte from '../ui/Texte'
import { resumeCollecte } from './collecte'

const nombre = new Intl.NumberFormat('fr-FR')
const formater = (n) => nombre.format(Math.round(n))

/**
 * Collecte sur l'accueil (lot M1) : écoutes enregistrées et titres likés, depuis
 * quand, la dernière mise à jour et son éventuel échec. Les actions (mettre à jour,
 * importer) sont dans les trois points de la barre du haut.
 * `collecte` à null : les chiffres n'ont pas pu être lus.
 */
const Collecte = ({ collecte }) => {
  const resume = collecte ? resumeCollecte(collecte, collecte.luLe) : null
  return (
    <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[8] }}>
      {resume ? (
        <>
          <BandeauChiffres
            cellules={[
              { etiquette: 'Écoutes', nombre: resume.ecoutes, formater },
              { etiquette: 'Titres likés', nombre: resume.likes, formater },
            ]}
            sx={{ gridTemplateColumns: '1fr 1fr' }}
          />
          <Texte variant="secondaire" sx={{ color: 'muted', px: space[4] }}>{resume.phrase}</Texte>
          {resume.erreur && (
            <Texte variant="secondaire" sx={{ fontWeight: 600, px: space[4] }}>
              Dernière collecte en échec : {resume.erreur}
            </Texte>
          )}
        </>
      ) : (
        <Texte variant="secondaire" sx={{ color: 'muted', px: space[4] }}>
          Tes chiffres n'ont pas pu être lus. Mets à jour depuis le menu pour réessayer.
        </Texte>
      )}
    </Boite>
  )
}

export default Collecte
