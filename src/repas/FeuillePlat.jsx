import { useState } from 'react'
import { Box, InputBase, Typography } from '@mui/material'
import Apparition from '../ui/Apparition'
import BoutonIcone from '../ui/BoutonIcone'
import Compteur from '../ui/Compteur'
import FeuilleFlottante from '../ui/FeuilleFlottante'
import { LienExterne } from '../ui/Icones'
import { space } from '../styles/tokens'
import { lireJow, texteDuCollage } from './jow'
import { anciennete, nomPris } from './plats'
import { blocFeuille, champ, titreFeuille } from './styles'

/**
 * Création d'un plat (`plat` absent) ou sa fiche : nom, lien Jow, parts habituelles ;
 * la fiche règle aussi les parts au congélateur, avec leur ancienneté, et propose
 * d'archiver ou de supprimer le plat. Coller un partage Jow remplit le lien, et le nom
 * s'il est vide. Remontée à chaque ouverture (clé du parent).
 */
const FeuillePlat = ({
  ouverte, plat, nomInitial = '', plats, lots, aujourdhui, onFermer, onEnregistrer, onArchiver, onSupprimer,
}) => {
  const stock = plat ? lots.filter((l) => l.dish_id === plat.id).reduce((s, l) => s + l.portions, 0) : 0
  const [saisie, setSaisie] = useState(() => ({
    name: plat?.name ?? nomInitial,
    jowUrl: plat?.jow_url ?? '',
    jowRecipeId: plat?.jow_recipe_id ?? null,
    usualPortions: plat?.usual_portions ?? 4,
    congelateur: stock,
  }))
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

  const enregistrer = () => {
    if (vide || pris) return
    onFermer()
    onEnregistrer({ ...saisie, name: saisie.name.trim(), jowUrl: saisie.jowUrl.trim() })
  }

  const lignes = [{ libelle: plat ? 'Enregistrer' : 'Créer', onClick: enregistrer, disabled: vide || pris, sansFermer: true }]
  if (plat) {
    lignes.push({ libelle: 'Archiver le plat', onClick: onArchiver })
    lignes.push({ libelle: 'Supprimer le plat', onClick: onSupprimer })
  }

  return (
    <FeuilleFlottante
      ouverte={ouverte}
      onFermer={onFermer}
      libelleAria={plat ? plat.name : 'Nouveau plat'}
      lignes={lignes}
      fermerLibelle="Annuler"
    >
      {!plat && <Typography variant="titre-barre" component="h2" sx={titreFeuille}>Nouveau plat</Typography>}
      <Box sx={{ ...blocFeuille, ...(plat ? { borderTop: 'none', pt: space[16] } : {}) }}>
        <InputBase
          value={saisie.name}
          onChange={(e) => changer({ name: e.target.value.slice(0, 120) })}
          placeholder="Nom du plat"
          inputProps={{ 'aria-label': 'Nom du plat' }}
          sx={{ ...champ, fontWeight: 600 }}
        />
        <Box>
          <Apparition ouvert={pris}>
            <Typography variant="secondaire" sx={{ color: 'muted' }}>Ce plat existe déjà.</Typography>
          </Apparition>
        </Box>
        <Box sx={{ display: 'flex', gap: space[8], alignItems: 'center' }}>
          <InputBase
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
        </Box>
      </Box>
      <Box sx={{ ...blocFeuille, py: 0, gap: 0 }}>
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
          <Typography
            variant="secondaire"
            sx={{ pb: space[12], color: age.ancien ? 'text.primary' : 'muted', fontWeight: age.ancien ? 700 : undefined }}
          >
            {age.texte}
          </Typography>
        )}
      </Box>
    </FeuilleFlottante>
  )
}

export default FeuillePlat
