import { useState } from 'react'
import Apparition from '../ui/Apparition'
import Bouton from '../ui/Bouton'
import BoutonIcone from '../ui/BoutonIcone'
import Carte from '../ui/Carte'
import FeuilleFlottante from '../ui/FeuilleFlottante'
import { ChevronBas, Croix, Flocon, Loupe, Plus } from '../ui/Icones'
import { appuiLigne, focusContour, focusContourInterieur } from '../ui/appui'
import { useMessage } from '../ui/useMessage'
import { useRouvrir } from '../ui/useRouvrir'
import { texteErreur } from '../lib/reseau'
import { HEADER_HEIGHT } from '../components/AppHeader'
import { radius, size, space, textStyles } from '../styles/tokens'
import { DURATION, EASE } from '../styles/motion'
import Onglet from './Onglet'
import CoinsArrondis from './CoinsArrondis'
import LignePlat from './LignePlat'
import FeuillePlat from './FeuillePlat'
import FeuilleCongelateur from './FeuilleCongelateur'
import { ilYa, majuscule, platsArchives, platsVisibles, stockParPlat } from './plats'
import {
  ajouterAuCongelateur, aujourdhui, corrigerCongelateur, creerPlat, modifierPlat,
  supprimerPlat, useMagasin,
} from './magasin'
import Boite from '../ui/Boite'
import Appuyable from '../ui/Appuyable'
import Champ from '../ui/Champ'
import Texte from '../ui/Texte'

/**
 * Onglet Plats : recherche fixe en haut, flocon pour ne garder que le congélateur,
 * Ajouter (au congélateur quand le flocon est actif). Liste du plat le moins
 * récemment fait au plus récent, puis les plats archivés repliés. Glisser un plat
 * vers la gauche révèle Supprimer et Jow ; une seule ligne ouverte à la
 * fois, toucher la liste la referme.
 */
