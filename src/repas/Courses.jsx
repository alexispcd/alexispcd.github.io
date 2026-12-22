import { useState } from 'react'
import Bouton from '../ui/Bouton'
import Carte from '../ui/Carte'
import { Liste, Plus } from '../ui/Icones'
import { useMessage } from '../ui/useMessage'
import { useRouvrir } from '../ui/useRouvrir'
import { texteErreur } from '../lib/reseau'
import { SPACE_BAS, space } from '../styles/tokens'
import Onglet from './Onglet'
import LigneArticle from './LigneArticle'
import { DUREE_SUPPRESSION } from './LigneBalayable'
import { useReduireAnimations } from '../ui/useReduireAnimations'
import FeuilleArticle from './FeuilleArticle'
import { HAUTEUR_BARRE } from '../ui/barreFlottante'
import { useBarre } from '../ui/useBarre'
import { parRayon } from './courses'
import { ajouterArticle, cocherArticle, modifierArticle, supprimerArticle, useMagasin, viderCoches } from './magasin'
import Boite from '../ui/Boite'
import Texte from '../ui/Texte'

/**
 * Onglet Courses : une carte par rayon qui a des articles, dans l'ordre des rayons.
 * Toucher un article le coche, barré sur place ; le glisser vers la gauche révèle
 * Modifier (sa feuille) et Supprimer. Une seule ligne ouverte à la fois : toucher la
 * liste la referme. « Vider les cochés » dans les trois
 * points. Bouton flottant « Ajouter un article » au-dessus de la barre d'onglets.
 */
const Courses = () => {
  const { rayons, articles, connus, surbrillance } = useMagasin()
  const { afficher } = useMessage()
  const { cote, bas } = useBarre()
  const [feuille, setFeuille] = useState(0)
  const [ouverte, setOuverte] = useState(false)
  // Article modifié par la feuille, null pour un ajout.
  const [cible, setCible] = useState(null)
  // { valeurs, alerte } de la feuille à remettre après un envoi échoué.
  const [reprise, setReprise] = useState(null)
  // Ligne ouverte par un balayage, et lignes en train de s'effacer.
  const [balaye, setBalaye] = useState(null)
  const [sortants, setSortants] = useState([])
  const sansAnim = useReduireAnimations()

  const groupes = parRayon(rayons, articles)
  const coches = articles.filter((a) => a.checked).length
  const rouvrir = useRouvrir(ouverte)
  // auRefus(texte) : après le message, quand l'envoi a échoué.
  const essayer = (promesse, phrase, auRefus) => promesse.catch((e) => {
    const texte = texteErreur(e, phrase)
    afficher(texte)
    auRefus?.(texte)
  })
  const basBouton = `calc(${bas == null ? SPACE_BAS : `${bas}px`} + ${HAUTEUR_BARRE + 12}px)`

  const ouvrir = (article = null, aRemettre = null) => {
    setBalaye(null)
    setCible(article)
    setReprise(aRemettre)
    setFeuille((n) => n + 1)
    setOuverte(true)
  }

  const supprimer = (id) => {
    setBalaye(null)
    const partir = () => essayer(supprimerArticle(id), "L'article n'a pas pu être supprimé. Réessaie.")
    if (sansAnim) return partir()
    setSortants((l) => [...l, id])
    setTimeout(() => {
      partir()
      setSortants((l) => l.filter((x) => x !== id))
    }, DUREE_SUPPRESSION)
  }

  return (
    <Onglet
      actions={[{
        label: coches ? `Vider les cochés (${coches})` : 'Vider les cochés',
        disabled: !coches,
        onClick: () => essayer(viderCoches(), "Les articles n'ont pas pu être retirés. Réessaie."),
      }]}
      bas={64}
    >
      {groupes.map(({ rayon, articles: liste }) => (
        <Carte key={rayon.id} sansMarge sx={{ pt: space[12] }}>
          <Texte variant="etiquette" component="h2" sx={{ color: 'muted', px: space[14], pb: space[8] }}>{rayon.name}</Texte>
          {liste.map((a) => (
            <LigneArticle
              key={a.id}
              article={a}
              allume={Boolean(surbrillance[`article:${a.id}`])}
              ouverte={balaye === a.id}
              sortante={sortants.includes(a.id)}
              onCocher={() => {
                if (balaye != null) return setBalaye(null)
                essayer(cocherArticle(a.id, !a.checked), "L'article n'a pas pu être coché. Réessaie.")
              }}
              onOuvrir={(oui) => setBalaye(oui ? a.id : (b) => (b === a.id ? null : b))}
              onModifier={() => ouvrir(a)}
              onSupprimer={() => supprimer(a.id)}
            />
          ))}
        </Carte>
      ))}
      {!groupes.length && (
        <Boite sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: space[12], p: space[24], color: 'muted' }}>
          <Liste taille={40} />
          <Texte variant="corps-fort" sx={{ color: 'muted' }}>La liste est vide.</Texte>
        </Boite>
      )}

      <Boite sx={{ position: 'fixed', zIndex: 1100, left: cote, right: cote, bottom: basBouton }}>
        <Bouton pleineLargeur niveau="page" onClick={() => ouvrir()} sx={{ gap: space[8] }}>
          <Plus taille={20} />
          Ajouter un article
        </Bouton>
      </Boite>

      {feuille > 0 && (
        <FeuilleArticle
          key={feuille}
          ouverte={ouverte}
          rayons={[...rayons].sort((a, b) => a.position - b.position)}
          connus={connus}
          article={cible}
          reprise={reprise?.valeurs}
          alerte={reprise?.alerte}
          onEnregistrer={(valeurs) => essayer(
            modifierArticle(cible.id, valeurs),
            "L'article n'a pas pu être modifié. Réessaie.",
            (alerte) => rouvrir(() => ouvrir(cible, { valeurs, alerte })),
          )}
          onSupprimer={() => essayer(supprimerArticle(cible.id), "L'article n'a pas pu être supprimé. Réessaie.")}
          onAjouter={(valeurs) => essayer(
            ajouterArticle(valeurs),
            "L'article n'a pas pu être ajouté. Réessaie.",
            (alerte) => rouvrir(() => ouvrir(null, { valeurs, alerte })),
          )}
          onFermer={() => setOuverte(false)}
        />
      )}
    </Onglet>
  )
}

export default Courses
