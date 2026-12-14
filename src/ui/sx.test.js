// Tests du traducteur de sx (node:test, sans dépendance).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { traduireSx, themeDe, couleur, fusionner } from './sx.js'

const clair = themeDe('light')
const sombre = themeDe('dark')

test('traduireSx : rien donne undefined', () => {
  assert.equal(traduireSx(undefined, clair), undefined)
  assert.equal(traduireSx(null, clair), undefined)
  assert.equal(traduireSx(false, clair), undefined)
})

test('traduireSx : raccourcis et espacements en multiples de 8', () => {
  assert.deepEqual(traduireSx({ p: 2, mx: -1, gap: 1.5, mt: '12px' }, clair), {
    padding: '16px',
    marginLeft: '-8px',
    marginRight: '-8px',
    gap: '12px',
    marginTop: '12px',
  })
  assert.deepEqual(traduireSx({ py: 0 }, clair), { paddingTop: '0px', paddingBottom: '0px' })
})

test('traduireSx : couleurs par jeton et par alias', () => {
  assert.deepEqual(traduireSx({ color: 'muted', bgcolor: 'chip', borderColor: 'divider' }, clair), {
    color: 'var(--muted)',
    backgroundColor: 'var(--chip)',
    borderColor: 'var(--line)',
  })
  assert.deepEqual(traduireSx({ color: 'text.secondary', outlineColor: 'primary.main' }, clair), {
    color: 'var(--muted)',
    outlineColor: 'var(--ink)',
  })
  assert.equal(traduireSx({ bgcolor: 'background.default' }, clair).backgroundColor, 'var(--bg)')
})

test('traduireSx : couleur inconnue ou écrite en dur gardée telle quelle', () => {
  assert.deepEqual(traduireSx({ color: '#ff6b6b', bgcolor: 'transparent', borderColor: 'primary' }, clair), {
    color: '#ff6b6b',
    backgroundColor: 'transparent',
    borderColor: 'primary',
  })
})

test('traduireSx : text.disabled dépend du mode', () => {
  assert.equal(traduireSx({ color: 'text.disabled' }, clair).color, 'rgba(0, 0, 0, 0.38)')
  assert.equal(traduireSx({ color: 'text.disabled' }, sombre).color, 'rgba(255, 255, 255, 0.5)')
})

test('traduireSx : rayon, bordure, taille, ombre', () => {
  assert.deepEqual(traduireSx({ borderRadius: 1, border: 1, width: 1, height: 0.5, maxWidth: 360, boxShadow: 2 }, clair), {
    borderRadius: '12px',
    border: '1px solid',
    width: '100%',
    height: '50%',
    maxWidth: 360,
    boxShadow: 'none',
  })
  assert.deepEqual(traduireSx({ borderRadius: '24px', width: 0 }, clair), { borderRadius: '24px', width: 0 })
})

test('traduireSx : nombres hors espacements laissés à Emotion', () => {
  assert.deepEqual(traduireSx({ top: 8, fontSize: 16, lineHeight: 1.3, flex: 1, opacity: 0.5 }, clair), {
    top: 8,
    fontSize: 16,
    lineHeight: 1.3,
    flex: 1,
    opacity: 0.5,
  })
})

test('traduireSx : sélecteurs et @media traduits aussi', () => {
  assert.deepEqual(traduireSx({ '&:active': { bgcolor: 'chip', p: 1 }, '@media (min-width: 10px)': { color: 'ink' } }, clair), {
    '&:active': { backgroundColor: 'var(--chip)', padding: '8px' },
    '@media (min-width: 10px)': { color: 'var(--ink)' },
  })
})

test('traduireSx : valeurs et sx en fonction du thème', () => {
  const sx = { bgcolor: (t) => (t.palette.mode === 'dark' ? t.palette.chip : t.palette.background.paper) }
  assert.equal(traduireSx(sx, clair).backgroundColor, 'var(--surface)')
  assert.equal(traduireSx(sx, sombre).backgroundColor, 'var(--chip)')
  assert.deepEqual(traduireSx((t) => ({ color: t.palette.divider }), clair), { color: 'var(--line)' })
})

test('traduireSx : valeurs nulles retirées, tableau fusionné dans l\'ordre', () => {
  assert.deepEqual(traduireSx({ color: undefined, mt: null, p: 1 }, clair), { padding: '8px' })
  assert.deepEqual(traduireSx([{ p: 1, '&:hover': { color: 'ink' } }, false, { p: 2, '&:hover': { bgcolor: 'chip' } }], clair), {
    padding: '16px',
    '&:hover': { color: 'var(--ink)', backgroundColor: 'var(--chip)' },
  })
})

test('couleur : chaînes seulement', () => {
  assert.equal(couleur('ink', clair), 'var(--ink)')
  assert.equal(couleur(undefined, clair), undefined)
})

test('fusionner : profonde, le second l\'emporte', () => {
  assert.deepEqual(fusionner({ a: 1, b: { c: 1, d: 1 } }, { b: { d: 2 }, e: 3 }), { a: 1, b: { c: 1, d: 2 }, e: 3 })
})
