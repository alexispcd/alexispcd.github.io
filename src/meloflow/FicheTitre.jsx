import { useMemo, useState } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { useAppNavigate } from '../hooks/useAppNavigate'
import { HAUT_BARRE } from '../components/AppHeader'
import CarteSysteme from '../components/CarteSysteme'
import { DUREES } from '../lib/durees'
import { space } from '../styles/tokens'
import Page from '../ui/Page'
import Carte from '../ui/Carte'
import Bouton from '../ui/Bouton'
import BarreBas from '../ui/BarreBas'
import BarreAttente from '../ui/BarreAttente'
import Curseur from '../ui/Curseur'
import { useAction } from '../ui/useAction'
import Boite from '../ui/Boite'
import Texte from '../ui/Texte'
import EnTete from './EnTete'
import { Pochette } from './Stats'
import EchecTitres from './EchecTitres'
import ChoixCriteres from './ChoixCriteres'
import { useReserve } from './useReserve'
import { modifierTitre } from './collecteApi'
import { majClasse } from './magasin'
import { BORNES, GENRES, MOMENTS, MOODS } from './criteres'
import { aVerifier, nomsArtistes } from './moods'

const CLES = ['moods', 'moments', 'genres']

/** Valeurs de départ de la fiche : le classement du titre, sinon vide (énergie au milieu). */
const depart = (t) => ({
  energie: t?.classe?.energie ?? 50,
  moods: t?.classe?.moods ?? [],
  moments: t?.classe?.moments ?? [],
  genres: t?.classe?.genres ?? [],
})

const memes = (a, b) => a.energie === b.energie && CLES.every((c) => a[c].length === b[c].length && a[c].every((v, i) => v === b[c][i]))

/** Raison de ne pas enregistrer, ou null. */
const raison = (v) => {
  if (v.moods.length < BORNES.moods[0]) return 'Choisis au moins un mood.'
  if (v.genres.length < BORNES.genres[0]) return 'Choisis au moins un genre.'
  return null
}

/**
 * Fiche d'un titre (`#/titre/:id`, maquette validée le 18 décembre 2026, revue
 * avec moins de pastilles) : pochette, nom et artiste ; énergie (un curseur) ;
 * moods, moments et genres, seules les valeurs choisies en pastilles et un « + »
 * qui ouvre la liste à cocher (3 au plus chacun). Barre du bas : « Valider » si
 * le titre est à vérifier, « Enregistrer » dès un changement. Une valeur modifiée
 * ou validée l'emporte toujours sur le modèle.
 */
const FicheTitrePage = ({ id }) => {
  const navigate = useAppNavigate()
  const location = useLocation()
  const { reserve, attente, echec, relire } = useReserve()
  const titre = useMemo(() => reserve?.find((t) => t.id === id) ?? null, [reserve, id])
  const [valeurs, setValeurs] = useState(null)
  const courantes = valeurs ?? depart(titre)
  const enregistrement = useAction({
    attente: 'Enregistrement',
    duree: DUREES.reserveMeloflow,
    echec: 'Le titre n\'a pas pu être enregistré. Réessaie.',
  })

  const retour = () => (location.key === 'default' ? navigate('/titres', { replace: true, direction: 'back' }) : navigate(-1))

  if (attente.visible) {
    return (
      <>
        <EnTete titre="Titre" onBack={retour} />
        <Boite sx={{ height: '100%', pt: HAUT_BARRE }}>
          <BarreAttente place="page" duree={DUREES.reserveMeloflow} {...attente} />
        </Boite>
      </>
    )
  }

  if (echec || !titre) {
    return (
      <Page>
        <EnTete titre="Titre" onBack={retour} />
        {echec
          ? <EchecTitres onReessayer={relire} />
          : <CarteSysteme titre="Ce titre est introuvable" phrase="Reviens à la liste des titres." bouton="Retour" onClick={retour} />}
      </Page>
    )
  }

  const change = !memes(courantes, depart(titre))
  const bloque = raison(courantes)

  const enregistrer = async (v) => {
    const { ok } = await enregistrement.lancer(() => modifierTitre(id, v))
    if (!ok) return
    majClasse(id, {
      ...v,
      confiance: titre.classe?.confiance ?? null,
      connu: titre.classe?.connu ?? false,
      perso: true,
    })
    setValeurs(null)
    retour()
  }

  const valider = aVerifier(titre) && !change
  const bas = change || valider ? (
    <BarreBas phrase={change ? bloque ?? undefined : undefined}>
      {enregistrement.enCours ? <BarreAttente place="barre" {...enregistrement.barre} /> : change ? (
        <Bouton pleineLargeur disabled={Boolean(bloque)} raisonDansBarre onClick={() => enregistrer(courantes)}>Enregistrer</Bouton>
      ) : (
        <Bouton pleineLargeur onClick={() => enregistrer(depart(titre))}>Valider</Bouton>
      )}
    </BarreBas>
  ) : null

  return (
    <Page bas={bas}>
      <EnTete titre="Titre" onBack={retour} />

      <Boite sx={{ display: 'flex', gap: space[16], alignItems: 'center', px: space[4] }}>
        <Pochette image={titre.image} taille={84} />
        <Boite sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: space[4] }}>
          <Texte variant="titre-barre" sx={{ fontWeight: 700 }}>{titre.nom}</Texte>
          <Texte variant="secondaire" sx={{ color: 'muted' }}>{nomsArtistes(titre)}</Texte>
        </Boite>
      </Boite>

      <Carte sx={{ gap: space[8] }}>
        <Texte variant="corps-fort">Énergie</Texte>
        <Curseur
          valeur={courantes.energie}
          min={0}
          max={100}
          pas={5}
          libelle="Énergie"
          formater={(v) => `${v} sur 100`}
          onChange={(energie) => setValeurs({ ...courantes, energie })}
        />
        <Boite sx={{ display: 'flex', justifyContent: 'space-between' }}>
          <Texte variant="legende" sx={{ color: 'muted' }}>Calme</Texte>
          <Texte variant="legende" sx={{ color: 'muted' }}>Intense</Texte>
        </Boite>
      </Carte>

      <Carte>
        <ChoixCriteres titre="Moods" options={MOODS} choisis={courantes.moods} max={BORNES.moods[1]} onChange={(moods) => setValeurs({ ...courantes, moods })} />
      </Carte>
      <Carte>
        <ChoixCriteres titre="Moments" options={MOMENTS} choisis={courantes.moments} max={BORNES.moments[1]} onChange={(moments) => setValeurs({ ...courantes, moments })} />
      </Carte>
      <Carte>
        <ChoixCriteres titre="Genres" options={GENRES} choisis={courantes.genres} max={BORNES.genres[1]} onChange={(genres) => setValeurs({ ...courantes, genres })} />
      </Carte>
    </Page>
  )
}

/** Une fiche neuve par titre : les valeurs en cours ne passent pas d'un titre à l'autre. */
const FicheTitre = () => {
  const { id } = useParams()
  return <FicheTitrePage key={id} id={id} />
}

export default FicheTitre
