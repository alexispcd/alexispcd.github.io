// Web Push sans dépendance : chiffrement du message (RFC 8291, aes128gcm) et
// signature VAPID (RFC 8292, ES256), avec la seule WebCrypto de Deno.
// Clés VAPID en base64url : publique non compressée (65 octets, 0x04 || x || y),
// privée = le scalaire d (32 octets).

/** Octets sur un ArrayBuffer ordinaire, comme le veut la WebCrypto. */
export type Octets = Uint8Array<ArrayBuffer>

export interface Abonnement {
  endpoint: string
  p256dh: string
  auth: string
}

export interface CleVapid {
  publique: string
  privee: string
  /** mailto: ou https:, demandé par les services de push pour joindre l'expéditeur. */
  sujet: string
}

const enc = new TextEncoder()

export const versBase64Url = (octets: Octets): string =>
  btoa(String.fromCharCode(...octets)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")

export const depuisBase64Url = (texte: string): Octets => {
  const b64 = texte.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(texte.length / 4) * 4, "=")
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
}

const concat = (...parts: Octets[]): Octets => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let i = 0
  for (const p of parts) {
    out.set(p, i)
    i += p.length
  }
  return out
}

const hkdf = async (sel: Octets, ikm: Octets, info: Octets, longueur: number): Promise<Octets> => {
  const cle = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"])
  const bits = await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: sel, info }, cle, longueur * 8)
  return new Uint8Array(bits)
}

/** JWK P-256 depuis la clé publique non compressée (et le scalaire privé s'il est donné). */
const jwkP256 = (publique: Octets, d?: Octets): JsonWebKey => ({
  kty: "EC",
  crv: "P-256",
  x: versBase64Url(publique.slice(1, 33)),
  y: versBase64Url(publique.slice(33, 65)),
  ...(d ? { d: versBase64Url(d) } : {}),
  ext: true,
})

/** Jeton VAPID pour l'origine du service de push, valable 12 h. */
export const jetonVapid = async (endpoint: string, vapid: CleVapid, maintenant = Date.now()): Promise<string> => {
  const entete = versBase64Url(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })))
  const charge = versBase64Url(enc.encode(JSON.stringify({
    aud: new URL(endpoint).origin,
    exp: Math.floor(maintenant / 1000) + 12 * 3600,
    sub: vapid.sujet,
  })))
  const cle = await crypto.subtle.importKey(
    "jwk",
    jwkP256(depuisBase64Url(vapid.publique), depuisBase64Url(vapid.privee)),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  )
  const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, cle, enc.encode(`${entete}.${charge}`))
  return `${entete}.${charge}.${versBase64Url(new Uint8Array(signature))}`
}

/**
 * Corps chiffré aes128gcm d'un message pour un abonnement (RFC 8291) :
 * sel (16) | taille d'enregistrement (4) | longueur de la clé (1) | clé éphémère (65) | texte chiffré.
 * `ephemere` et `sel` ne servent qu'aux tests.
 */
export const chiffrer = async (
  message: string,
  abonnement: Pick<Abonnement, "p256dh" | "auth">,
  options: { ephemere?: CryptoKeyPair; sel?: Octets } = {},
): Promise<Octets> => {
  const clientPublique = depuisBase64Url(abonnement.p256dh)
  const secretAuth = depuisBase64Url(abonnement.auth)
  const ephemere = options.ephemere ??
    await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]) as CryptoKeyPair
  const serveurPublique = new Uint8Array(await crypto.subtle.exportKey("raw", ephemere.publicKey))
  const clientCle = await crypto.subtle.importKey(
    "raw", clientPublique, { name: "ECDH", namedCurve: "P-256" }, false, [],
  )
  const partage = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: clientCle }, ephemere.privateKey, 256))

  const ikm = await hkdf(
    secretAuth,
    partage,
    concat(enc.encode("WebPush: info\0"), clientPublique, serveurPublique),
    32,
  )
  const sel = options.sel ?? crypto.getRandomValues(new Uint8Array(16))
  const cek = await hkdf(sel, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16)
  const nonce = await hkdf(sel, ikm, enc.encode("Content-Encoding: nonce\0"), 12)

  const cle = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"])
  // Un seul enregistrement : le message suivi du délimiteur de fin (0x02).
  const clair = concat(enc.encode(message), new Uint8Array([2]))
  const chiffre = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, cle, clair))

  const taille = new Uint8Array(4)
  new DataView(taille.buffer).setUint32(0, 4096)
  return concat(sel, taille, new Uint8Array([serveurPublique.length]), serveurPublique, chiffre)
}

export type ResultatEnvoi = "envoye" | "expire" | "echec"

/**
 * Envoie un message à un abonnement. « expire » : le service de push ne connaît
 * plus l'abonnement (404 ou 410), à supprimer. Ne lève jamais.
 */
export const envoyer = async (abonnement: Abonnement, message: string, vapid: CleVapid): Promise<ResultatEnvoi> => {
  try {
    const corps = await chiffrer(message, abonnement)
    const jeton = await jetonVapid(abonnement.endpoint, vapid)
    const reponse = await fetch(abonnement.endpoint, {
      method: "POST",
      headers: {
        "Content-Encoding": "aes128gcm",
        "Content-Type": "application/octet-stream",
        TTL: String(6 * 3600),
        Urgency: "normal",
        Authorization: `vapid t=${jeton}, k=${vapid.publique}`,
      },
      body: corps,
    })
    await reponse.body?.cancel()
    if (reponse.status === 404 || reponse.status === 410) return "expire"
    return reponse.ok ? "envoye" : "echec"
  } catch {
    return "echec"
  }
}
