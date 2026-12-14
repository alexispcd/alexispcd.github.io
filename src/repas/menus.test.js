import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  ajouterJours, cle, clesDe, indexer, joursGrille, libelleJour, libres, momentCourant, moinsUnePart, ouvertAuPlacement, piedPlacement, plusUnePart,
  placementsDe, planEchange, prochainRepas, proposer, quand, sortirDesLots, resumeRepas, ligneDePart, titreRetrait, phraseDehors,
} from './menus.js'

const auj = '2026-12-07'

test('jours de la grille : 3 passés, aujourd’hui, 14 à venir', () => {
  const jours = joursGrille(auj)
  assert.equal(jours.length, 18)
  assert.equal(jours[0], '2026-12-04')
  assert.equal(jours[3], auj)
  assert.equal(jours.at(-1), '2026-12-21')
  assert.equal(ajouterJours('2026-12-31', 1), '2027-01-01')
  assert.equal(libelleJour(auj), 'Lun 7')
})

test('repas courant selon l’heure', () => {
  assert.equal(momentCourant(auj, 9), '2026-12-07|lunch')
  assert.equal(momentCourant(auj, 14), '2026-12-07|dinner')
  assert.equal(momentCourant(auj, 22), '2026-12-08|lunch')
})

test('places libres', () => {
  assert.equal(libres(undefined), 2)
  assert.equal(libres({ places: 3, parts: [{ portions: 1 }] }), 2)
  assert.equal(libres({ places: 2, parts: [{ portions: 3 }] }), 0)
  assert.equal(libres({ places: 2, eaten_out: true, parts: [] }), 0)
})

test('prochain repas et libellés', () => {
  const cles = clesDe(joursGrille(auj))
  const index = indexer([
    { day: '2026-12-06', moment: 'dinner', parts: [{ portions: 2 }] },
    { day: '2026-12-08', moment: 'dinner', parts: [{ portions: 2 }] },
  ])
  const p = prochainRepas(index, cles, cle(auj, 'lunch'))
  assert.equal(p, '2026-12-08|dinner')
  assert.equal(quand(p, auj), 'Demain soir')
  assert.equal(quand('2026-12-07|lunch', auj), 'Ce midi')
  assert.equal(quand('2026-12-09|dinner', auj), 'Mer 9 soir')
  assert.equal(prochainRepas({}, cles, cle(auj, 'lunch')), null)
})

test('proposition de répartition', () => {
  const cles = clesDe(joursGrille(auj))
  const index = indexer([{ day: auj, moment: 'dinner', places: 2, parts: [{ portions: 1 }] }])
  const premier = cle(auj, 'lunch')
  assert.deepEqual(proposer(index, cles, 4, premier, premier), { '2026-12-07|lunch': 2, '2026-12-07|dinner': 1, '2026-12-08|lunch': 1 })
  // Jamais avant aujourd'hui, même depuis un jour passé.
  assert.deepEqual(proposer({}, cles, 1, '2026-12-05|lunch', premier), { '2026-12-07|lunch': 1 })
  assert.deepEqual(placementsDe({ '2026-12-08|lunch': 1, '2026-12-07|dinner': 2 }, cles), [
    { day: '2026-12-07', moment: 'dinner', portions: 2 },
    { day: '2026-12-08', moment: 'lunch', portions: 1 },
  ])
})

test('ligne sous la mini-grille', () => {
  assert.equal(piedPlacement({ total: 4, placees: 4, source: 'freezer' }), '4 parts placées sur 4')
  assert.equal(piedPlacement({ total: 4, placees: 3, source: 'freezer' }), '3 parts placées sur 4, la dernière reste au congélateur')
  assert.equal(piedPlacement({ total: 5, placees: 1, source: 'freezer' }), '1 part placée sur 5, les 4 autres restent au congélateur')
  assert.equal(piedPlacement({ placees: 4, source: 'direct' }), '4 parts placées')
  assert.equal(piedPlacement({ placees: 0, source: 'direct' }), 'Aucune part placée')
})

