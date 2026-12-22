import { useState } from 'react'
import Bouton from '../ui/Bouton'
import FeuilleFlottante from '../ui/FeuilleFlottante'
import { useGardeFeuille } from '../ui/useGardeFeuille'
import { Alerte } from '../ui/Icones'
import { focusContour } from '../ui/appui'
import { radius, size, space, textStyles } from '../styles/tokens'
import { DURATION, avecRetour } from '../styles/motion'
import { majuscule } from './plats'
import { UNITES, connuDe, lireQuantite, lireSaisie, suggestions } from './courses'
import { champ, titreFeuille } from './styles'
import Boite from '../ui/Boite'
import Appuyable from '../ui/Appuyable'
import Champ from '../ui/Champ'
import Texte from '../ui/Texte'

const pastille = (actif) => ({
  ...textStyles['corps-fort'], fontSize: 14, minHeight: size.cible, px: space[12], borderRadius: radius.inner,
  bgcolor: actif ? 'ink' : 'chip', color: actif ? 'on-ink' : 'ink', ...focusContour,
})

const Erreur = ({ children }) => (
  <Texte role="alert" variant="corps-fort" sx={{ fontSize: 14, display: 'flex', alignItems: 'center', gap: '6px' }}>
    <Alerte taille={18} />
    {children}
  </Texte>
)

/**
 * « Ajouter un article », ou « Modifier l'article » avec `article` (prérempli,
 * « Enregistrer » et « Supprimer l'article ») : article, quantité et unité sur une ligne (« 2 L lait » est
 * découpé en quittant le champ ou à l'ajout), jusqu'à 3 suggestions déjà achetées,
 * puis le rayon, choisi d'office pour un article déjà acheté. « Ajouter » reste
 * actif, et dit ce qui manque si on le touche. Fermée avec un changement, elle demande
 * confirmation (useGardeFeuille).
 * `reprise` : valeurs d'un envoi qui a échoué ({ nom, quantite, unite, rayonId }),
 * remises à la réouverture avec son `alerte`.
 */
