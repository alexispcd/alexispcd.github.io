// Petit magasin clé-valeur dans IndexedDB (base « repas »), pour la file d'écritures
// et la dernière copie des données. Sans IndexedDB (navigation privée), rien n'est
// gardé et rien ne casse.

const BASE = 'repas'
const MAGASIN = 'cles'

let ouverture = null
const ouvrir = () => {
  if (!ouverture) {
    ouverture = new Promise((resoudre, rejeter) => {
      const demande = indexedDB.open(BASE, 1)
      demande.onupgradeneeded = () => demande.result.createObjectStore(MAGASIN)
      demande.onsuccess = () => resoudre(demande.result)
      demande.onerror = () => rejeter(demande.error)
    })
  }
  return ouverture
}

const transaction = (mode, faire) => ouvrir().then((db) => new Promise((resoudre, rejeter) => {
  const tx = db.transaction(MAGASIN, mode)
  const demande = faire(tx.objectStore(MAGASIN))
  tx.oncomplete = () => resoudre(demande?.result)
  tx.onerror = () => rejeter(tx.error)
}))

export const lireCle = (cle) => transaction('readonly', (m) => m.get(cle)).catch((err) => {
  console.error('[repas] lecture locale', err)
  return undefined
})

export const ecrireCle = (cle, valeur) => transaction('readwrite', (m) => m.put(valeur, cle)).catch((err) => {
  console.error('[repas] écriture locale', err)
})
