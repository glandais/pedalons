import { describe, expect, it } from 'vitest'
import { TOOLS } from '../src/generated/tools.js'
import { applyCarry, wallTime } from '../src/tools/carry.js'

describe('wallTime', () => {
  it.each([
    ['winter, UTC+1', '2026-12-20T08:00:00Z', 'Europe/Paris', '2026-12-20T09:00:00'],
    ['summer, UTC+2', '2026-07-01T07:00:00Z', 'Europe/Paris', '2026-07-01T09:00:00'],
    [
      'just before the spring change',
      '2026-03-29T00:30:00Z',
      'Europe/Paris',
      '2026-03-29T01:30:00',
    ],
    ['just after the spring change', '2026-03-29T01:30:00Z', 'Europe/Paris', '2026-03-29T03:30:00'],
    [
      'the autumn change, first pass',
      '2026-10-25T00:30:00Z',
      'Europe/Paris',
      '2026-10-25T02:30:00',
    ],
    [
      'the autumn change, second pass',
      '2026-10-25T01:30:00Z',
      'Europe/Paris',
      '2026-10-25T02:30:00',
    ],
    ['midnight is 00, never 24', '2026-12-19T23:00:00Z', 'Europe/Paris', '2026-12-20T00:00:00'],
    ['another zone and a day over', '2026-12-20T20:00:00Z', 'Asia/Tokyo', '2026-12-21T05:00:00'],
    ['fractional seconds', '2026-12-20T08:00:00.123Z', 'Europe/Paris', '2026-12-20T09:00:00'],
    [
      'an offset in the instant',
      '2026-12-20T09:00:00+01:00',
      'Europe/Paris',
      '2026-12-20T09:00:00',
    ],
  ])('%s', (_label, instant, zone, expected) => {
    expect(wallTime(instant, zone)).toBe(expected)
  })

  it('gives nothing for what it cannot read', () => {
    expect(wallTime('tomorrow', 'Europe/Paris')).toBeUndefined()
    expect(wallTime('2026-12-20T08:00:00Z', 'Mars/Base')).toBeUndefined()
    expect(wallTime('2026-12-20T08:00:00Z', undefined)).toBeUndefined()
    expect(wallTime(undefined, 'Europe/Paris')).toBeUndefined()
  })
})

describe('applyCarry', () => {
  const carry = TOOLS.find((t) => t.name === 'update_ride')!.carry!
  const current = {
    version: 4,
    timezone: 'Europe/Paris',
    publishAt: '2026-12-20T08:00:00Z',
    startPlace: { id: 'p1' },
    media: { assets: { images: [], attachments: [] } },
    groups: [{ id: 'g1', leader: { id: 'u1' }, averageSpeed: 25 }],
  }

  it('does not change the arguments it is given', () => {
    const args = { status: 'DRAFT', media: { markdown: 'x' }, groups: [{ id: 'g1', name: 'A' }] }
    const copy = structuredClone(args)
    applyCarry(carry, args, current)
    expect(args).toEqual(copy)
  })

  it('leaves out what the read does not have, and null is a value of the call', () => {
    const out = applyCarry(
      carry,
      {
        status: 'DRAFT',
        startPlaceId: null,
        media: { markdown: 'x' },
        groups: [{ id: 'zz', name: 'A' }],
      },
      { ...current, publishAt: null, endPlace: null }
    )
    expect(out.startPlaceId).toBeNull()
    expect(out).not.toHaveProperty('endPlaceId')
    expect(out).not.toHaveProperty('publishAt')
    // An id the read does not know is a new group for the API: nothing is borrowed from another.
    expect(out.groups).toEqual([{ id: 'zz', name: 'A' }])
  })

  it('does not carry the publication of a ride that is not a draft', () => {
    expect(
      applyCarry(carry, { status: 'PUBLISHED', media: { markdown: 'x' } }, current)
    ).not.toHaveProperty('publishAt')
    expect(
      applyCarry(carry, { status: 'DRAFT', media: { markdown: 'x' } }, current).publishAt
    ).toBe('2026-12-20T09:00:00')
  })
})
