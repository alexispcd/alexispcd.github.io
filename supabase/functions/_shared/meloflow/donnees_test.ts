import { assertEquals } from "jsr:@std/assert"
import { IMPORT_MAX, lireArtistes, lirePageLikes, lireRecentes, lireTitres, titreDepuisSpotify, validerImport } from "./donnees.ts"

const TRACK = {
  type: "track",
  id: "4uLU6hMCjMI75M1A2tKUQC",
  name: " Never Gonna ",
  duration_ms: 213573.4,
  artists: [{ id: "a1", name: "Rick" }, { name: "Invité" }, { id: "x" }],
  album: {
    id: "al1",
    name: "Album",
    release_date: "1987-07-27",
    images: [{ url: "https://i/640", width: 640 }, { url: "https://i/300", width: 300 }, { url: "https://i/64", width: 64 }],
  },
  external_ids: { isrc: "GBARL9300135" },
}

Deno.test("titreDepuisSpotify : champs utiles, image de 300 px", () => {
  assertEquals(titreDepuisSpotify(TRACK), {
    id: "4uLU6hMCjMI75M1A2tKUQC",
    nom: "Never Gonna",
    artistes: [{ id: "a1", nom: "Rick" }, { nom: "Invité" }],
    album_id: "al1",
    album_nom: "Album",
    album_image: "https://i/300",
    sortie: "1987-07-27",
    duree_ms: 213573,
    isrc: "GBARL9300135",
  })
})

Deno.test("titreDepuisSpotify : épisode, fichier local, sans id", () => {
  assertEquals(titreDepuisSpotify({ ...TRACK, type: "episode" }), null)
  assertEquals(titreDepuisSpotify({ ...TRACK, is_local: true }), null)
  assertEquals(titreDepuisSpotify({ ...TRACK, id: null }), null)
  assertEquals(titreDepuisSpotify(null), null)
})

Deno.test("lireRecentes : écoutes, titres dédoublonnés et curseur", () => {
  const r = lireRecentes({
    items: [
      { track: TRACK, played_at: "2026-12-17T07:00:00.000Z" },
      { track: TRACK, played_at: "2026-12-17T07:04:00.000Z" },
      { track: { ...TRACK, type: "episode" }, played_at: "2026-12-17T07:10:00.000Z" },
      { track: TRACK, played_at: "pas une date" },
    ],
  })
  assertEquals(r.titres.length, 1)
  assertEquals(r.ecoutes.map((e) => e.ecoute_le), ["2026-12-17T07:00:00.000Z", "2026-12-17T07:04:00.000Z"])
  assertEquals(r.curseur, Date.parse("2026-12-17T07:04:00.000Z"))
  assertEquals(lireRecentes({ items: [] }).curseur, null)
  assertEquals(lireRecentes(null).ecoutes, [])
})

Deno.test("lirePageLikes : likes et page suivante", () => {
  const p = lirePageLikes({ items: [{ track: TRACK, added_at: "2025-03-01T10:00:00Z" }, { track: null }], next: "https://api/next" })
  assertEquals(p.likes.length, 1)
  assertEquals(p.likes[0].ajoute_le, "2025-03-01T10:00:00.000Z")
  assertEquals(p.suite, true)
  assertEquals(lirePageLikes({ items: [], next: null }).suite, false)
})

Deno.test("lireTitres : titres lisibles de GET /tracks", () => {
  assertEquals(lireTitres({ tracks: [TRACK, null] }).length, 1)
  assertEquals(lireTitres({}).length, 0)
})

Deno.test("validerImport : lignes valides gardées, autres ignorées", () => {
  const v = validerImport([
    { track_id: "4uLU6hMCjMI75M1A2tKUQC", ecoute_le: "2020-01-01T10:00:00Z", ms_ecoute: 12345.6, passe: false, nom: "T", artiste: "A", album: "B" },
    { track_id: "court", ecoute_le: "2020-01-01T10:00:00Z" },
    { track_id: "4uLU6hMCjMI75M1A2tKUQC", ecoute_le: "jamais" },
    { track_id: "4uLU6hMCjMI75M1A2tKUQC", ecoute_le: "2020-01-02T10:00:00Z", ms_ecoute: -4, passe: "oui" },
  ])
  assertEquals(v, [
    { track_id: "4uLU6hMCjMI75M1A2tKUQC", ecoute_le: "2020-01-01T10:00:00.000Z", ms_ecoute: 12346, passe: false, nom: "T", artiste: "A", album: "B" },
    { track_id: "4uLU6hMCjMI75M1A2tKUQC", ecoute_le: "2020-01-02T10:00:00.000Z", ms_ecoute: null, passe: null, nom: null, artiste: null, album: null },
  ])
})

Deno.test("validerImport : corps refusé", () => {
  assertEquals(validerImport({}), null)
  assertEquals(validerImport(new Array(IMPORT_MAX + 1).fill({})), null)
})

Deno.test("lireArtistes : id, nom et photo de 300 px", () => {
  const artistes = lireArtistes({ artists: [
    { id: "a1", name: " Nekfeu ", images: [{ url: "https://i/640", width: 640 }, { url: "https://i/320", width: 320 }, { url: "https://i/160", width: 160 }] },
    { id: "a2", name: "Sans photo", images: [] },
    null,
    { name: "Sans id" },
  ] })
  assertEquals(artistes, [
    { id: "a1", nom: "Nekfeu", image: "https://i/320" },
    { id: "a2", nom: "Sans photo", image: null },
  ])
  assertEquals(lireArtistes({}), [])
})
