import { assertEquals } from "jsr:@std/assert"
import { lireProfil, SPOTIFY_REDIRECT_URI, SPOTIFY_SCOPES, urlAutorisation } from "./oauth.ts"

Deno.test("urlAutorisation : paramètres PKCE et droits", () => {
  const url = new URL(urlAutorisation("client", "etat", "defi"))
  assertEquals(url.origin + url.pathname, "https://accounts.spotify.com/authorize")
  const p = url.searchParams
  assertEquals(p.get("response_type"), "code")
  assertEquals(p.get("client_id"), "client")
  assertEquals(p.get("redirect_uri"), SPOTIFY_REDIRECT_URI)
  assertEquals(p.get("state"), "etat")
  assertEquals(p.get("code_challenge"), "defi")
  assertEquals(p.get("code_challenge_method"), "S256")
  assertEquals(p.get("scope"), SPOTIFY_SCOPES.join(" "))
})

Deno.test("lireProfil : nom affiché et plus grande image", () => {
  assertEquals(lireProfil({
    display_name: " Alex ",
    id: "abc",
    images: [{ url: "https://i/petite", width: 64 }, { url: "https://i/grande", width: 300 }],
  }), { nom: "Alex", image: "https://i/grande" })
})

Deno.test("lireProfil : identifiant à défaut de nom, image http ignorée", () => {
  assertEquals(lireProfil({ display_name: null, id: "abc", images: [{ url: "http://i/x" }] }), { nom: "abc", image: null })
})

Deno.test("lireProfil : réponse illisible", () => {
  assertEquals(lireProfil(null), null)
  assertEquals(lireProfil("x"), null)
  assertEquals(lireProfil({ images: [] }), null)
})
