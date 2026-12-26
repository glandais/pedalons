import type {
  AuthResponse,
  ConfigDto,
  ContentPermissionsDto,
  MediaDto,
  RideDto,
  RideWeatherDto,
  RouteDetailDto,
  TeamDetailDto,
  TeamPublicationDto,
  UserDto,
} from '../../src/api/dto'

/**
 * What the fake API of the CSP check answers. Typed by the generated DTOs, so that a contract change
 * fails `pnpm e2e:typecheck` instead of leaving this behind. Type-only imports from `src/`: Node runs
 * this file as it is (fake-api.ts).
 */

const CREATED = '2026-01-05T09:00:00Z'
const DAY_MS = 24 * 3600_000
/** A week ahead, on the hour: an upcoming ride, whenever the check runs. */
const RIDE_START = new Date(Math.ceil(Date.now() / 3600_000) * 3600_000 + 7 * DAY_MS)

const CYCLING = 'https://cdn.jsdelivr.net/npm/@glandais/cycling-style@1.2.0/dist'

/** The basemaps the raster styles below wrap, by id: what `GET /api/map/styles/{id}.json` serves. */
export const RASTER_TILES: Record<string, string> = {
  'esri-satellite':
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  osm: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
}

/**
 * One basemap of each kind `server/csp.js` derives hosts from, as `pedalons.map.styles` declares them
 * (backend/src/main/resources/application.properties): the cycling style and its sprite elsewhere, a
 * third-party vector style on its own host, and two rasters the backend wraps.
 */
export const config = (siteUrl: string): ConfigDto => ({
  webAuthnRpId: 'localhost',
  appName: 'Pédalons',
  singleTeam: false,
  enableGpxPlanner: true,
  mapStyles: [
    {
      id: 'cycling-road',
      label: 'Route',
      group: 'vector',
      url: `${CYCLING}/style-road.json`,
      darkVariant: `${CYCLING}/style-road-dark.json`,
      hillshade: 'FULL',
      darkHillshade: 'SHADOW',
    },
    {
      id: 'ign-vector',
      label: 'IGN (France)',
      group: 'vector',
      url: 'https://data.geopf.fr/annexes/ressources/vectorTiles/styles/PLAN.IGN/standard.json',
      hillshade: 'FULL',
    },
    {
      id: 'esri-satellite',
      label: 'Satellite (ESRI)',
      group: 'satellite',
      url: `${siteUrl}/api/map/styles/esri-satellite.json`,
      hillshade: 'SHADOW',
    },
    {
      id: 'osm',
      label: 'OpenStreetMap',
      group: 'raster',
      url: `${siteUrl}/api/map/styles/osm.json`,
      hillshade: 'SHADOW',
    },
  ],
  tileServerBaseUrl: 'https://tiles.versatiles.org',
  defaultCenter: { lat: 46.6, lon: 2.3, zoom: 5 },
  terrain: { url: 'https://tiles.mapterhorn.com/tilejson.json', maxZoom: 16 },
  gpsAutoSyncEnabled: false,
})

export const rasterStyle = (id: string) => ({
  version: 8,
  sources: { [id]: { type: 'raster', tiles: [RASTER_TILES[id]], tileSize: 256 } },
  layers: [{ id, type: 'raster', source: id }],
})

const media = (markdown: string): MediaDto => ({
  markdown,
  assets: { images: [], attachments: [] },
})

const readOnly: ContentPermissionsDto = {
  canEdit: false,
  canDelete: false,
  canRegister: false,
  canComment: false,
  canSeeParticipants: false,
  canReport: false,
  indexable: true,
}

export const TEAM = { slug: 'club-csp', name: 'Club de la CSP' }
export const RIDE = { slug: 'sortie-csp', name: 'Sortie sous politique appliquée' }
const ROUTE = { slug: 'parcours-csp', name: 'Boucle de Chartres' }

const teamRef: TeamPublicationDto = {
  id: '0team',
  ...TEAM,
  visibility: 'PUBLIC',
  accessible: true,
  enableRoutes: true,
}

