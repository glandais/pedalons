import { describe, expect, it } from 'vitest'
import type { RideDto, RideGroupDto, RideWeatherDto } from '@/api/dto'
import { Status, WeatherStatus } from '@/api/dto'
import { weatherLeg } from '@/test/weatherFixtures'
import { rideMapRoutes, rideMapWinds, routeItemId } from './rideMapRoutes'

const g = (id: string, name: string, routeSlug?: string) =>
  ({ id, name, routeSlug }) as RideGroupDto
const ride = (groups: RideGroupDto[]) => ({ groups }) as unknown as RideDto

describe('rideMapRoutes', () => {
  it('puts the groups that share a route on one item, named after them in order', () => {
    const { items, itemIdByGroupId } = rideMapRoutes(
      ride([g('g1', 'Chill', 'boucle'), g('g2', 'Rapide', 'col'), g('g3', 'G1', 'boucle')])
    )
    expect(items).toEqual([
      { id: routeItemId('boucle'), name: 'Chill · G1', routeSlug: 'boucle' },
      { id: routeItemId('col'), name: 'Rapide', routeSlug: 'col' },
    ])
    expect(itemIdByGroupId.get('g1')).toBe(routeItemId('boucle'))
    expect(itemIdByGroupId.get('g3')).toBe(routeItemId('boucle'))
    expect(itemIdByGroupId.get('g2')).toBe(routeItemId('col'))
  })

  it('gives an index per route, the same to every group on it', () => {
    const { indexByGroupId } = rideMapRoutes(
      ride([g('g1', 'A', 'boucle'), g('g2', 'B', 'col'), g('g3', 'C', 'boucle')])
    )
    expect(indexByGroupId.get('g1')).toBe(0)
    expect(indexByGroupId.get('g3')).toBe(0)
    expect(indexByGroupId.get('g2')).toBe(1)
  })

  it('leaves out a group without any route', () => {
    const { items, itemIdByGroupId, indexByGroupId } = rideMapRoutes(
      ride([g('g1', 'A'), g('g2', 'B', 'col')])
    )
    expect(items).toEqual([{ id: routeItemId('col'), name: 'B', routeSlug: 'col' }])
    expect(itemIdByGroupId.has('g1')).toBe(false)
    expect(indexByGroupId.has('g1')).toBe(false)
  })

  it('has no item for a ride without routes, nor for no ride', () => {
    expect(rideMapRoutes(ride([g('g1', 'A')])).items).toEqual([])
    expect(rideMapRoutes(undefined).items).toEqual([])
  })
})

describe('rideMapWinds (WEB-178)', () => {
  const groups = [g('g1', 'Chill', 'court'), g('g2', 'Rapide', 'long')]
  const published = (overrides: Partial<RideDto> = {}) =>
    ({
      status: Status.PUBLISHED,
      timezone: 'Europe/Paris',
      groups,
      ...overrides,
    }) as unknown as RideDto
  const weather = { legs: [weatherLeg('g1'), weatherLeg('g2')] } as RideWeatherDto
  const winds = (r: RideDto, w: RideWeatherDto | null = weather) =>
    rideMapWinds(r, w ?? undefined, rideMapRoutes(r).itemIdByGroupId)

  it("lays the registered group's leg on the route it rides, in the ride's zone", () => {
    expect([...winds(published({ registeredGroupId: 'g2' }))]).toEqual([
      [routeItemId('long'), { leg: weather.legs[1], timezone: 'Europe/Paris' }],
    ])
  })

  it('has none for a reader registered nowhere', () => {
    expect(winds(published()).size).toBe(0)
  })

  it("takes a solo ride's only group, registered or not", () => {
    const solo = published({ groups: [groups[0]] })
    expect([...winds(solo).keys()]).toEqual([routeItemId('court')])
  })

  it('has none without a forecast, nor on a cancelled ride', () => {
    const mine = published({ registeredGroupId: 'g2' })
    expect(winds(mine, null).size).toBe(0)
    const gone = { legs: [weatherLeg('g2', { status: WeatherStatus.OUT_OF_RANGE })] }
    expect(winds(mine, gone as RideWeatherDto).size).toBe(0)
    expect(winds(published({ registeredGroupId: 'g2', status: Status.CANCELLED })).size).toBe(0)
  })
})