const FeuilleArticle = ({ ouverte, rayons, connus, article, reprise, alerte, onAjouter, onEnregistrer, onSupprimer, onFermer }) => {
  const depart = reprise ?? {
    nom: article?.name ?? '', quantite: article?.quantity, unite: article?.unit, rayonId: article?.aisle_id,
  }
  const enTexte = (q) => (q == null ? '' : String(q).replace('.', ','))
  const [nom, setNom] = useState(depart.nom)
  const [quantite, setQuantite] = useState(enTexte(depart.quantite))
  const [unite, setUnite] = useState(depart.unite ?? 'pce')
  const [rayon, setRayon] = useState(depart.rayonId ?? null)
  const titre = article ? 'Modifier l’article' : 'Ajouter un article'
  // Rayon posé d'office (article déjà acheté) : remplacé si le nom change.
  const [auto, setAuto] = useState(false)
  const [erreur, setErreur] = useState(null)

  const change = nom !== (article?.name ?? '') || quantite !== enTexte(article?.quantity)
    || unite !== (article?.unit ?? 'pce') || rayon !== (article?.aisle_id ?? null)
  const garde = useGardeFeuille({ ouverte, onFermer, change })

  const rayonPour = (texte) => connuDe(connus, lireSaisie(texte)?.nom ?? texte)?.aisle_id ?? null
  const suivreNom = (texte) => {
    setNom(texte)
    setErreur(null)
    const habituel = rayonPour(texte)
    if (habituel && (!rayon || auto)) {
      setRayon(habituel)
      setAuto(true)
    } else if (!habituel && auto) {
      setRayon(null)
      setAuto(false)
    }
  }
  const decouper = () => {
    const lu = lireSaisie(nom)
    if (!lu) return null
    setNom(lu.nom)
    setQuantite(String(lu.quantite).replace('.', ','))
    setUnite(lu.unite)
    return lu
  }

  const ajouter = () => {
    const lu = lireSaisie(nom)
    const nomFinal = majuscule(lu?.nom ?? nom)
    const rayonFinal = rayon ?? (lu ? connuDe(connus, lu.nom)?.aisle_id : null)
    if (!nomFinal) return setErreur('nom')
    if (!rayonFinal) return setErreur('rayon')
    const envoyer = article ? onEnregistrer : onAjouter
    envoyer({
      nom: nomFinal,
      quantite: lu ? lu.quantite : lireQuantite(quantite),
      unite: lu ? lu.unite : unite,
      rayonId: rayonFinal,
    })
    onFermer()
  }

  const propositions = suggestions(connus, nom)

  return (
    <>
    <FeuilleFlottante {...garde.feuille} libelleAria={titre} fermerLibelle="Annuler" alerte={alerte}>
      <Texte variant="titre-barre" component="h2" sx={titreFeuille}>{titre}</Texte>
      <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[12], px: space[16], pb: space[16], borderTop: '1px solid', borderColor: 'line', pt: space[12] }}>
        <Boite sx={{ display: 'flex', gap: '6px' }}>
          <Champ
            value={nom}
            onChange={(e) => suivreNom(e.target.value)}
            onBlur={decouper}
            onKeyDown={(e) => { if (e.key === 'Enter') ajouter() }}
            placeholder="Ex. 2 L lait"
            inputProps={{ 'aria-label': 'Article', autoCapitalize: 'sentences', enterKeyHint: 'done' }}
            sx={{ ...champ, flex: 1, width: 'auto', minWidth: 0 }}
          />
          <Champ
            value={quantite}
            onChange={(e) => setQuantite(e.target.value)}
            placeholder="Qté"
            inputProps={{ 'aria-label': 'Quantité', inputMode: 'decimal', style: { textAlign: 'center' } }}
            sx={{ ...champ, width: 60, px: space[4], flexShrink: 0 }}
          />
          <Boite
            component="select"
            value={unite}
            onChange={(e) => setUnite(e.target.value)}
            aria-label="Unité"
            sx={{
              ...champ, width: 88, flexShrink: 0, px: space[8], border: 0, color: 'ink', fontFamily: 'inherit',
              appearance: 'none', WebkitAppearance: 'none', outline: 'none', ...focusContour,
            }}
          >
            {UNITES.map((u) => <option key={u} value={u}>{u}</option>)}
          </Boite>
        </Boite>
        {erreur === 'nom' && !nom.trim() && <Erreur>Indique l’article.</Erreur>}
        {propositions.length > 0 && (
          <Boite sx={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {propositions.map((c) => (
              <Appuyable
                key={c.name_key}
                onClick={() => { setNom(c.name); setRayon(c.aisle_id); setAuto(true); setErreur(null) }}
                sx={{
                  ...textStyles['corps-fort'], fontSize: 13, height: 36, px: space[12], borderRadius: radius.pill,
                  boxShadow: 'inset 0 0 0 1px var(--line)', color: 'ink', ...focusContour,
                }}
              >
                {c.name}
              </Appuyable>
            ))}
          </Boite>
        )}
        <Boite sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Texte variant="etiquette" sx={{ color: 'muted' }}>Rayon</Texte>
          {auto && rayon && <Texte variant="legende" sx={{ color: 'muted' }}>Rayon habituel</Texte>}
        </Boite>
        <Boite role="radiogroup" aria-label="Rayon" sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '6px' }}>
          {rayons.map((r) => (
            <Appuyable
              key={r.id}
              role="radio"
              aria-checked={rayon === r.id}
              onClick={() => { setRayon(r.id); setAuto(false); setErreur(null) }}
              sx={{ ...pastille(rayon === r.id), transition: avecRetour(`background-color ${DURATION.fade}ms, color ${DURATION.fade}ms`) }}
            >
              {r.name}
            </Appuyable>
          ))}
        </Boite>
        {erreur === 'rayon' && !rayon && <Erreur>Choisis un rayon.</Erreur>}
        <Bouton
          pleineLargeur
          onClick={ajouter}
        >
          {article ? 'Enregistrer' : 'Ajouter'}
        </Bouton>
        {article && (
          <Bouton pleineLargeur variante="chip" onClick={() => { onSupprimer(); onFermer() }}>
            Supprimer l’article
          </Bouton>
        )}
      </Boite>
    </FeuilleFlottante>
    {garde.confirmation}
    </>
  )
}

export default FeuilleArticle
