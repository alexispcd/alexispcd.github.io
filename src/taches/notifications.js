import { abonnerNotifications, cleNotifications, desabonnerNotifications } from './donnees'

// Rappels par Web Push depuis la PWA Tâches. Sur iPhone, seulement depuis l'app
// ajoutée à l'écran d'accueil (iOS 16.4 ou plus).

const depuisBase64Url = (texte) => {
  const b64 = texte.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(texte.length / 4) * 4, '=')
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
}

const pushPossible = () =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

const installee = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true

const enregistrement = () => navigator.serviceWorker.getRegistration('/taches/')

/**
 * État des rappels sur cet appareil : 'installer' (ouvrir depuis l'écran
 * d'accueil), 'indisponible', 'refuses' (permission refusée), 'actifs' ou 'inactifs'.
 */
export const etatRappels = async () => {
  if (!pushPossible()) return installee() ? 'indisponible' : 'installer'
  if (Notification.permission === 'denied') return 'refuses'
  const reg = await enregistrement()
  const abonnement = await reg?.pushManager.getSubscription()
  return abonnement ? 'actifs' : 'inactifs'
}

/** Demande la permission (dans le geste), s'abonne et enregistre l'abonnement côté serveur. */
export const activerRappels = async () => {
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') {
    throw Object.assign(new Error('Notifications refusées'), { code: 'refuses' })
  }
  const { cle } = await cleNotifications()
  const reg = await navigator.serviceWorker.ready
  const abonnement = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: depuisBase64Url(cle),
  })
  const { endpoint, keys } = abonnement.toJSON()
  await abonnerNotifications({ endpoint, p256dh: keys.p256dh, auth: keys.auth })
}

/** Retire l'abonnement de cet appareil, côté serveur puis côté navigateur. */
export const desactiverRappels = async () => {
  const reg = await enregistrement()
  const abonnement = await reg?.pushManager.getSubscription()
  if (!abonnement) return
  await desabonnerNotifications(abonnement.endpoint)
  await abonnement.unsubscribe()
}
