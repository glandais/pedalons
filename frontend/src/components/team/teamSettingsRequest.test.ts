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
  enableRideStories: false,
  enableRollCall: true,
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
      enableRideStories: false,
      enableRollCall: true,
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

    expect(mergeTeamChanges(fresh, { name: 'Nouveau' }, full.about)).toStrictEqual({
      ...teamToRequest(fresh),
      name: 'Nouveau',
    })
  })

  it('keeps a cleared place or location cleared', () => {
    const merged = mergeTeamChanges(
      full,
      {
        defaultStartPlaceId: undefined,
        geometry: undefined,
      },
      full.about
    )
    expect(merged.defaultStartPlaceId).toBeUndefined()
    expect(merged.geometry).toBeUndefined()
    expect(merged.defaultEndPlaceId).toBe('p2')
  })

  it('switches rides and trips off when routes went off elsewhere', () => {
    const fresh = { ...full, enableRoutes: false, enableRides: false, enableTrips: false }
    const merged = mergeTeamChanges(fresh, { enableRides: true }, full.about)
    expect(merged.enableRides).toBe(false)
    expect(merged.enableTrips).toBe(false)
  })

  it('leaves the rides of a team with routes off alone when saving another field', () => {
    const fresh = { ...full, enableRoutes: false, enableRides: true, enableTrips: true }
    const merged = mergeTeamChanges(fresh, { name: 'Nouveau' }, full.about)
    expect(merged.enableRides).toBe(true)
    expect(merged.enableTrips).toBe(true)
  })
})

describe('mergeTeamChanges, the media edited by two controls (WEB-414)', () => {
  const asset = (id: string) => ({ id, fileName: id, contentType: 'image/png', url: `/${id}` })
  const media = (markdown: string, logo?: string, images: string[] = []) => ({
    markdown,
    assets: { logo: logo ? asset(logo) : undefined, images: images.map(asset), attachments: [] },
  })
  const opened = media('avant', 'l1', ['i1'])
  const freshOf = (about: ReturnType<typeof media>) => ({ ...full, about }) as TeamDetailDto

  it('keeps a logo saved meanwhile when the description changes here', () => {
    const merged = mergeTeamChanges(
      freshOf(media('avant', 'l2', ['i1'])),
      { media: media('après', 'l1', ['i1', 'i2']) },
      opened
    )
    expect(merged.media).toEqual(media('après', 'l2', ['i1', 'i2']))
  })

  it('keeps a description saved meanwhile when the logo changes here', () => {
    const merged = mergeTeamChanges(
      freshOf(media('ailleurs', 'l1', ['i9'])),
      { media: media('avant', 'l3', ['i1']) },
      opened
    )
    expect(merged.media).toEqual(media('ailleurs', 'l3', ['i9']))
  })

  it('keeps a logo removed here removed', () => {
    const changes = { media: media('avant', undefined, ['i1']) }
    expect(mergeTeamChanges(freshOf(opened), changes, opened).media.assets.logo).toBeUndefined()
  })
})
