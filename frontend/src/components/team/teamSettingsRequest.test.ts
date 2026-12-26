import { describe, expect, it } from 'vitest'
import { Visibility } from '@/api/dto'
import type { TeamDetailDto } from '@/api/dto'
import { mergeTeamChanges, teamToRequest } from './teamSettingsRequest'

const full = {
  id: 't1',
  slug: 'vc',
  name: 'Vélo Club',
  about: { markdown: 'Bonjour', assets: { images: [], attachments: [] } },
  visibility: Visibility.PUBLIC,
  enableTrips: true,
  enableAds: false,
  enablePosts: true,
  enableRides: true,
  enableRoutes: true,
  enableMemberDirectory: true,
  postsAsTeamByDefault: false,
  geometry: { type: 'Point', coordinates: [2.3, 48.8] },
  timezone: 'Asia/Tokyo',
  joinable: false,
  defaultStartPlace: { id: 'p1', name: 'Stade' },
  defaultEndPlace: { id: 'p2', name: 'Port' },
  enableGroupCapacity: false,
  enableGroupLeader: false,
} as unknown as TeamDetailDto

describe('teamToRequest (WEB-414)', () => {
  it('carries every field of the team over', () => {
    expect(teamToRequest(full)).toStrictEqual({
      name: 'Vélo Club',
      media: full.about,
      visibility: Visibility.PUBLIC,
      enableTrips: true,
      enableAds: false,
      enablePosts: true,
      enableRides: true,
      enableRoutes: true,
      enableMemberDirectory: true,
      postsAsTeamByDefault: false,
      geometry: full.geometry,
      timezone: 'Asia/Tokyo',
      joinable: false,
      defaultStartPlaceId: 'p1',
      defaultEndPlaceId: 'p2',
      enableGroupCapacity: false,
      enableGroupLeader: false,
    })
  })
})

describe('mergeTeamChanges (WEB-414)', () => {
  it('keeps the fresh places, location and flags when one field changes', () => {
    // Since the page opened, another page or tab moved the team, its places and a flag.
    const fresh = {
      ...full,
      geometry: { type: 'Point', coordinates: [4.8, 45.7] },
      defaultStartPlace: { id: 'p9' },
      defaultEndPlace: undefined,
      enableAds: true,
    } as unknown as TeamDetailDto

    expect(mergeTeamChanges(fresh, { name: 'Nouveau' })).toStrictEqual({
      ...teamToRequest(fresh),
      name: 'Nouveau',
    })
  })

  it('keeps a cleared place or location cleared', () => {
    const merged = mergeTeamChanges(full, {
      defaultStartPlaceId: undefined,
      geometry: undefined,
    })
    expect(merged.defaultStartPlaceId).toBeUndefined()
    expect(merged.geometry).toBeUndefined()
    expect(merged.defaultEndPlaceId).toBe('p2')
  })

  it('switches rides and trips off when routes went off elsewhere', () => {
    const fresh = { ...full, enableRoutes: false, enableRides: false, enableTrips: false }
    const merged = mergeTeamChanges(fresh, { enableRides: true })
    expect(merged.enableRides).toBe(false)
    expect(merged.enableTrips).toBe(false)
  })

  it('leaves the rides of a team with routes off alone when saving another field', () => {
    const fresh = { ...full, enableRoutes: false, enableRides: true, enableTrips: true }
    const merged = mergeTeamChanges(fresh, { name: 'Nouveau' })
    expect(merged.enableRides).toBe(true)
    expect(merged.enableTrips).toBe(true)
  })
})
