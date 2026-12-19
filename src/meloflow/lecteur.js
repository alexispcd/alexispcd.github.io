// Lecture des extraits de 30 s (Deezer, par l'Edge Function meloflow). Un seul
// titre joue à la fois. Le lien de Deezer expire au bout d'un quart d'heure : il est
// gardé 10 minutes au plus, puis redemandé.

// Silence de 0,1 s, joué dans le geste : Safari iOS n'accepte de lire un son qu'au
// toucher, et le lien de l'extrait n'arrive qu'après un aller-retour réseau.
const SILENCE = 'data:audio/wav;base64,UklGRmQGAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YUAGAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'
const DUREE_LIEN_MS = 10 * 60 * 1000

/**
 * Lecteur à un seul titre : { lire(id), basculer(id), arreter(), etat(), abonner(fn) }.
 * État : { id, statut } avec statut 'charge', 'joue', 'absent' (pas d'extrait) ou null.
 * `chercherUrl(id)` rend le lien de l'extrait ou null ; `creerAudio()` un élément audio.
 */
export const creerLecteur = ({ chercherUrl, creerAudio, maintenant = () => Date.now() }) => {
  let etat = { id: null, statut: null }
  let audio = null
  let demande = 0
  const liens = new Map()
  const abonnes = new Set()

  const poser = (suivant) => {
    etat = suivant
    abonnes.forEach((fn) => fn())
  }

  const element = () => {
    if (!audio) {
      audio = creerAudio()
      audio.addEventListener('ended', () => { if (etat.statut === 'joue') poser({ id: null, statut: null }) })
    }
    return audio
  }

  const lien = async (id) => {
    const garde = liens.get(id)
    if (garde && maintenant() - garde.le < DUREE_LIEN_MS) return garde.url
    const url = await chercherUrl(id)
    liens.set(id, { url, le: maintenant() })
    return url
  }

  const arreter = () => {
    demande++
    if (audio) audio.pause()
    if (etat.id !== null) poser({ id: null, statut: null })
  }

  const lire = async (id) => {
    const numero = ++demande
    const a = element()
    a.pause()
    a.src = SILENCE
    a.play()?.catch?.(() => {})
    poser({ id, statut: 'charge' })
    let url = null
    try {
      url = await lien(id)
    } catch (err) {
      console.error('[meloflow] extrait :', err)
    }
    if (numero !== demande) return
    if (!url) {
      poser({ id, statut: 'absent' })
      return
    }
    a.src = url
    try {
      await a.play()
      if (numero === demande) poser({ id, statut: 'joue' })
    } catch (err) {
      console.error('[meloflow] lecture :', err)
      if (numero === demande) poser({ id: null, statut: null })
    }
  }

  /** Toucher une pochette : lance le titre, ou l'arrête s'il joue déjà ou se charge. */
  const basculer = (id) => {
    if (etat.id === id && (etat.statut === 'joue' || etat.statut === 'charge')) arreter()
    else lire(id)
  }

  return {
    lire, basculer, arreter,
    etat: () => etat,
    abonner: (fn) => {
      abonnes.add(fn)
      return () => abonnes.delete(fn)
    },
  }
}
