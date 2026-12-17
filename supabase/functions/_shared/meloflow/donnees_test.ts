import { assertEquals } from "jsr:@std/assert"
import {
  descriptionPlaylist, idPlaylist, IMPORT_MAX, isrcValide, lireArtisteMB, lireArtistes, lireBpmDeezer, lireGenresMB, lirePageLikes, lireRecentes, lireTitres, nomPlaylist,
  lireVolumeDeezer, nomPlaylistMood, PLAYLIST_MAX, titreDepuisSpotify, validerImport, validerPlaylist, validerPlaylistMood,
} from "./donnees.ts"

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
    { id: "a1", name: " Nekfeu ", genres: ["French Hip Hop", "rap", "rap", 3], images: [{ url: "https://i/640", width: 640 }, { url: "https://i/320", width: 320 }, { url: "https://i/160", width: 160 }] },
    { id: "a2", name: "Sans photo", images: [] },
    null,
    { name: "Sans id" },
  ] })
  assertEquals(artistes, [
    { id: "a1", nom: "Nekfeu", image: "https://i/320", genres: ["french hip hop", "rap"] },
    { id: "a2", nom: "Sans photo", image: null, genres: [] },
  ])
  assertEquals(lireArtistes({}), [])
})

const ID = "4uLU6hMCjMI75M1A2tKUQC"
const ID2 = "0VjIjW4GlUZAMYd2vXMi3b"

Deno.test("validerPlaylist : demande valide, réglages et pochettes filtrés", () => {
  assertEquals(validerPlaylist({
    mois: "2026-11-01",
    titres: [ID, ID2],
    pochettes: ["https://i.scdn.co/image/ab67616d00001e02ff", "https://evil/x", 3],
    reglages: { mode: "signature", ordre: "vecu", taille: 30, maxArtiste: true, sansPrecedente: false, autre: 1 },
    image: "QUJD",
  }), {
    mois: "2026-11-01",
    titres: [ID, ID2],
    pochettes: ["https://i.scdn.co/image/ab67616d00001e02ff"],
    reglages: { mode: "signature", ordre: "vecu", taille: 30, maxArtiste: true, sansPrecedente: false },
    image: "QUJD",
  })
})

Deno.test("validerPlaylist : refus", () => {
  assertEquals(validerPlaylist({ mois: "2026-11-02", titres: [ID] }), null)
  assertEquals(validerPlaylist({ mois: "2026-11-01", titres: [] }), null)
  assertEquals(validerPlaylist({ mois: "2026-11-01", titres: [ID, "mauvais"] }), null)
  assertEquals(validerPlaylist({ mois: "2026-11-01", titres: [ID, ID] }), null)
  assertEquals(validerPlaylist({ mois: "2026-11-01", titres: Array(PLAYLIST_MAX + 1).fill(0).map((_, i) => `${ID.slice(0, 19)}${String(i).padStart(3, "0")}`) }), null)
})

Deno.test("validerPlaylist : image illisible ignorée", () => {
  assertEquals(validerPlaylist({ mois: "2026-11-01", titres: [ID], image: "pas du base64 !" })?.image, null)
})

Deno.test("textes et id de la playlist", () => {
  assertEquals(nomPlaylist("2026-08-01"), "Meloflow · Août 2026")
  assertEquals(descriptionPlaylist({ mode: "plus" }), "Créée par Meloflow : les plus écoutés du mois.")
  assertEquals(descriptionPlaylist({}), "Créée par Meloflow : la signature du mois.")
  assertEquals(idPlaylist({ id: ID }), ID)
  assertEquals(idPlaylist({ id: "x" }), null)
  assertEquals(idPlaylist(null), null)
})

Deno.test("isrcValide : 12 caractères, en majuscules", () => {
  assertEquals(isrcValide("frdcv2200640"), "FRDCV2200640")
  assertEquals(isrcValide("FRDCV220064"), null)
  assertEquals(isrcValide(null), null)
})

Deno.test("lireBpmDeezer : 0 ou absent donne null, arrondi au dixième", () => {
  assertEquals(lireBpmDeezer({ bpm: 144.05 }), 144.1)
  assertEquals(lireBpmDeezer({ bpm: 0 }), null)
  assertEquals(lireBpmDeezer({ error: { code: 800 } }), null)
  assertEquals(lireBpmDeezer(null), null)
})

const MB_ID = "5f1adfe1-4d07-4141-b181-79e5d379d539"

Deno.test("lireArtisteMB : le crédit dont le nom correspond, sans deviner", () => {
  const brut = { recordings: [
    { "artist-credit": [] },
    { "artist-credit": [
      { name: "Damso", artist: { id: "11111111-1111-1111-1111-111111111111", name: "Damso" } },
      { name: "Hamza", artist: { id: MB_ID, name: "HAMZA" } },
    ] },
  ] }
  assertEquals(lireArtisteMB(brut, "Hamza"), MB_ID)
  assertEquals(lireArtisteMB({ recordings: [{ "artist-credit": [{ name: "Bigflo & Oli", artist: { id: MB_ID } }] }] }, "Bigflo & Oli"), MB_ID)
  assertEquals(lireArtisteMB(brut, "Orelsan"), null)
  assertEquals(lireArtisteMB({ error: "Not Found" }, "Hamza"), null)
})

Deno.test("lireGenresMB : les plus votés d'abord, 6 au plus", () => {
  assertEquals(lireGenresMB({ genres: [
    { name: "trap", count: 2 }, { name: "Hip Hop", count: 3 }, { name: "pop rap", count: 2 }, { nom: "x" },
  ] }), ["hip hop", "pop rap", "trap"])
  assertEquals(lireGenresMB({}), [])
})

Deno.test("validerPlaylist : ordre tempo et genres gardés", () => {
  const d = validerPlaylist({ mois: "2026-11-01", titres: [ID], reglages: { ordre: "tempo", genres: ["hip hop", 4, ""] } })
  assertEquals(d?.reglages, { ordre: "tempo", genres: ["hip hop"] })
})

Deno.test("lireVolumeDeezer : gain arrondi, absent ou nul donne null", () => {
  assertEquals(lireVolumeDeezer({ gain: -9.47 }), -9.5)
  assertEquals(lireVolumeDeezer({ gain: 0 }), null)
  assertEquals(lireVolumeDeezer({ bpm: 120 }), null)
  assertEquals(lireVolumeDeezer({ gain: -99 }), null)
  assertEquals(lireVolumeDeezer(null), null)
})

Deno.test("validerPlaylistMood : mood connu, titres valides, réglages nettoyés", () => {
  const id = "4uLU6hMCjMI75M1A2tKUQC"
  const d = validerPlaylistMood({
    mood: "energique",
    titres: [id],
    reglages: { energie: [50, 75], source: "likes", taille: 40, ordre: "montee", genres: ["drill"], pirate: 1 },
  })
  assertEquals(d?.mood, "energique")
  assertEquals(d?.titres, [id])
  assertEquals(d?.reglages, { energie: [50, 75], source: "likes", taille: 40, ordre: "montee", genres: ["drill"] })
  assertEquals(validerPlaylistMood({ mood: "joie", titres: [id] }), null)
  assertEquals(validerPlaylistMood({ mood: "calme", titres: [] }), null)
  assertEquals(validerPlaylistMood({ mood: "calme", titres: [id], reglages: { energie: [80, 20] } })?.reglages, {})
  assertEquals(nomPlaylistMood("afond"), "Meloflow · À fond")
})
