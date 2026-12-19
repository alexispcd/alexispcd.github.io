import { assertEquals } from "jsr:@std/assert"
import { CONSIGNE, coutDollars, GENRES_IDS, lireClassements, messageLot, MOMENTS_IDS, MOODS_IDS, SCHEMA } from "./classement.ts"

Deno.test("listes fermées : 16 moods, 8 moments, des genres, ids sans doublon", () => {
  assertEquals(MOODS_IDS.length, 16)
  assertEquals(MOMENTS_IDS.length, 8)
  for (const liste of [MOODS_IDS, MOMENTS_IDS, GENRES_IDS]) {
    assertEquals(new Set(liste).size, liste.length)
    for (const id of liste) assertEquals(/^[a-z0-9-]+$/.test(id), true)
  }
})

Deno.test("consigne et schéma reprennent les listes", () => {
  for (const id of [...MOODS_IDS, ...MOMENTS_IDS, ...GENRES_IDS]) assertEquals(CONSIGNE.includes(`- ${id} :`), true)
  const items = SCHEMA.properties.titres.items.properties
  assertEquals(items.moods.items.enum, MOODS_IDS)
  assertEquals(items.genres.items.enum, GENRES_IDS)
})

Deno.test("messageLot : une ligne par titre, sans champ vide", () => {
  const texte = messageLot([
    { id: "a", nom: "Assoces", artistes: ["SCH"], album: "JVLIVS", annee: 2018, bpm: 141.6, volume: -9.2, genres_spotify: ["french hip hop"] },
    { id: "b", nom: "X", artistes: [], album: null, annee: null, bpm: null, volume: null, genres_spotify: [] },
  ])
  const lignes = texte.split("\n")
  assertEquals(lignes[0], "Classe ces 2 morceaux :")
  assertEquals(JSON.parse(lignes[1]), {
    id: "a", titre: "Assoces", artistes: ["SCH"], album: "JVLIVS", annee: 2018, genres_spotify: ["french hip hop"], bpm: 142, volume_db: -9.2,
  })
  assertEquals(JSON.parse(lignes[2]), { id: "b", titre: "X", artistes: [] })
})

Deno.test("lireClassements : valeurs connues, bornées, titres demandés seulement", () => {
  const texte = JSON.stringify({
    titres: [
      { id: "a", energie: 120.4, moods: ["egotrip", "sombre", "egotrip", "inconnu", "rageur", "hype"], moments: ["route"], genres: ["rap-fr"], connu: true, confiance: 0.734 },
      { id: "a", energie: 10, moods: ["chill"], moments: [], genres: ["pop"], connu: false, confiance: 0.1 },
      { id: "z", energie: 10, moods: ["chill"], moments: [], genres: ["pop"], connu: false, confiance: 0.1 },
      { id: "b", energie: 40, moods: ["inconnu"], moments: [], genres: ["pop"], connu: false, confiance: 0.3 },
      { id: "c", energie: -3, moods: ["chill"], moments: ["nuit", "pluie", "maison", "matin"], genres: ["electro"], connu: "oui", confiance: 2 },
    ],
  })
  assertEquals(lireClassements(texte, ["a", "b", "c"]), [
    { track_id: "a", energie: 100, moods: ["egotrip", "sombre", "rageur"], moments: ["route"], genres: ["rap-fr"], confiance: 0.73, connu: true },
    { track_id: "c", energie: 0, moods: ["chill"], moments: ["nuit", "pluie", "maison"], genres: ["electro"], confiance: 1, connu: false },
  ])
  assertEquals(lireClassements("pas du json", ["a"]), [])
  assertEquals(lireClassements("{}", ["a"]), [])
})

Deno.test("coutDollars : Sonnet 5.5 à 2 $ et 10 $ par million", () => {
  assertEquals(coutDollars(1_000_000, 0), 2)
  assertEquals(coutDollars(3000, 2000), 0.026)
})