const Plats = () => {
  const { plats, lots, dernieres, surbrillance } = useMagasin()
  const { afficher } = useMessage()
  const [recherche, setRecherche] = useState('')
  const [congelateurSeul, setCongelateurSeul] = useState(false)
  const [archivesOuvertes, setArchivesOuvertes] = useState(false)
  // Ligne ouverte par un balayage.
  const [balaye, setBalaye] = useState(null)
  // Feuille ouverte : { type, plat?, nom?, cle } ; la clé remonte la feuille à chaque ouverture.
  const [feuille, setFeuille] = useState(null)
  const [ouverte, setOuverte] = useState(false)

  const jour = aujourdhui()
  const stock = stockParPlat(lots)
  const visibles = platsVisibles(plats, { recherche, congelateurSeul, stock, dernieres })
  const archives = platsArchives(plats, recherche)
  const nbArchives = plats.filter((p) => p.archived).length
  const nomCherche = majuscule(recherche)

  const ouvrir = (f) => {
    setBalaye(null)
    setFeuille((avant) => ({ ...f, cle: (avant?.cle ?? 0) + 1 }))
    setOuverte(true)
  }
  const fermer = () => setOuverte(false)

  const rouvrir = useRouvrir(ouverte)

  // auRefus(texte) : après le message, quand l'envoi a échoué.
  const essayer = (promesse, phrase, auRefus) => promesse.catch((e) => {
    const texte = texteErreur(e, phrase)
    afficher(texte)
    auRefus?.(texte)
  })

  const enregistrerPlat = (plat) => (saisie) => {
    const reprendre = (alerte) => rouvrir(() => ouvrir({ type: 'plat', plat, reprise: saisie, alerte }))
    const champs = {
      name: saisie.name, jow_url: saisie.jowUrl || null, jow_recipe_id: saisie.jowUrl ? saisie.jowRecipeId : null,
      usual_portions: saisie.usualPortions,
    }
    if (!plat) {
      setRecherche('')
      essayer(creerPlat({ ...saisie, jowUrl: champs.jow_url, jowRecipeId: champs.jow_recipe_id }), "Le plat n'a pas pu être créé. Réessaie.", reprendre)
      return
    }
    essayer(
      modifierPlat(plat.id, champs).then(() => corrigerCongelateur(plat.id, saisie.congelateur)),
      "Le plat n'a pas pu être enregistré. Réessaie.",
      reprendre,
    )
  }

  const archiver = (plat, archived) => essayer(
    modifierPlat(plat.id, { archived }).then(() => { if (archived) afficher(`${plat.name} archivé.`) }),
    archived ? "Le plat n'a pas pu être archivé. Réessaie." : "Le plat n'a pas pu être désarchivé. Réessaie.",
  )

  const ajouter = () => ouvrir(congelateurSeul ? { type: 'congelateur' } : { type: 'plat', nom: '' })

  return (
    <Onglet hautActualiser={`calc(${HEADER_HEIGHT}px + ${size.ligne} + 2 * ${space[8]} + ${space[8]})`}>
      {/* Place de la rangée dans la page : la rangée elle-même est fixe sous la barre du
          haut, hors de la zone qui défile, pour ne pas suivre le rebond de la liste. */}
      <Boite aria-hidden sx={{ flexShrink: 0, mt: `-${space[16]}`, height: `calc(${size.ligne} + 2 * ${space[8]})` }} />
      <Boite sx={{
        position: 'fixed', top: `calc(env(safe-area-inset-top, 0px) + ${HEADER_HEIGHT}px)`, left: 0, right: 0, zIndex: 1100, px: space[16], pb: space[8],
        pt: space[8], bgcolor: 'background.default', display: 'flex', gap: space[8],
      }}>
        <CoinsArrondis sx={{ top: '100%', left: space[16], right: space[16] }} />
        <Boite sx={{
          flex: 1, minWidth: 0, height: size.ligne, display: 'flex', alignItems: 'center', gap: space[8],
          pl: space[16], pr: space[4], borderRadius: radius.card, bgcolor: 'background.paper', color: 'muted',
        }}>
          <Loupe taille={20} />
          <Champ
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Rechercher un plat"
            inputProps={{ 'aria-label': 'Rechercher un plat', enterKeyHint: 'search' }}
            sx={{ ...textStyles.corps, fontSize: '16px', flex: 1, minWidth: 0, color: 'text.primary' }}
          />
          {recherche && (
            <BoutonIcone label="Effacer la recherche" onClick={() => setRecherche('')} sx={{ color: 'muted' }}>
              <Croix taille={20} />
            </BoutonIcone>
          )}
        </Boite>
        <Appuyable
          aria-label="Au congélateur seulement"
          aria-pressed={congelateurSeul}
          onClick={() => setCongelateurSeul((v) => !v)}
          sx={{
            width: size.ligne, height: size.ligne, flexShrink: 0, borderRadius: radius.card,
            boxShadow: 'inset 0 0 0 1px var(--ink)',
            bgcolor: congelateurSeul ? 'ink' : 'transparent', color: congelateurSeul ? 'on-ink' : 'ink',
            transition: `background-color ${DURATION.fade}ms ${EASE}, color ${DURATION.fade}ms ${EASE}`,
            ...focusContour,
          }}
        >
          <Flocon taille={20} />
        </Appuyable>
        <Bouton niveau="page" onClick={ajouter} sx={{ flexShrink: 0 }}>Ajouter</Bouton>
      </Boite>

      {visibles.length > 0 && (
        <Carte sansMarge sx={{ '& > :first-of-type': { borderTopColor: 'transparent' } }}>
          {visibles.map((p) => (
            <LignePlat
              key={p.id}
              plat={p}
              sousLigne={ilYa(dernieres[p.id], jour)}
              stock={stock[p.id] ?? 0}
              allume={Boolean(surbrillance[`plat:${p.id}`])}
              ouverte={balaye === p.id}
              onOuvrir={(oui) => setBalaye(oui ? p.id : (b) => (b === p.id ? null : b))}
              onFiche={() => {
                if (balaye != null) return setBalaye(null)
                ouvrir({ type: 'plat', plat: p })
              }}
              onSupprimer={() => ouvrir({ type: 'supprimer', plat: p })}
            />
          ))}
        </Carte>
      )}

      {visibles.length === 0 && archives.length === 0 && (
        <Carte sx={{ gap: space[12] }}>
          <Texte variant="secondaire" sx={{ color: 'muted' }}>
            {recherche ? 'Aucun plat trouvé' : congelateurSeul ? 'Rien au congélateur' : 'Aucun plat pour l’instant'}
          </Texte>
          {recherche && (
            <Bouton pleineLargeur onClick={() => ouvrir({ type: 'plat', nom: nomCherche })} sx={{ gap: space[8] }}>
              <Plus taille={20} />
              {`Créer ${nomCherche}`}
            </Bouton>
          )}
        </Carte>
      )}

      {nbArchives > 0 && (recherche ? archives.length > 0 : true) && (
        <Carte sansMarge>
          {!recherche && (
            <Appuyable
              aria-expanded={archivesOuvertes}
              onClick={() => setArchivesOuvertes((v) => !v)}
              sx={{
                minHeight: 52, px: space[16], gap: space[8], justifyContent: 'space-between', color: 'muted',
                ...textStyles['corps-fort'], ...appuiLigne, ...focusContourInterieur,
              }}
            >
              {`Plats archivés (${nbArchives})`}
              <Boite sx={{ display: 'flex', transform: archivesOuvertes ? 'rotate(180deg)' : 'none', transition: `transform ${DURATION.open}ms ${EASE}` }}>
                <ChevronBas taille={20} />
              </Boite>
            </Appuyable>
          )}
          <Apparition ouvert={archivesOuvertes || Boolean(recherche)}>
            {archives.map((p, i) => (
              <Boite
                key={p.id}
                sx={{
                  display: 'flex', alignItems: 'center', gap: space[8], minHeight: 56, pl: space[16], pr: space[12],
                  borderTop: !recherche || i > 0 ? '1px solid' : 'none', borderColor: 'line',
                }}
              >
                <Texte variant="corps-fort" sx={{ flex: 1, minWidth: 0, color: 'muted' }} noWrap>{p.name}</Texte>
                <Bouton variante="chip" petit onClick={() => archiver(p, false)} sx={{ px: space[12] }}>Désarchiver</Bouton>
              </Boite>
            ))}
          </Apparition>
        </Carte>
      )}

      {feuille?.type === 'plat' && (
        <FeuillePlat
          key={feuille.cle}
          ouverte={ouverte}
          plat={feuille.plat}
          nomInitial={feuille.nom}
          reprise={feuille.reprise}
          alerte={feuille.alerte}
          plats={plats}
          lots={lots}
          aujourdhui={jour}
          onFermer={fermer}
          onEnregistrer={enregistrerPlat(feuille.plat)}
          onArchiver={() => archiver(feuille.plat, true)}
          onSupprimer={() => setTimeout(() => ouvrir({ type: 'supprimer', plat: feuille.plat }), DURATION.close)}
        />
      )}
      {feuille?.type === 'congelateur' && (
        <FeuilleCongelateur
          key={feuille.cle}
          ouverte={ouverte}
          plats={plats}
          onFermer={fermer}
          onAjouter={(id, portions) => essayer(ajouterAuCongelateur(id, portions), "Les parts n'ont pas pu être ajoutées. Réessaie.")}
        />
      )}
      {feuille?.type === 'supprimer' && (
        <FeuilleFlottante
          ouverte={ouverte}
          onFermer={fermer}
          titre={`Supprimer ${feuille.plat.name} ? Ses parts au congélateur et sa place dans les menus disparaissent aussi.`}
          lignes={[{
            libelle: 'Supprimer le plat',
            onClick: () => essayer(supprimerPlat(feuille.plat.id), "Le plat n'a pas pu être supprimé. Réessaie."),
          }]}
          fermerLibelle="Annuler"
        />
      )}
    </Onglet>
  )
}

export default Plats
