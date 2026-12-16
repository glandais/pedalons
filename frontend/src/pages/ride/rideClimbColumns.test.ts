import { describe, expect, it } from 'vitest'
import type { RideDto, RideGroupDto, RouteDetailDto } from '@/api/dto'
import { columnsHaveClimbs, rideClimbColumns } from './rideClimbColumns'

const g = (id: string, name: string, routeSlug?: string) =>
  ({ id, name, routeSlug }) as RideGroupDto
const ride = (groups: RideGroupDto[], registeredGroupId?: string) =>
  ({ groups, registeredGroupId }) as unknown as RideDto
const climb = (startDistance: number) => ({ startDistance, endDistance: startDistance + 1000 })
const route = (slug: string, ...tracks: number[][]) =>
  ({
    slug,
    tracks: tracks.map((starts) => ({ line: { coordinates: [] }, climbs: starts.map(climb) })),
  }) as unknown as RouteDetailDto
const routes = (...rs: RouteDetailDto[]) => new Map(rs.map((r) => [r.slug, r]))

describe('rideClimbColumns (WEB-340)', () => {
  it('follows the bar: the reader’s group first', () => {
    const cols = rideClimbColumns(
      ride([g('a', 'A', 'x'), g('b', 'B', 'y')], 'b'),
      routes(route('x', [0]), route('y', [0]))
    )
    expect(cols.map((c) => c.routeSlug)).toEqual(['y', 'x'])
  })

  it('puts two groups on one route in one column, opened on the reader’s, else the first', () => {
    const map = routes(route('x', [0, 5000]))
    const plain = rideClimbColumns(ride([g('a', 'A', 'x'), g('b', 'B', 'x')]), map)
    expect(plain).toHaveLength(1)
    expect(plain[0].groups.map((x) => x.id)).toEqual(['a', 'b'])
    expect(plain[0].target.id).toBe('a')
    const mine = rideClimbColumns(ride([g('a', 'A', 'x'), g('b', 'B', 'x')], 'b'), map)
    expect(mine[0].groups.map((x) => x.id)).toEqual(['b', 'a'])
    expect(mine[0].target.id).toBe('b')
  })

  it('keeps a group without route in a column of its own, with no climbs', () => {
    const cols = rideClimbColumns(ride([g('a', 'A'), g('b', 'B', 'x')]), routes(route('x', [0])))
    expect(cols).toHaveLength(2)
    expect(cols[0]).toMatchObject({ key: 'group-a', refs: [] })
    expect(cols[0].routeSlug).toBeUndefined()
  })

  it('leaves out a route that is not loaded', () => {
    const cols = rideClimbColumns(
      ride([g('a', 'A', 'x'), g('b', 'B', 'y')]),
      routes(route('y', [0]))
    )
    expect(cols.map((c) => c.routeSlug)).toEqual(['y'])
  })

  it('numbers the climbs across the tracks, as the group’s page does', () => {
    const [col] = rideClimbColumns(ride([g('a', 'A', 'x')]), routes(route('x', [0, 5000], [0])))
    expect(col.refs.map((r) => r.number)).toEqual([1, 2, 3])
    expect(col.refs.map((r) => r.trackIndex)).toEqual([0, 0, 1])
  })

  it('has no climbs when no column has one', () => {
    const none = rideClimbColumns(ride([g('a', 'A', 'x'), g('b', 'B')]), routes(route('x')))
    expect(columnsHaveClimbs(none)).toBe(false)
    const some = rideClimbColumns(ride([g('a', 'A', 'x')]), routes(route('x', [0])))
    expect(columnsHaveClimbs(some)).toBe(true)
  })
})
