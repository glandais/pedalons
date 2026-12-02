import { describe, expect, it } from 'vitest'
import { deriveSources, sameAsSources, sameTarget } from './rideRouteSources'

const label = (i: number) => `Groupe ${'ABCDEF'[i]}`
const routes = new Map([['r-d', { distance: 42000 }]])
const groups = [
  { routeSlug: 'r-d' },
  { routeSlug: 'r-b' },
  { routeSlug: 'r-b' },
  { routeSlug: 'r-d' },
  { routeSlug: undefined },
]

describe('sameAsSources', () => {
  it('offers the other routes only, groups named together, for a block target', () => {
    const out = sameAsSources(groups, { indices: [1, 2] }, routes, label, 'fr')
    expect(out.map((s) => [s.key, s.routeSlug, s.label])).toEqual([
      ['0', 'r-d', 'Groupe A et Groupe D'],
    ])
    expect(out[0].distanceM).toBe(42000)
  })

  it('matches the single-group behaviour', () => {
    const out = sameAsSources(groups, { indices: [4] }, routes, label, 'fr')
    expect(out.map((s) => [s.key, s.label])).toEqual([
      ['0', 'Groupe A et Groupe D'],
      ['1', 'Groupe B et Groupe C'],
    ])
  })
})

describe('deriveSources', () => {
  it('has one source per route and leaves out the target', () => {
    expect(deriveSources(groups, { indices: [1, 2] }, routes, label).map((s) => s.key)).toEqual([
      '0',
    ])
    expect(deriveSources(groups, { indices: [2] }, routes, label).map((s) => s.key)).toEqual([
      '0',
      '1',
    ])
  })
})

describe('sameTarget', () => {
  it('compares indices', () => {
    expect(sameTarget({ indices: [1, 2] }, { indices: [1, 2] })).toBe(true)
    expect(sameTarget({ indices: [1] }, { indices: [1, 2] })).toBe(false)
  })
})
