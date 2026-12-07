import { describe, expect, it } from 'vitest'
import type { TrackDto } from '@/api/dto'
import { createGradientLineFeatures, elevationsInWindow } from './mapUtils'

const FLAT = '#flat'
const GRADE = { slopeColor: () => FLAT }

function track(n: number, lon0: number): TrackDto {
  return {
    line: {
      type: 'LineString',
      coordinates: Array.from({ length: n }, (_, i) => [lon0 + i * 0.001, 45, 100, i * 100]),
    },
    climbs: [],
  }
}

describe('createGradientLineFeatures', () => {
  it('is empty without track', () => {
    expect(createGradientLineFeatures([], undefined, GRADE).features).toEqual([])
  })

  it('reads the real grade of every segment, descents included, whatever the climbs say', () => {
    const seen: (number | undefined)[] = []
    // 6 % up over 1 km, then 4 % down over 1 km, with no climb detected
    const coordinates = Array.from({ length: 21 }, (_, i) => [
      2 + i * 0.001,
      45,
      i <= 10 ? 100 + i * 6 : 160 - (i - 10) * 4,
      i * 100,
    ])
    createGradientLineFeatures(
      [{ line: { type: 'LineString', coordinates }, climbs: [] }],
      undefined,
      {
        slopeColor: (grade) => {
          seen.push(grade)
          return FLAT
        },
      }
    )
    expect(Math.max(...(seen as number[]))).toBeCloseTo(6)
    expect(Math.min(...(seen as number[]))).toBeCloseTo(-4)
  })

  it('keeps one line on the flat when no colour is given', () => {
    const { features } = createGradientLineFeatures([track(4, 2)], undefined, GRADE)
    expect(features).toHaveLength(1)
    expect(features[0].properties?.color).toBe(FLAT)
    expect(features[0].geometry.coordinates).toHaveLength(4)
  })

  it('cuts at each change of colour, the cut point closing one piece and opening the next', () => {
    const colors = ['red', 'red', 'blue', 'blue', 'blue']
    const { features } = createGradientLineFeatures([track(5, 2)], (_, i) => colors[i], GRADE)
    expect(features.map((f) => f.properties?.color)).toEqual(['red', 'blue'])
    // point 2 changes the colour: it ends the red piece and starts the blue one
    expect(features[0].geometry.coordinates.map((c) => c[0])).toEqual([2, 2.001, 2.002])
    expect(features[1].geometry.coordinates.map((c) => c[0])).toEqual([2.002, 2.003, 2.004])
  })

  it('hands the track and point index of the colour, one piece per track', () => {
    const seen: [number, number][] = []
    const { features } = createGradientLineFeatures(
      [track(3, 2), track(2, 3)],
      (j, i) => {
        seen.push([j, i])
        return j === 0 ? 'green' : 'orange'
      },
      GRADE
    )
    expect(seen).toEqual([
      [0, 0],
      [0, 0],
      [0, 1],
      [0, 2],
      [1, 0],
      [1, 1],
    ])
    expect(features.map((f) => f.properties?.color)).toEqual(['green', 'orange'])
  })

  it('keeps the grade where the colour gives none', () => {
    const colors = ['teal', undefined, undefined, 'teal', 'teal']
    const { features } = createGradientLineFeatures([track(5, 2)], (_, i) => colors[i], GRADE)
    expect(features.map((f) => f.properties?.color)).toEqual(['teal', FLAT, 'teal'])
  })

  it('colours the grade with the palette it is given, in place of the legacy ramp', () => {
    const { features } = createGradientLineFeatures([track(3, 2)], undefined, {
      slopeColor: () => '#123456',
    })
    expect(features.map((f) => f.properties?.color)).toEqual(['#123456'])
  })

  it('marks the dashed pieces, a change of dash cutting the line like a change of colour', () => {
    const { features } = createGradientLineFeatures([track(5, 2)], () => 'teal', {
      ...GRADE,
      dashedAt: (_, i) => i >= 2,
    })
    expect(features.map((f) => f.properties)).toEqual([
      { color: 'teal', dashed: false },
      { color: 'teal', dashed: true },
    ])
  })

  it('adds no `dashed` property when nobody asks for it', () => {
    const { features } = createGradientLineFeatures([track(3, 2)], () => 'teal', GRADE)
    expect(features[0].properties).toEqual({ color: 'teal' })
  })
})

describe('elevationsInWindow', () => {
  const xs = [0, 100, 200, 300, 400]
  const ys = [10, 50, 20, 80, 30]

  it('keeps the whole profile without a window', () => {
    expect(elevationsInWindow(xs, ys, null)).toEqual(ys)
  })

  it('keeps the points in the window and the nearest one on each side', () => {
    // 150…250 shows the segments 100→200 and 200→300: the 80 m at 300 bounds the line too
    expect(elevationsInWindow(xs, ys, { min: 150, max: 250 })).toEqual([50, 20, 80])
  })

  it('keeps the edge points when the window reaches past the route', () => {
    expect(elevationsInWindow(xs, ys, { min: -50, max: 50 })).toEqual([10, 50])
    expect(elevationsInWindow(xs, ys, { min: 350, max: 500 })).toEqual([80, 30])
  })
})
