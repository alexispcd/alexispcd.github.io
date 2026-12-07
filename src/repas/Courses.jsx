import { useState } from 'react'
import { Box, Typography } from '@mui/material'
import Bouton from '../ui/Bouton'
import Carte from '../ui/Carte'
import { Plus } from '../ui/Icones'
import { useMessage } from '../ui/useMessage'
import { texteErreur } from '../lib/reseau'
import { SPACE_BAS, space } from '../styles/tokens'
import Onglet from './Onglet'
import LigneArticle from './LigneArticle'
import FeuilleArticle from './FeuilleArticle'
import { HAUTEUR_BARRE } from './ecran'
import { useBarre } from './useBarre'
import { parRayon } from './courses'
import { ajouterArticle, cocherArticle, useMagasin, viderCoches } from './magasin'

/**
 * Onglet Courses : une carte par rayon qui a des articles, dans l'ordre des rayons.
 * Toucher un article le coche, barré sur place. « Vider les cochés » dans les trois
 * points. Bouton flottant « Ajouter un article » au-dessus de la barre d'onglets.
 */
const Courses = () => {
  const { rayons, articles, connus, surbrillance } = useMagasin()
  const { afficher } = useMessage()
  const { cote, bas } = useBarre()
  const [feuille, setFeuille] = useState(0)
  const [ouverte, setOuverte] = useState(false)

  const groupes = parRayon(rayons, articles)
  const coches = articles.filter((a) => a.checked).length
  const essayer = (promesse, phrase) => promesse.catch((e) => afficher(texteErreur(e, phrase)))
  const basBouton = `calc(${bas == null ? SPACE_BAS : `${bas}px`} + ${HAUTEUR_BARRE + 12}px)`

  const ouvrir = () => {
    setFeuille((n) => n + 1)
    setOuverte(true)
  }

  return (
    <Onglet
      titre="Courses"
      actions={[{
        label: coches ? `Vider les cochés (${coches})` : 'Vider les cochés',
        disabled: !coches,
        onClick: () => essayer(viderCoches(), "Les articles n'ont pas pu être retirés. Réessaie."),
      }]}
      bas={64}
    >
      {groupes.map(({ rayon, articles: liste }) => (
        <Carte key={rayon.id} sansMarge sx={{ pt: space[12] }}>
          <Typography variant="etiquette" component="h2" sx={{ color: 'muted', px: space[14], pb: space[8] }}>{rayon.name}</Typography>
          {liste.map((a) => (
            <LigneArticle
              key={a.id}
              article={a}
              allume={Boolean(surbrillance[`article:${a.id}`])}
              onCocher={() => essayer(cocherArticle(a.id, !a.checked), "L'article n'a pas pu être coché. Réessaie.")}
            />
          ))}
        </Carte>
      ))}
      {!groupes.length && (
        <Carte>
          <Typography variant="secondaire" sx={{ color: 'muted' }}>La liste est vide.</Typography>
        </Carte>
      )}

      <Box sx={{ position: 'fixed', zIndex: 1100, left: cote, right: cote, bottom: basBouton }}>
        <Bouton pleineLargeur niveau="page" onClick={ouvrir} sx={{ gap: space[8] }}>
          <Plus taille={20} />
          Ajouter un article
        </Bouton>
      </Box>

      {feuille > 0 && (
        <FeuilleArticle
          key={feuille}
          ouverte={ouverte}
          rayons={[...rayons].sort((a, b) => a.position - b.position)}
          connus={connus}
          onAjouter={(article) => essayer(ajouterArticle(article), "L'article n'a pas pu être ajouté. Réessaie.")}
          onFermer={() => setOuverte(false)}
        />
      )}
    </Onglet>
  )
}

export default Courses
