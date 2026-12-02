// Tests du Web Push : le message chiffré se déchiffre côté navigateur (RFC 8291),
// le jeton VAPID se vérifie avec la clé publique. Exécution : deno test webpush_test.ts
import { assertEquals } from "jsr:@std/assert@1"
import { chiffrer, depuisBase64Url, jetonVapid, type Octets, versBase64Url } from "./webpush.ts"

const enc = new TextEncoder()

const hkdf = async (sel: Octets, ikm: Octets, info: Octets, longueur: number) => {
  const cle = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: sel, info }, cle, longueur * 8))
}

/** Ce que fait le navigateur à la réception : clé privée de l'abonnement et secret d'authentification. */
const dechiffrer = async (corps: Octets, client: CryptoKeyPair, auth: Octets): Promise<string> => {
  const sel = corps.slice(0, 16)
  const longueurCle = corps[20]
  const serveurPublique = corps.slice(21, 21 + longueurCle)
  const chiffre = corps.slice(21 + longueurCle)
  const clientPublique = new Uint8Array(await crypto.subtle.exportKey("raw", client.publicKey))
  const serveurCle = await crypto.subtle.importKey("raw", serveurPublique, { name: "ECDH", namedCurve: "P-256" }, false, [])
  const partage = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: serveurCle }, client.privateKey, 256))
  const info = new Uint8Array([...enc.encode("WebPush: info\0"), ...clientPublique, ...serveurPublique])
  const ikm = await hkdf(auth, partage, info, 32)
  const cek = await hkdf(sel, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16)
  const nonce = await hkdf(sel, ikm, enc.encode("Content-Encoding: nonce\0"), 12)
  const cle = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["decrypt"])
  const clair = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: nonce }, cle, chiffre))
  assertEquals(clair.at(-1), 2)
  return new TextDecoder().decode(clair.slice(0, -1))
}

Deno.test("le message chiffré se relit avec la clé de l'abonnement", async () => {
  const client = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]) as CryptoKeyPair
  const auth = crypto.getRandomValues(new Uint8Array(16))
  const p256dh = versBase64Url(new Uint8Array(await crypto.subtle.exportKey("raw", client.publicKey)))
  const message = JSON.stringify({ titre: "Tâches", texte: "Encore 2 tâches aujourd'hui" })

  const corps = await chiffrer(message, { p256dh, auth: versBase64Url(auth) })
  assertEquals(new DataView(corps.buffer).getUint32(16), 4096)
  assertEquals(corps[20], 65)
  assertEquals(await dechiffrer(corps, client, auth), message)
})

Deno.test("le jeton VAPID est signé par la clé privée et vise l'origine du service", async () => {
  const paire = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]) as CryptoKeyPair
  const publique = new Uint8Array(await crypto.subtle.exportKey("raw", paire.publicKey))
  const d = (await crypto.subtle.exportKey("jwk", paire.privateKey)).d!
  const vapid = { publique: versBase64Url(publique), privee: d, sujet: "mailto:test@example.com" }

  const jeton = await jetonVapid("https://web.push.apple.com/abc/def", vapid, 1_800_000_000_000)
  const [entete, charge, signature] = jeton.split(".")
  const lu = JSON.parse(new TextDecoder().decode(depuisBase64Url(charge)))
  assertEquals(lu.aud, "https://web.push.apple.com")
  assertEquals(lu.sub, "mailto:test@example.com")
  assertEquals(lu.exp, 1_800_000_000 + 12 * 3600)

  const valide = await crypto.subtle.verify(
    { name: "ECDSA", hash: "SHA-256" },
    paire.publicKey,
    depuisBase64Url(signature),
    enc.encode(`${entete}.${charge}`),
  )
  assertEquals(valide, true)
})
