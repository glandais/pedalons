import { describe, expect, it } from 'vitest'
import { groupBlocks, moveGroup } from './groupBlocks'

const g = (routeSlug?: string) => ({ routeSlug })

describe('groupBlocks', () => {
  it('gives a lone group without a route a block', () => {
    expect(groupBlocks([g()])).toEqual([{ key: 'none:0', indices: [0] }])
  })

  it('joins groups on the same route, in the order of the first one', () => {
    expect(groupBlocks([g('r1'), g(), g('r1'), g('r2'), g()])).toEqual([
      { key: 'route:r1', routeSlug: 'r1', indices: [0, 2] },
      { key: 'none:1', indices: [1] },
      { key: 'route:r2', routeSlug: 'r2', indices: [3] },
      { key: 'none:4', indices: [4] },
    ])
  })

  it('puts three groups on one route in one block', () => {
    expect(groupBlocks([g('r'), g('r'), g('r')])).toEqual([
      { key: 'route:r', routeSlug: 'r', indices: [0, 1, 2] },
    ])
  })

  it('reads an empty slug as no route', () => {
    expect(groupBlocks([g(''), g('')]).map((b) => b.indices)).toEqual([[0], [1]])
  })

  it('has unique keys', () => {
    const keys = groupBlocks([g('a'), g(), g('a'), g(), g('b')]).map((b) => b.key)
    expect(new Set(keys).size).toBe(keys.length)
  })
})

describe('moveGroup (WEB-265)', () => {
  const names = (groups: Array<{ routeSlug?: string; name: string }> | null) =>
    groups?.map((x) => x.name)
  const n = (name: string, routeSlug?: string) => ({ name, routeSlug })

  it('takes a group without a route above a block of two groups', () => {
    const groups = [n('A', 'r1'), n('C', 'r1'), n('B')]
    expect(names(moveGroup(groups, 2, 'up'))).toEqual(['B', 'A', 'C'])
  })

  it('takes a first group of a block across the block above, with its block', () => {
    const groups = [n('A', 'r1'), n('C', 'r1'), n('B', 'r2'), n('D', 'r2')]
    expect(names(moveGroup(groups, 2, 'up'))).toEqual(['B', 'D', 'A', 'C'])
  })

  it('takes a last group of a block across the block below', () => {
    const groups = [n('A', 'r1'), n('C', 'r1'), n('B')]
    expect(names(moveGroup(groups, 1, 'down'))).toEqual(['B', 'A', 'C'])
  })

  it('swaps inside a block first', () => {
    const groups = [n('A', 'r1'), n('C', 'r1'), n('B')]
    expect(names(moveGroup(groups, 1, 'up'))).toEqual(['C', 'A', 'B'])
    expect(names(moveGroup(groups, 0, 'down'))).toEqual(['C', 'A', 'B'])
  })

  it('has nowhere to go at the ends', () => {
    const groups = [n('A', 'r1'), n('C', 'r1'), n('B')]
    expect(moveGroup(groups, 0, 'up')).toBeNull()
    expect(moveGroup(groups, 2, 'down')).toBeNull()
  })

  it('moves a lone group by one block', () => {
    expect(names(moveGroup([n('A'), n('B'), n('C')], 0, 'down'))).toEqual(['B', 'A', 'C'])
  })
})
