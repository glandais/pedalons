import type { MediaDto, TeamDetailDto, TeamRequest } from '@/api/dto'

/** `meetingPlace` is read on a creation only. */
type FullRequest = { [K in keyof Omit<Required<TeamRequest>, 'meetingPlace'>]: TeamRequest[K] }

/**
 * The team as the request that leaves it unchanged: a PUT erases the location and the default places
 * it does not carry (docs/LEDGER_*.md WEB-414). Every field is named, never spread: a field added to
 * `TeamRequest` and forgotten here breaks the typecheck.
 */
export function teamToRequest(team: TeamDetailDto): FullRequest {
  return {
    name: team.name,
    media: team.about,
    visibility: team.visibility,
    enableTrips: team.enableTrips,
    enableAds: team.enableAds,
    enablePosts: team.enablePosts,
    enableRides: team.enableRides,
    enableRoutes: team.enableRoutes,
    enableMemberDirectory: team.enableMemberDirectory,
    postsAsTeamByDefault: team.postsAsTeamByDefault,
    geometry: team.geometry,
    timezone: team.timezone,
    joinable: team.joinable,
    // The forms edit ids; the DTO carries the places (organizers only, null otherwise).
    defaultStartPlaceId: team.defaultStartPlace?.id,
    defaultEndPlaceId: team.defaultEndPlace?.id,
    enableGroupCapacity: team.enableGroupCapacity,
    enableGroupLeader: team.enableGroupLeader,
    enableRideStories: team.enableRideStories,
    enableRollCall: team.enableRollCall,
  }
}

/**
 * What one settings page saves: the team just read again, under only the fields the person changed
 * on that page — so that the other pages, and another tab, keep theirs. A key present with the value
 * `undefined` wins: that is how a place or a location is cleared.
 *
 * `opened` is the media the page started from: `media` is one field edited by two controls.
 */
export function mergeTeamChanges(
  fresh: TeamDetailDto,
  changes: Partial<TeamRequest>,
  opened: MediaDto
): TeamRequest {
  const merged: TeamRequest = { ...teamToRequest(fresh), ...changes }
  if (changes.media) merged.media = mergeMedia(fresh.about, changes.media, opened)
  // No rides nor trips without routes, which another tab may have switched off meanwhile. Only when
  // one of the three is being changed: otherwise the team is left as it is.
  const touchesModules = ['enableRoutes', 'enableRides', 'enableTrips'].some((k) => k in changes)
  if (touchesModules && !merged.enableRoutes) {
    merged.enableRides = false
    merged.enableTrips = false
  }
  return merged
}

/**
 * The logo and the description (text, pictures, attachments) apart: only the part changed on the
 * page is laid over the fresh media. The other keeps what was saved meanwhile, and its asset ids:
 * the page's own may name a file since replaced.
 */
function mergeMedia(fresh: MediaDto, edited: MediaDto, opened: MediaDto): MediaDto {
  const ids = (assets: { id: string }[]) => assets.map((asset) => asset.id).join()
  const logoChanged = edited.assets.logo?.id !== opened.assets.logo?.id
  const descriptionChanged =
    edited.markdown !== opened.markdown ||
    ids(edited.assets.images) !== ids(opened.assets.images) ||
    ids(edited.assets.attachments) !== ids(opened.assets.attachments)
  const description = descriptionChanged ? edited : fresh
  return {
    ...fresh,
    markdown: description.markdown,
    assets: {
      ...description.assets,
      logo: logoChanged ? edited.assets.logo : fresh.assets.logo,
    },
  }
}