/** The team as a visitor reads it, or as its organizer (`member`), who may write a post. */
export const team = (member: boolean): TeamDetailDto => ({
  id: teamRef.id,
  ...TEAM,
  about: media('Une équipe **fictive**, pour le test de la CSP.'),
  excerpt: 'Une équipe fictive, pour le test de la CSP.',
  visibility: 'PUBLIC',
  enableTrips: true,
  enableAds: false,
  enablePosts: true,
  enableRides: true,
  enableRoutes: true,
  enableMemberDirectory: false,
  messagingEnabled: false,
  enableGroupCapacity: false,
  enableGroupLeader: false,
  enableRideStories: false,
  enableRollCall: false,
  postsAsTeamByDefault: false,
  joinable: true,
  memberCount: 3,
  upcomingRideCount: 1,
  routeCount: 1,
  upcomingTripCount: 0,
  recentPostCount: 0,
  role: member ? 'ORGANIZER' : undefined,
  permissions: {
    canCreateRide: member,
    canCreateTrip: member,
    canCreateRoute: member,
    canCreatePost: member,
    canCreateAd: false,
    canEditTeam: false,
  },
  createdAt: CREATED,
  timezone: 'Europe/Paris',
  allowedContentVisibilities: {
    ride: ['TEAM', 'PUBLIC'],
    rideTemplate: ['TEAM'],
    route: ['TEAM', 'PUBLIC'],
    post: ['TEAM', 'PUBLIC'],
    trip: ['TEAM', 'PUBLIC'],
    teamPage: ['TEAM', 'PUBLIC'],
    ad: ['TEAM'],
  },
  defaultContentVisibility: 'PUBLIC',
  tier: 'UNLOCKED',
})

/** A gentle winding track, `[lon, lat, elevation, distance]` as the API serves its points. */
const line = Array.from({ length: 200 }, (_, i) => [
  Number((1.4875 + i * 0.0007).toFixed(6)),
  Number((48.4469 + 0.003 * Math.sin(i / 5)).toFixed(6)),
  Number((150 + 20 * Math.sin(i / 13)).toFixed(1)),
  i * 60,
])

const DISTANCE = 199 * 60

export const route: RouteDetailDto = {
  id: '0route',
  ...ROUTE,
  team: teamRef,
  media: media(''),
  distance: DISTANCE,
  elevationGain: 90,
  elevationLoss: 90,
  elevationState: 'HD',
  surfaceType: 'ROAD',
  visibility: 'PUBLIC',
  start: { type: 'Point', coordinates: line[0].slice(0, 2) },
  end: { type: 'Point', coordinates: line[line.length - 1].slice(0, 2) },
  createdAt: CREATED,
  updatedAt: CREATED,
  tracks: [{ line: { type: 'LineString', coordinates: line }, climbs: [] }],
  waypoints: [],
  deleted: false,
  tags: [],
  permissions: readOnly,
}

const group = {
  id: '0group',
  name: 'Groupe 1',
  time: '08:30:00',
  startAt: RIDE_START.toISOString(),
  routeSlug: ROUTE.slug,
  averageSpeed: 25,
  countParticipants: 2,
  sortOrder: 0,
  full: false,
  distance: DISTANCE,
  elevationGain: 90,
}

export const ride: RideDto = {
  type: 'RIDE',
  team: teamRef,
  id: '0ride',
  ...RIDE,
  media: media('Rendez-vous **devant le club**.'),
  excerpt: 'Rendez-vous devant le club.',
  dateTime: RIDE_START.toISOString(),
  timezone: 'Europe/Paris',
  endDateTime: new Date(RIDE_START.getTime() + 2 * 3600_000).toISOString(),
  status: 'PUBLISHED',
  version: 1,
  finished: false,
  visibility: 'PUBLIC',
  createdAt: CREATED,
  updatedAt: CREATED,
  participantCount: 2,
  groupCount: 1,
  groups: [{ ...group, participants: [], registered: false }],
  groupSummaries: [group],
  distance: DISTANCE,
  elevationGain: 90,
  surfaceType: 'ROAD',
  topParticipants: [],
  deleted: false,
  registered: false,
  full: false,
  tags: [],
  permissions: readOnly,
}

export const weather: RideWeatherDto = {
  status: 'NOT_YET_AVAILABLE',
  departure: { status: 'NOT_YET_AVAILABLE' },
  legs: [],
  attribution: { name: 'Open-Meteo', url: 'https://open-meteo.com/' },
}

export const user: UserDto = {
  id: '0user',
  email: 'camille@csp.test',
  displayName: 'Camille Test',
  createdAt: CREATED,
  unitSystem: 'METRIC',
  theme: 'LIGHT',
  language: 'fr',
  timezone: 'Europe/Paris',
  contactableByMembers: false,
  emailVerified: true,
  connectedServices: [],
  plannerQuota: { used: 0, resetsOn: '2027-01-01' },
}

/** Placeholders, not secrets: only the fake API receives them. */
export const SESSION_COOKIE_VALUE = 'csp-fake-session'
export const ACCESS_TOKEN = 'csp-fake-access-token'

export const session: AuthResponse = { accessToken: ACCESS_TOKEN, expiresIn: 900, user }
