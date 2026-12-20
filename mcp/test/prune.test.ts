import { describe, expect, it } from 'vitest'
import { drop, pick, project, shape } from '../src/tools/prune.js'

const sample = {
  id: 'r',
  thumbnailUrl: 'x',
  groups: [{ id: 'g1', thumbnailUrl: 'y', leader: null, media: { assets: [1], name: 'm' } }],
  tracks: [{ line: { c: [1] }, climbs: [{ id: 'c', parts: [1], length: 3 }] }],
}

describe('prune', () => {
  it('drops a key at any depth with **', () => {
    const out = drop(sample, ['**.thumbnailUrl', '**.line', '**.media.assets'])
    expect(out).toEqual({
      id: 'r',
      groups: [{ id: 'g1', leader: null, media: { name: 'm' } }],
      tracks: [{ climbs: [{ id: 'c', parts: [1], length: 3 }] }],
    })
  })

  it('drops through an array with a[].b, and ignores a missing path', () => {
    const out = drop(sample, ['tracks[].climbs[].parts', 'nothing[].here'])
    expect((out.tracks[0] as { climbs: unknown[] }).climbs).toEqual([{ id: 'c', length: 3 }])
  })

  it('does not mutate its input', () => {
    drop(sample, ['**.thumbnailUrl'])
    expect(sample.thumbnailUrl).toBe('x')
  })

  it('projects a list of paths, arrays included', () => {
    expect(project(sample, ['id', 'tracks[].climbs'])).toEqual({
      id: 'r',
      tracks: [{ climbs: [{ id: 'c', parts: [1], length: 3 }] }],
    })
  })

  it('refuses ** in keep', () => {
    expect(() => project(sample, ['**.id'])).toThrow()
  })

  it('applies keep first, then drop', () => {
    expect(shape(sample, { keep: ['tracks[].climbs'], drop: ['**.parts'] })).toEqual({
      tracks: [{ climbs: [{ id: 'c', length: 3 }] }],
    })
  })
})

describe('pick', () => {
  const trip = {
    stages: [
      { id: 's1', route: { slug: 'a', name: 'A', media: { big: 1 }, team: {} } },
      { id: 's2' },
      { id: 's3', route: null },
    ],
  }

  it('narrows an object at the end of a path through an array, and ignores the missing ones', () => {
    expect(pick(trip, { 'stages[].route': ['slug', 'name'] })).toEqual({
      stages: [
        { id: 's1', route: { slug: 'a', name: 'A' } },
        { id: 's2' },
        { id: 's3', route: null },
      ],
    })
    expect(trip.stages[0]!.route).toHaveProperty('media')
  })

  it('goes between keep and drop in shape()', () => {
    const out = shape(trip, {
      keep: null,
      pick: { 'stages[].route': ['slug', 'name'] },
      drop: ['stages[].route.name'],
    })
    expect((out as typeof trip).stages[0]!.route).toEqual({ slug: 'a' })
  })
})
