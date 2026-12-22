// Calculs purs de l'onglet Courses.

import { majuscule, normaliser } from './plats.js'

export const UNITES = ['pce', 'g', 'kg', 'mL', 'cL', 'L', 'boîte', 'sachet', 'paquet', 'bouteille', 'botte', 'tranche']

const ALIAS = {
  g: 'g', gr: 'g', grammes: 'g', kg: 'kg', ml: 'mL', cl: 'cL', l: 'L', litre: 'L', litres: 'L',
  pce: 'pce', pces: 'pce', pc: 'pce', pcs: 'pce', piece: 'pce', pieces: 'pce',
  boite: 'boîte', boites: 'boîte', sachet: 'sachet', sachets: 'sachet', paquet: 'paquet', paquets: 'paquet',
  bouteille: 'bouteille', bouteilles: 'bouteille', botte: 'botte', bottes: 'botte', tranche: 'tranche', tranches: 'tranche',
}

/** Unité reconnue (« litres » → « L »), ou null. */
export const uniteDe = (mot) => ALIAS[normaliser(mot)] ?? null

/** Quantité saisie (« 1,5 ») en nombre positif, ou null. */
export const lireQuantite = (texte) => {
  const n = Number(String(texte ?? '').trim().replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null
}

const NOMBRE = '(\\d+(?:[.,]\\d+)?)'
const MOT = '([A-Za-zÀ-ÿ]+)'
const DEVANT = new RegExp(`^\\s*x?${NOMBRE}\\s*${MOT}?\\s+(.+)$`, 'i')
const DERRIERE = new RegExp(`^(.+?)\\s+x?${NOMBRE}\\s*${MOT}?\\s*$`, 'i')

/**
 * Découpe une saisie libre : « 2 L lait », « 500g farine », « x3 citrons »,
 * « citrons x3 », « lait 2 L ». Renvoie { nom, quantite, unite } ou null si la saisie
 * ne porte pas de quantité. Un mot inconnu après le nombre fait partie du nom.
 */
export const lireSaisie = (texte) => {
  const devant = String(texte ?? '').match(DEVANT)
  let resultat = null
  if (devant) {
    const unite = devant[2] ? uniteDe(devant[2]) : null
    resultat = devant[2] && !unite
      ? { quantite: devant[1], unite: 'pce', nom: `${devant[2]} ${devant[3]}` }
      : { quantite: devant[1], unite: unite ?? 'pce', nom: devant[3] }
  } else {
    const derriere = String(texte ?? '').match(DERRIERE)
    if (derriere) {
      const unite = derriere[3] ? uniteDe(derriere[3]) : 'pce'
      if (unite) resultat = { nom: derriere[1], quantite: derriere[2], unite }
    }
  }
  if (!resultat || resultat.nom.trim().length < 2) return null
  return { nom: majuscule(resultat.nom), quantite: lireQuantite(resultat.quantite), unite: resultat.unite }
}

// Unités écrites en toutes lettres : elles s'accordent à partir de 2.
const EN_LETTRES = ['boîte', 'sachet', 'paquet', 'bouteille', 'botte', 'tranche']

/** « 500 g », « 1,5 kg », « 3 pce », « 2 boîtes », ou rien. */
export const texteQuantite = (quantite, unite) => {
  if (quantite == null) return ''
  const n = String(Number(quantite)).replace('.', ',')
  if (!unite) return n
  return `${n} ${unite}${Number(quantite) >= 2 && EN_LETTRES.includes(unite) ? 's' : ''}`
}

/** Article déjà acheté de ce nom (même nom normalisé), ou null. */
export const connuDe = (connus, nom) => {
  const cle = normaliser(nom)
  return cle ? connus.find((c) => c.name_key === cle) ?? null : null
}

/** Jusqu'à 3 articles déjà achetés qui contiennent la saisie, les plus récents d'abord. */
export const suggestions = (connus, saisie, max = 3) => {
  const q = normaliser(saisie)
  if (!q) return []
  return connus
    .filter((c) => c.name_key.includes(q) && c.name_key !== q)
    .sort((a, b) => String(b.used_at).localeCompare(String(a.used_at)))
    .slice(0, max)
}

/** Rayons qui ont des articles, dans leur ordre, articles du plus ancien au plus récent. */
export const parRayon = (rayons, articles) => [...rayons]
  .sort((a, b) => a.position - b.position)
  .map((r) => ({
    rayon: r,
    articles: articles
      .filter((a) => a.aisle_id === r.id)
      .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at))),
  }))
  .filter((g) => g.articles.length > 0)
