import { describe, expect, it } from 'vitest'
import { mapTraces } from './mapTraces'

const items = [
  { id: 'a', name: 'A', routeSlug: 'one' },
  { id: 'b', name: 'B', routeSlug: 'two' },
]

describe('mapTraces (WEB-329)', () => {
  it("gives a child its item's index", () => {
    const traces = mapTraces(
      items,
      new Map([
        ['c1', 'a'],
        ['c2', 'b'],
      ])
    )
    expect(traces.indexByChildId.get('c1')).toBe(0)
    expect(traces.indexByChildId.get('c2')).toBe(1)
  })

  it('gives no index to a child without an item', () => {
    const traces = mapTraces(items, new Map([['c1', 'missing']]))
    expect(traces.indexByChildId.has('c1')).toBe(false)
    expect(traces.indexByChildId.has('c2')).toBe(false)
  })

  it('gives two children on the same item the same index', () => {
    const traces = mapTraces(
      items,
      new Map([
        ['c1', 'b'],
        ['c2', 'b'],
      ])
    )
    expect(traces.indexByChildId.get('c1')).toBe(1)
    expect(traces.indexByChildId.get('c2')).toBe(1)
  })
})
