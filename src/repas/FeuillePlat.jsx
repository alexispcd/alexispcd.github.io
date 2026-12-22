import { useState } from 'react'
import Apparition from '../ui/Apparition'
import BoutonIcone from '../ui/BoutonIcone'
import Compteur from '../ui/Compteur'
import FeuilleFlottante from '../ui/FeuilleFlottante'
import { useGardeFeuille } from '../ui/useGardeFeuille'
import { LienExterne } from '../ui/Icones'
import { space } from '../styles/tokens'
import { lireJow, texteDuCollage } from './jow'
import { anciennete, nomPris } from './plats'
import { blocFeuille, champ, titreFeuille } from './styles'
import Boite from '../ui/Boite'
import Champ from '../ui/Champ'
import ManqueChamp from '../ui/ManqueChamp'
import Texte from '../ui/Texte'

/**
 * Création d'un plat (`plat` absent) ou sa fiche : nom, lien Jow, parts habituelles ;
 * la fiche règle aussi les parts au congélateur, avec leur ancienneté, et propose
 * d'archiver ou de supprimer le plat. Coller un partage Jow remplit le lien, et le nom
 * s'il est vide. Remontée à chaque ouverture (clé du parent) ; `reprise` : saisie d'un
 * envoi qui a échoué, remise à la réouverture avec son `alerte`. Fermée avec un
 * changement, elle demande confirmation (useGardeFeuille).
 */
const FeuillePlat = ({
  ouverte, plat, nomInitial = '', reprise = null, alerte, plats, lots, aujourdhui, onFermer, onEnregistrer, onArchiver, onSupprimer,
}) => {
  const stock = plat ? lots.filter((l) => l.dish_id === plat.id).reduce((s, l) => s + l.portions, 0) : 0
  const [origine] = useState(() => ({
    name: plat?.name ?? nomInitial,
    jowUrl: plat?.jow_url ?? '',
    jowRecipeId: plat?.jow_recipe_id ?? null,
    usualPortions: plat?.usual_portions ?? 4,
    congelateur: stock,
  }))
  const [saisie, setSaisie] = useState(reprise ?? origine)
  const changer = (champs) => setSaisie((s) => ({ ...s, ...champs }))

  // Un partage Jow (collé ou tapé) : lien et identifiant de la recette, nom s'il manque.
  const prendreJow = (texte) => {
    const recette = lireJow(texte)[0]
    if (!recette) return false
    setSaisie((s) => ({
      ...s, jowUrl: recette.url, jowRecipeId: recette.recetteId, name: s.name.trim() ? s.name : recette.nom,
    }))
    return true
  }

  const pris = nomPris(plats, saisie.name, plat?.id)
  const vide = !saisie.name.trim()
  const age = plat ? anciennete(lots.filter((l) => l.dish_id === plat.id), aujourdhui) : null

  const garde = useGardeFeuille({
    ouverte, onFermer, change: Object.keys(origine).some((c) => saisie[c] !== origine[c]),
  })

  const enregistrer = () => {
    onFermer()
    onEnregistrer({ ...saisie, name: saisie.name.trim(), jowUrl: saisie.jowUrl.trim() })
  }

  const lignes = [{
    libelle: plat ? 'Enregistrer' : 'Créer', onClick: enregistrer, sansFermer: true,
    raison: vide ? 'Donne un nom au plat.' : pris ? 'Ce plat existe déjà.' : null, champ: 'plat-nom',
  }]
  if (plat) {
    lignes.push({ libelle: 'Archiver le plat', sansFermer: true, onClick: () => { onFermer(); onArchiver() } })
    lignes.push({ libelle: 'Supprimer le plat', sansFermer: true, onClick: () => { onFermer(); onSupprimer() } })
  }

  return (
    <>
    <FeuilleFlottante
      {...garde.feuille}
      libelleAria={plat ? plat.name : 'Nouveau plat'}
      lignes={lignes}
      alerte={alerte}
      fermerLibelle="Annuler"
    >
      {!plat && <Texte variant="titre-barre" component="h2" sx={titreFeuille}>Nouveau plat</Texte>}
      <Boite sx={{ ...blocFeuille, ...(plat ? { borderTop: 'none', pt: space[16] } : {}) }}>
        <Champ
          id="plat-nom"
          value={saisie.name}
          onChange={(e) => changer({ name: e.target.value.slice(0, 120) })}
          placeholder="Nom du plat"
          inputProps={{ 'aria-label': 'Nom du plat' }}
          sx={{ ...champ, fontWeight: 600 }}
        />
        <Boite>
          <Apparition ouvert={pris}>
            <Texte variant="secondaire" sx={{ color: 'muted' }}>Ce plat existe déjà.</Texte>
          </Apparition>
          {vide && <ManqueChamp champ="plat-nom" />}
        </Boite>
        <Boite sx={{ display: 'flex', gap: space[8], alignItems: 'center' }}>
          <Champ
            value={saisie.jowUrl}
            onChange={(e) => { if (!prendreJow(e.target.value)) changer({ jowUrl: e.target.value, jowRecipeId: null }) }}
            placeholder="Lien ou partage Jow"
            inputProps={{
              'aria-label': 'Lien Jow',
              onPaste: (e) => { if (prendreJow(texteDuCollage(e.clipboardData))) e.preventDefault() },
            }}
            // Chiffres tabulaires du thème : ils espaceraient « : » et « . » dans une adresse.
            sx={{ ...champ, flex: 1, fontVariantNumeric: 'normal' }}
          />
          {plat && saisie.jowUrl && (
            <BoutonIcone label="Ouvrir dans Jow" component="a" href={saisie.jowUrl} target="_blank" rel="noopener">
              <LienExterne />
            </BoutonIcone>
          )}
        </Boite>
      </Boite>
      <Boite sx={{ ...blocFeuille, py: 0, gap: 0 }}>
        <Compteur
          libelle="Parts habituelles"
          valeur={saisie.usualPortions}
          min={1}
          max={20}
          onChange={(usualPortions) => changer({ usualPortions })}
          labelMoins="Une part habituelle de moins"
          labelPlus="Une part habituelle de plus"
        />
        {plat && (
          <Compteur
            libelle="Au congélateur"
            valeur={saisie.congelateur}
            min={0}
            max={40}
            onChange={(congelateur) => changer({ congelateur })}
            labelMoins="Une part de moins au congélateur"
            labelPlus="Une part de plus au congélateur"
            sx={{ borderTop: '1px solid', borderColor: 'line' }}
          />
        )}
        {age && saisie.congelateur > 0 && (
          <Texte
            variant="secondaire"
            sx={{ pb: space[12], color: age.ancien ? 'text.primary' : 'muted', fontWeight: age.ancien ? 700 : undefined }}
          >
            {age.texte}
          </Texte>
        )}
      </Boite>
    </FeuilleFlottante>
    {garde.confirmation}
    </>
  )
}

export default FeuillePlat
