import { describe, expect, it } from 'vitest'
import { groupBlocks } from './groupBlocks'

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
