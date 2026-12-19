import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  aujourdhuiParis, bornes, cellulesBandeau, decaler, duree, evolution, grilleChaleur, libellePeriode,
  barresTempo, libellePrecedente, lignesGenres, lireStats, nomGenre, memePeriode, periodeCourante, periodesRangee, reperes, serieComplete,
} from './stats.js'

const esp = (s) => s.replace(/\s/g, ' ')

test('aujourdhuiParis : date de Paris, pas UTC', () => {
  assert.equal(aujourdhuiParis(Date.parse('2026-12-31T23:30:00Z')), '2027-01-01')
})

test('periodeCourante et decaler', () => {
  assert.deepEqual(periodeCourante('mois', '2026-12-17'), { type: 'mois', debut: '2026-12-01' })
  assert.deepEqual(periodeCourante('annee', '2026-12-17'), { type: 'annee', debut: '2026-01-01' })
  assert.deepEqual(decaler({ type: 'mois', debut: '2026-12-01' }, 1), { type: 'mois', debut: '2027-01-01' })
  assert.deepEqual(decaler({ type: 'mois', debut: '2026-01-01' }, -1), { type: 'mois', debut: '2025-12-01' })
  assert.deepEqual(decaler({ type: 'annee', debut: '2026-01-01' }, -1), { type: 'annee', debut: '2025-01-01' })
})

test('bornes : entre la première écoute et aujourd\'hui', () => {
  assert.deepEqual(bornes({ type: 'mois', debut: '2026-12-01' }, '2026-12-17', '2026-11-03T10:00:00Z'), { avant: true, apres: false })
  assert.deepEqual(bornes({ type: 'mois', debut: '2026-11-01' }, '2026-12-17', '2026-11-03T10:00:00Z'), { avant: false, apres: true })
  assert.deepEqual(bornes({ type: 'mois', debut: '2026-12-01' }, '2026-12-17', null), { avant: false, apres: false })
})

test('libellés', () => {
  assert.equal(libellePeriode({ type: 'mois', debut: '2026-12-01' }), 'Décembre 2026')
  assert.equal(libellePeriode({ type: 'annee', debut: '2026-01-01' }), '2026')
  assert.equal(libellePeriode({ type: 'tout', debut: null }), 'Depuis le début')
  assert.equal(libellePrecedente({ type: 'mois', debut: '2026-12-01' }), 'nov.')
  assert.equal(libellePrecedente({ type: 'mois', debut: '2026-06-01' }), 'mai')
  assert.equal(libellePrecedente({ type: 'annee', debut: '2026-01-01' }), '2025')
})

test('duree', () => {
  assert.equal(duree(45 * 60000), '45 min')
  assert.equal(duree(192 * 60000), '3 h 12')
  assert.equal(duree(180 * 60000), '3 h')
  assert.equal(duree(38.2 * 3600000), '38 h')
  assert.equal(duree(192 * 60000, { court: true }), '3 h')
})

test('evolution', () => {
  assert.equal(evolution(112, 100), '+12 %')
  assert.equal(evolution(92, 100), '-8 %')
  assert.equal(evolution(10, 0), null)
  assert.equal(evolution(10, null), null)
})

test('serieComplete : jours du mois avec trous et futur', () => {
  const s = serieComplete({ type: 'mois', debut: '2026-02-01' }, [{ cle: '2026-02-03', ms: '600' }], '2026-02-10')
  assert.equal(s.length, 28)
  assert.equal(s[2].valeur, 600)
  assert.equal(s[9].courant, true)
  assert.equal(s[10].futur, true)
})

test('serieComplete : années de la première à aujourd\'hui', () => {
  const s = serieComplete({ type: 'tout', debut: null }, [{ cle: '2024', ms: 1 }], '2026-12-17')
  assert.deepEqual(s.map((p) => p.cle), ['2024', '2025', '2026'])
  assert.equal(reperes(serieComplete({ type: 'mois', debut: '2026-12-01' }, [], '2026-12-17')).filter(Boolean).length, 6)
})

test('grilleChaleur : normalisée sur le maximum', () => {
  const g = grilleChaleur([[1, 8, 2], [7, 23, 4], [9, 1, 5]])
  assert.equal(g[0][8], 0.5)
  assert.equal(g[6][23], 1)
  assert.equal(g.length, 7)
})

test('lireStats et cellulesBandeau', () => {
  const s = lireStats({
    type: 'mois', ecoutes: 1024, ms: '137000000', ms_prec: 122000000, titres: 412, artistes: 90, decouvertes: 67,
    top_titres: [{ id: 'a', nom: 'T', artistes: [{ nom: 'A' }, { nom: 'B' }], ecoutes: 3, ms: '10' }],
  })
  assert.equal(s.topTitres[0].artistes, 'A, B')
  const c = cellulesBandeau(s, { type: 'mois', debut: '2026-12-01' })
  assert.equal(esp(c[0].valeur), '2 283')
  assert.equal(c[0].etiquette, 'Minutes')
  assert.equal(c[0].sous, '+12 % sur nov.')
  assert.equal(esp(c[1].sous), '1 024 écoutes')
  assert.equal(c[2].sous, '16 %')
  assert.equal(lireStats(null), null)
})

test('genres et tempo', () => {
  const s = lireStats({
    type: 'mois', ecoutes: 10, ms: 1000, genres: [{ nom: 'hip hop', ms: 600 }, { nom: 'r&b', ms: 150 }, { x: 1 }], genres_ms: 800,
    tempo: [[40, 1], [90, 3], [140, 5], [230, 1]], tempo_ecoutes: 10, tempo_median: 138,
  })
  assert.equal(nomGenre('r&b'), 'R&b')
  assert.equal(nomGenre('rap-fr'), 'Rap FR')
  assert.equal(nomGenre('soul-jazz'), 'Soul et jazz')
  assert.deepEqual(lignesGenres(s), { lignes: [{ nom: 'Hip hop', pct: 75 }, { nom: 'R&b', pct: 19 }], classee: 80 })
  const t = barresTempo(s)
  assert.equal(t.barres.length, 14)
  assert.deepEqual(t.barres[0], { tranche: 60, n: 1 })
  assert.deepEqual(t.barres.at(-1), { tranche: 190, n: 1 })
  assert.equal(t.median, 138)
  assert.equal(t.connu, 100)
  assert.equal(lignesGenres(lireStats({ type: 'mois' })), null)
  assert.equal(barresTempo(lireStats({ type: 'mois' })), null)
})

test('periodesRangee : mois puis année, jusqu\'à la première écoute, puis Tout', () => {
  const r = periodesRangee('2026-02-10', '2025-11-03T10:00:00Z')
  assert.deepEqual(r.map((x) => x.libelle), ['Février', 'Janvier', '2026', 'Décembre 2025', 'Novembre 2025', '2025', 'Tout'])
  assert.deepEqual(r[2].periode, { type: 'annee', debut: '2026-01-01' })
  assert.deepEqual(periodesRangee('2026-12-18', null).map((x) => x.libelle), ['Décembre', '2026', 'Tout'])
  assert.ok(memePeriode({ type: 'tout', debut: null }, r.at(-1).periode))
  assert.ok(!memePeriode(r[0].periode, r[1].periode))
})