test('sortie du congélateur, lots les plus anciens d’abord', () => {
  const lots = [
    { id: 'b', dish_id: 'p', portions: 2, frozen_on: '2026-11-01' },
    { id: 'a', dish_id: 'p', portions: 1, frozen_on: '2026-10-01' },
    { id: 'x', dish_id: 'q', portions: 3, frozen_on: '2026-09-01' },
  ]
  assert.deepEqual(sortirDesLots(lots, 'p', 2), [
    { id: 'b', dish_id: 'p', portions: 1, frozen_on: '2026-11-01' },
    { id: 'x', dish_id: 'q', portions: 3, frozen_on: '2026-09-01' },
  ])
})

test('échange de deux repas sans conflit d’unicité', () => {
  const a = [{ id: 'a1', dish_id: 'p', source: 'cooked', portions: 2 }, { id: 'a2', dish_id: 'q', source: 'cooked', portions: 1 }]
  const b = [{ id: 'b1', dish_id: 'p', source: 'cooked', portions: 1 }, { id: 'b2', dish_id: 'p', source: 'freezer', portions: 1 }]
  assert.deepEqual(planEchange(a, b), {
    versB: ['a2'], versA: ['b2'], communs: [{ idA: 'a1', idB: 'b1', partsA: 2, partsB: 1 }],
  })
})

test('placement dans la grille', () => {
  const index = indexer([{ day: '2026-12-09', moment: 'lunch', places: 2, parts: [{ portions: 2 }] }, { day: '2026-12-09', moment: 'dinner', places: 3, parts: [{ portions: 1 }] }])
  const cles = clesDe(['2026-12-09', '2026-12-10'])
  assert.equal(ouvertAuPlacement(index, cles, '2026-12-09|lunch', '2026-12-09|lunch'), false)
  assert.equal(ouvertAuPlacement(index, cles, '2026-12-09|dinner', '2026-12-09|lunch'), true)
  assert.equal(ouvertAuPlacement(index, cles, '2026-12-09|dinner', '2026-12-10|lunch'), false)
  let a = plusUnePart({}, index, '2026-12-09|dinner')
  a = plusUnePart(a, index, '2026-12-09|dinner')
  assert.deepEqual(plusUnePart(a, index, '2026-12-09|dinner'), a)
  assert.deepEqual(plusUnePart(a, index, '2026-12-10|lunch', 2), a)
  assert.deepEqual(plusUnePart(a, index, '2026-12-10|lunch'), { '2026-12-09|dinner': 2, '2026-12-10|lunch': 1 })
  assert.deepEqual(moinsUnePart(moinsUnePart(a, '2026-12-09|dinner'), '2026-12-09|dinner'), {})
})

test('feuille d’un repas : résumé, sous-ligne, retrait et dehors', () => {
  const cuisinee = { nom: 'Dahl', portions: 4, source: 'cooked' }
  const congelee = { nom: 'Lasagnes', portions: 1, source: 'freezer' }
  assert.equal(resumeRepas({ places: 2, parts: [cuisinee] }), '4 parts pour 2 personnes')
  assert.equal(resumeRepas({ places: 1, parts: [congelee] }), '1 part pour 1 personne')
  assert.equal(resumeRepas({ parts: [congelee] }), '1 part pour 2 personnes')
  assert.equal(ligneDePart(cuisinee), '4 parts')
  assert.equal(ligneDePart(congelee), '1 part du congélateur')
  assert.equal(titreRetrait(congelee), 'Supprimer Lasagnes : que devient sa part du congélateur ?')
  assert.equal(titreRetrait({ ...congelee, portions: 3 }), 'Supprimer Lasagnes : que deviennent ses 3 parts du congélateur ?')
  assert.equal(phraseDehors([cuisinee]), 'Le plat prévu sera retiré de ce repas.')
  assert.equal(phraseDehors([congelee]), 'Le plat prévu sera retiré de ce repas. Ses parts retournent au congélateur.')
  assert.equal(
    phraseDehors([cuisinee, congelee]),
    'Les 2 plats prévus seront retirés de ce repas. Les parts du congélateur y retournent.',
  )
})
