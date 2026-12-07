import { describe, expect, it } from 'vitest'
import type { PlannerMappable } from './planner'
import { plannerGradeLine } from './plannerGradeLine'

/** 1 km flat, then 1 km at 10 %, a point every 100 m; straight lines from entry `directFrom` on. */
function profile(directFrom = Infinity, ele: (i: number) => number | undefined = climb) {
  const coordinates = Array.from({ length: 21 }, (_, i) => [5 + i / 1000, 45, ele(i), i * 100])
  return {
    tracks: [{ line: { type: 'LineString', coordinates }, climbs: [] }],
    dashed: coordinates.map((_, i) => i >= directFrom && i < 20),
  } as unknown as PlannerMappable
}
const climb = (i: number) => Math.max(0, i - 10) * 10
const word = (grade: number | undefined) =>
  grade === undefined ? 'unknown' : grade > 9 ? 'steep' : grade > 1 ? 'between' : 'flat'

describe('plannerGradeLine (WEB-285)', () => {
  it('colours the line by the smoothed grade, in one piece', () => {
    const { features } = plannerGradeLine(profile(), word)
    expect(features.map((f) => f.properties.color)).toEqual(['flat', 'between', 'steep'])
    for (let i = 1; i < features.length; i++) {
      expect(features[i].geometry.coordinates[0]).toEqual(
        features[i - 1].geometry.coordinates.at(-1)
      )
    }
    expect(features.at(-1)?.geometry.coordinates.at(-1)).toEqual([5.02, 45])
  })

  it('cuts the line where a straight one starts, coloured like the rest', () => {
    const { features } = plannerGradeLine(profile(15), word)
    expect(features.map((f) => [f.properties.color, f.properties.direct])).toEqual([
      ['flat', false],
      ['between', false],
      ['steep', false],
      ['steep', true],
    ])
  })

  it('says unknown where the elevation is', () => {
    const { features } = plannerGradeLine(
      profile(Infinity, () => undefined),
      word
    )
    expect(features.map((f) => f.properties.color)).toEqual(['unknown'])
  })
})
