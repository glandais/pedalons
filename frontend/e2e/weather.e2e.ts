import type {
  GpxPreviewDto,
  GpxPreviewUpdateRequest,
  RideWeatherDto,
  TripDto,
  TripRequest,
  UserDto,
  UserPreferencesRequest,
} from '../src/api/dto'
import { apiGet, apiPatch, apiPost, expectOk, withApi, type AuthResponse } from './support/api'
import { markdownMedia, newTeam, newUser, signIn } from './support/data'
import { monthName, parisDaysAhead, parisInstant, wallTime, type WallClock } from './support/dates'
import { expect, test, unique } from './support/fixtures'
import { newRide, openRide, groupCard } from './support/rides'
import {
  gpxOf,
  newRoute,
  showMap,
  stagePath,
  stubBasemap,
  tripPath,
  type GpxPoint,
} from './support/routes'
import { hydrated, pageAs } from './support/ui'
import {
  newSpot,
  previewCells,
  routeCells,
  seedForecast,
  seedUnfetchedCells,
  type HourValues,
} from './support/weather'

/**
 * The weather the site shows, from a cache written by hand (docs/LEDGER_*.md WEB-133, WEB-61).
 *
 * The backend reads its forecast cache and never calls the provider while it answers, and the e2e
 * stack has nothing to fetch: support/weather.ts fills `weather_cells` / `weather_hourly` with a
 * forecast each test knows to the decimal, on a cell of its own, then the test reads the page that
 * words it — a dated GPX preview (« Outils GPX »), a ride with several groups, a trip's stages.
 * Everything is in Europe/Paris, the e2e team's zone.
 *
 * Not seen here, on purpose: the map's wind colours and its fullscreen (canvas pixels — see
 * route-surface.e2e.ts for the method), and a visual comparison of the dark mode or of the phone,
 * which the `mobile` project and the dark scheme only prove readable.
 */

/** A track of `count` points 50 m apart, heading due east from the centre of a forecast cell. */
function eastward(lat0: number, lon0: number, count: number): GpxPoint[] {
  const metresPerDegLon = 111_320 * Math.cos((lat0 * Math.PI) / 180)
  return Array.from({ length: count }, (_, i) => [
    lat0,
    Number((lon0 + (i * 50) / metresPerDegLon).toFixed(7)),
    450 + i,
  ])
}

/** 4 km, a straight line: its wind is a tailwind under a westerly. */
const FOUR_KM = 81

test.beforeEach(async ({ page }) => {
  // The basemap is a third-party CDN, not part of the stack: the map must draw without it.
  await stubBasemap(page)
})

// ---------------------------------------------------------------------------------------------
// GPX previews (WEB-133)
// ---------------------------------------------------------------------------------------------

const previewPath = (id: string) => `/outils-gpx/${id}`
const WEATHER_TITLE = 'Météo du parcours'
const ADD_DATE = 'Ajouter une date de départ pour voir la météo'

const uploadPreview = (owner: AuthResponse, name: string, points: GpxPoint[]) =>
  withApi(owner, async (api) =>
    expectOk<GpxPreviewDto>(
      await api.post('/api/gpx-previews', {
        multipart: {
          gpxFile: {
            name: 'trace.gpx',
            mimeType: 'application/gpx+xml',
            buffer: Buffer.from(gpxOf(name, points)),
          },
        },
      })
    )
  )

/** What the preview's editor sends: the name, and the departure and the speed of the forecast. */
const updatePreview = (owner: AuthResponse, id: string, request: GpxPreviewUpdateRequest) =>
  withApi(owner, async (api) =>
    expectOk<GpxPreviewDto>(
      await api.put(`/api/gpx-previews/${id}`, {
        multipart: {
          preview: {
            name: 'preview.json',
            mimeType: 'application/json',
            buffer: Buffer.from(JSON.stringify(request)),
          },
        },
      })
    )
  )

/** A preview of the user on a forecast cell of its own, its cache filled for the hour of `departure`. */
async function datedPreview(
  owner: AuthResponse,
  departure: WallClock,
  options: {
    hour?: Partial<HourValues>
    fetchedHoursAgo?: number
    averageSpeed?: number
    unfetched?: boolean
  } = {}
) {
  const name = unique('Tour météo')
  const spot = newSpot()
  const preview = await uploadPreview(owner, name, eastward(spot.lat, spot.lon, FOUR_KM))
  // The cache is written before the date is: nothing the planner may do in between can refetch it.
  if (options.unfetched) seedUnfetchedCells(previewCells(preview.id))
  else {
    seedForecast(previewCells(preview.id), {
      hours: { [parisInstant(departure)]: options.hour ?? {} },
      fetchedHoursAgo: options.fetchedHoursAgo,
    })
  }
  const dated = await updatePreview(owner, preview.id, {
    name,
    departure: wallTime(departure),
    averageSpeed: options.averageSpeed,
  })
  return { name, preview: dated }
}

/** The forecast of the departure hour, every number different from the day's other hours. */
const DEPARTURE_HOUR: Partial<HourValues> = {
  temperature: 17,
  apparentTemperature: 15,
  weatherCode: 3,
  precipitationProbability: 40,
  windSpeed: 22,
  windDirection: 270,
  windGusts: 38,
}

test('a dated preview shows its forecast on its page, to its owner and to whoever holds the link', async ({
  page,
  context,
  browser,
}) => {
  const owner = await newUser(unique('Cycliste météo'))
  const { name, preview } = await datedPreview(owner, parisDaysAhead(2, 10, 0), {
    hour: DEPARTURE_HOUR,
    averageSpeed: 20,
  })
  // The API says the same as the page below: a fresh, complete forecast.
  const weather = await apiGet<RideWeatherDto>(owner, `/api/gpx-previews/${preview.id}/weather`)
  expect(weather.status).toBe('OK')

  await signIn(context, owner)
  await page.goto(previewPath(preview.id))
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { level: 1, name })).toBeVisible()
  const section = main.getByRole('region', { name: WEATHER_TITLE })
  await expect(section).toBeVisible()
  // The departure hour's numbers, worded: sky, temperature and felt one, rain, wind and gusts.
  await expect(section).toContainText('17 °C')
  await expect(section).toContainText('ressenti 15 °C')
  await expect(section).toContainText('Couvert')
  await expect(section).toContainText('40 %')
  await expect(section).toContainText('22 km/h')
  await expect(section).toContainText('rafales 38 km/h')
  // From the west, on a track heading east: from behind.
  await expect(section).toContainText('Vent dans le dos')
  // The pace is the one given, not the default; the credit and the time of the fetch are there.
  await expect(section).toContainText('Passages estimés à 20 km/h')
  await expect(section).not.toContainText('vitesse par défaut')
  await expect(section.getByRole('link', { name: 'Open-Meteo.com' })).toBeVisible()
  await expect(section).toContainText('Mise à jour')
  await expect(section).not.toContainText('Prévision ancienne')
  // The map can be coloured by the forecast — the wind of the track, whose legend says so.
  // Drawn by the browser alone: the page is hydrated, the switch answers.
  await expect(main.locator('canvas.maplibregl-canvas')).toBeVisible()
  const colorBy = main.getByRole('radiogroup', { name: 'Colorer le tracé selon' })
  await expect(colorBy.getByRole('radio', { name: 'Pente' })).toBeChecked()
  await colorBy.getByText('Météo', { exact: true }).click()
  await expect(colorBy.getByRole('radio', { name: 'Météo' })).toBeChecked()
  await expect(page).toHaveURL(/[?&]color=wind/)
  // Said in two places (WEB-282): the scale above the profile, and the map's « Légende » panel.
  await expect(main.getByTestId('trace-scale')).toContainText('Vent')
  await expect(page.getByTestId('trace-legend')).toHaveCount(0)
  await main.getByRole('button', { name: 'Légende', exact: true }).click()
  const legend = page.getByTestId('trace-legend')
  await expect(legend).toContainText('Vent sur le tracé')
  await expect(legend.getByRole('link', { name: 'Open-Meteo.com' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(legend).toBeHidden()
  await expect(main.getByText('Vitesse moyenne : 20 km/h')).toBeVisible()
  await expect(main.getByRole('link', { name: ADD_DATE })).toHaveCount(0)

  // The link is the capability: a visitor without an account reads the same forecast.
  const visitor = await pageAs(browser, undefined)
  try {
    await stubBasemap(visitor.page)
    await visitor.page.goto(previewPath(preview.id))
    const shared = visitor.page.getByRole('main').getByRole('region', { name: WEATHER_TITLE })
    await expect(shared).toBeVisible()
    await expect(shared).toContainText('17 °C')
    await expect(shared).toContainText('Vent dans le dos')
    // Only the owner is offered to date it.
    await expect(visitor.page.getByRole('link', { name: ADD_DATE })).toHaveCount(0)
  } finally {
    await visitor.context.close()
  }
})

test('a dated preview colours its trace by the difficulty, kept by the URL (WEB-247)', async ({
  page,
  context,
}) => {
  const owner = await newUser(unique('Cycliste difficulté'))
  const { preview } = await datedPreview(owner, parisDaysAhead(2, 10, 0), {
    hour: DEPARTURE_HOUR,
    averageSpeed: 20,
  })

  await signIn(context, owner)
  await page.goto(previewPath(preview.id))
  const main = page.getByRole('main')
  // Drawn by the browser alone: the page is hydrated, the switch answers.
  await expect(main.locator('canvas.maplibregl-canvas')).toBeVisible()
  const colorBy = main.getByRole('radiogroup', { name: 'Colorer le tracé selon' })
  await colorBy.getByText('Difficulté', { exact: true }).click()
  await expect(colorBy.getByRole('radio', { name: 'Difficulté' })).toBeChecked()
  await expect(page).toHaveURL(/[?&]color=difficulty/)

  // The mode is the URL's: a reload, or a shared link, finds it.
  await page.reload()
  await expect(main.locator('canvas.maplibregl-canvas')).toBeVisible()
  await expect(colorBy.getByRole('radio', { name: 'Difficulté' })).toBeChecked()
  await expect(main.getByTestId('trace-scale')).toContainText('Difficulté')
  await main.getByRole('button', { name: 'Légende', exact: true }).click()
  const legend = page.getByTestId('trace-legend')
  await expect(legend).toContainText('Comme une pente de')
  await expect(legend.getByRole('link', { name: 'Open-Meteo.com' })).toBeVisible()
})

test('without a speed the passages are estimated at the default one', async ({ page, context }) => {
  const owner = await newUser(unique('Cycliste vitesse'))
  const { preview } = await datedPreview(owner, parisDaysAhead(3, 14, 0), {
    hour: DEPARTURE_HOUR,
  })
  expect(preview.averageSpeed).toBeUndefined()

  await signIn(context, owner)
  await page.goto(previewPath(preview.id))
  const section = page.getByRole('main').getByRole('region', { name: WEATHER_TITLE })
  await expect(section).toContainText('17 °C')
  await expect(section).toContainText('Passages estimés à 25 km/h, vitesse par défaut')
})

test('a forecast fetched long ago is shown, flagged as old', async ({ page, context }) => {
  const owner = await newUser(unique('Cycliste ancienne prévision'))
  const { preview } = await datedPreview(owner, parisDaysAhead(2, 10, 0), {
    hour: DEPARTURE_HOUR,
    fetchedHoursAgo: 20,
    averageSpeed: 20,
  })
  const weather = await apiGet<RideWeatherDto>(owner, `/api/gpx-previews/${preview.id}/weather`)
  expect(weather.status).toBe('STALE')

  await signIn(context, owner)
  await page.goto(previewPath(preview.id))
  const section = page.getByRole('main').getByRole('region', { name: WEATHER_TITLE })
  await expect(section.getByText('Prévision ancienne', { exact: true })).toBeVisible()
  // Old, not absent: the forecast is still read.
  await expect(section).toContainText('17 °C')
})

test('a person on imperial units reads degrees Fahrenheit, miles per hour and miles', async ({
  page,
  context,
}) => {
  const owner = await newUser(unique('Cycliste impérial'))
  const preferences: UserPreferencesRequest = { unitSystem: 'IMPERIAL' }
  await apiPatch(owner, '/api/users/me/preferences', preferences)
  const { preview } = await datedPreview(owner, parisDaysAhead(2, 10, 0), {
    // 20 °C is 68 °F, 18 °C 64 °F, 32 km/h 19.9 mph, 48 km/h 29.8 mph.
    hour: {
      ...DEPARTURE_HOUR,
      temperature: 20,
      apparentTemperature: 18,
      windSpeed: 32,
      windGusts: 48,
    },
    averageSpeed: 20,
  })

  await signIn(context, owner)
  await page.goto(previewPath(preview.id))
  const main = page.getByRole('main')
  const section = main.getByRole('region', { name: WEATHER_TITLE })
  await expect(section).toContainText('68 °F')
  await expect(section).toContainText('ressenti 64 °F')
  await expect(section).toContainText('20 mph')
  await expect(section).toContainText('rafales 30 mph')
  // 20 km/h of average speed is 12 mph.
  await expect(section).toContainText('Passages estimés à 12 mph')
  await expect(section).not.toContainText('°C')
  await expect(section).not.toContainText('km/h')
})

test('a person who picks the United Kingdom reads miles per hour, but degrees Celsius and millimetres (API-103)', async ({
  page,
  context,
}) => {
  const owner = await newUser(unique('Cycliste britannique'))
  const { preview } = await datedPreview(owner, parisDaysAhead(2, 10, 0), {
    // 32 km/h is 19.9 mph, 48 km/h 29.8 mph; the temperatures and the rain stay as they are.
    hour: {
      ...DEPARTURE_HOUR,
      temperature: 20,
      apparentTemperature: 18,
      windSpeed: 32,
      windGusts: 48,
      precipitation: 1.2,
    },
    averageSpeed: 20,
  })

  await signIn(context, owner)
  await page.goto('/profil/preferences')
  const main = page.getByRole('main')
  const uk = main.getByRole('radio', { name: 'Royaume-Uni (mi, ft, °C)' })
  await hydrated(uk)
  const saved = page.waitForResponse(
    (r) => r.request().method() === 'PUT' && r.url().endsWith('/api/users/me')
  )
  await main.getByText('Royaume-Uni (mi, ft, °C)', { exact: true }).click()
  expect((await saved).ok()).toBe(true)
  await expect(uk).toBeChecked()
  const me = await apiGet<UserDto>(owner, '/api/users/me')
  expect(me.unitSystem).toBe('UK')

  await page.goto(previewPath(preview.id))
  const section = main.getByRole('region', { name: WEATHER_TITLE })
  await expect(section).toContainText('20 °C')
  await expect(section).toContainText('ressenti 18 °C')
  await expect(section).toContainText('20 mph')
  await expect(section).toContainText('rafales 30 mph')
  // 20 km/h of average speed is 12 mph.
  await expect(section).toContainText('Passages estimés à 12 mph')
  // The selected point is the departure: its rain in millimetres, not in inches.
  await expect(section).toContainText('40 % · 1,2 mm')
  await expect(section).not.toContainText('°F')
  await expect(section).not.toContainText('km/h')
  await expect(section).not.toContainText(/\d in\b/)
})

test('a preview without a date offers its owner to add one, and shows no weather', async ({
  page,
  context,
  browser,
}) => {
  const owner = await newUser(unique('Cycliste sans date'))
  const name = unique('Tour sans date')
  const spot = newSpot()
  const preview = await uploadPreview(owner, name, eastward(spot.lat, spot.lon, FOUR_KM))
  expect(preview.departureTime).toBeUndefined()

  await signIn(context, owner)
  await page.goto(previewPath(preview.id))
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { level: 1, name })).toBeVisible()
  const add = main.getByRole('link', { name: ADD_DATE })
  await expect(add).toBeVisible()
  await expect(add).toHaveAttribute('href', `${previewPath(preview.id)}/modifier`)
  await expect(main.getByRole('region', { name: WEATHER_TITLE })).toHaveCount(0)
  // No forecast, no weather mode on the map.
  await expect(main.getByRole('radio', { name: 'Météo' })).toHaveCount(0)
  await expect(main.getByRole('radio', { name: 'Difficulté' })).toHaveCount(0)

  // Someone else holding the link is not offered to date a file that is not theirs.
  const visitor = await pageAs(browser, undefined)
  try {
    await stubBasemap(visitor.page)
    await visitor.page.goto(previewPath(preview.id))
    await expect(visitor.page.getByRole('heading', { level: 1, name })).toBeVisible()
    await expect(visitor.page.getByRole('link', { name: ADD_DATE })).toHaveCount(0)
  } finally {
    await visitor.context.close()
  }
})

test('a departure already gone says so, instead of looking like a failure', async ({
  page,
  context,
}) => {
  const owner = await newUser(unique('Cycliste départ passé'))
  const name = unique('Tour passé')
  const spot = newSpot()
  const preview = await uploadPreview(owner, name, eastward(spot.lat, spot.lon, FOUR_KM))
  // Yesterday, even with a forecast in the cache: a past departure shows nothing of it.
  const yesterday = parisDaysAhead(-1, 10, 0)
  seedForecast(previewCells(preview.id), { hours: { [parisInstant(yesterday)]: DEPARTURE_HOUR } })
  await updatePreview(owner, preview.id, { name, departure: wallTime(yesterday) })
  const weather = await apiGet<RideWeatherDto>(owner, `/api/gpx-previews/${preview.id}/weather`)
  expect(weather.status).toBe('OUT_OF_RANGE')

  await signIn(context, owner)
  await page.goto(previewPath(preview.id))
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { level: 1, name })).toBeVisible()
  await expect(main.getByText('Ce départ est passé : plus de prévisions à afficher.')).toBeVisible()
  await expect(main.getByRole('region', { name: WEATHER_TITLE })).toHaveCount(0)
  await expect(main.getByRole('button', { name: 'Réessayer' })).toHaveCount(0)
})

test('a departure beyond seven days says when the forecast opens', async ({ page, context }) => {
  const owner = await newUser(unique('Cycliste départ lointain'))
  const departure = parisDaysAhead(12, 10, 0)
  const { preview } = await datedPreview(owner, departure, { hour: DEPARTURE_HOUR })
  const weather = await apiGet<RideWeatherDto>(owner, `/api/gpx-previews/${preview.id}/weather`)
  expect(weather.status).toBe('NOT_YET_AVAILABLE')

  await signIn(context, owner)
  await page.goto(previewPath(preview.id))
  const section = page.getByRole('main').getByRole('region', { name: WEATHER_TITLE })
  // Seven days before the departure.
  const opens = new Date(Date.UTC(departure.year, departure.month - 1, departure.day - 7, 12))
  await expect(section).toContainText(
    new RegExp(
      `La météo sera disponible à partir du ${opens.getUTCDate()}(er)? ${monthName(opens.getUTCMonth() + 1, 'fr-FR')}`
    )
  )
  await expect(section).not.toContainText('17 °C')
})

test('a forecast the server is still fetching reads as on its way', async ({ page, context }) => {
  const owner = await newUser(unique('Cycliste prévision attendue'))
  const { preview } = await datedPreview(owner, parisDaysAhead(2, 10, 0), { unfetched: true })
  const weather = await apiGet<RideWeatherDto>(owner, `/api/gpx-previews/${preview.id}/weather`)
  expect(weather.status).toBe('UNAVAILABLE')

  await signIn(context, owner)
  await page.goto(previewPath(preview.id))
  const section = page.getByRole('main').getByRole('region', { name: WEATHER_TITLE })
  await expect(
    section.getByText('Récupération des prévisions en cours, cela prend environ une minute.')
  ).toBeVisible()
  await expect(section).not.toContainText('°C')
})

// ---------------------------------------------------------------------------------------------
// Rides (WEB-61)
// ---------------------------------------------------------------------------------------------

/** A team with one route of 4 km on a forecast cell of its own, and the user who owns both. */
async function teamWithRoute(label: string) {
  const user = await newUser(unique(`Cycliste ${label}`))
  const team = await newTeam(user, unique(`Équipe ${label}`))
  const spot = newSpot()
  const route = await newRoute(
    user,
    team.slug,
    unique(`Parcours ${label}`),
    eastward(spot.lat, spot.lon, FOUR_KM)
  )
  return { user, team, route }
}

/** The weather line of a card (`RideWeatherSummaryLine`). */
const summaryOf = (card: ReturnType<typeof groupCard>) => card.getByTestId('ride-weather-summary')

/**
 * A ride at 09:00 on two groups — « Rapides » leave with the ride, « Tranquilles » at 11:00 — over
 * one route. The 09:00 hour is overcast and mild, the 11:00 one a showery 70 %.
 */
async function rideWithTwoGroups() {
  const { user, team, route } = await teamWithRoute('sortie météo')
  const nine = parisDaysAhead(2, 9, 0)
  const eleven = parisDaysAhead(2, 11, 0)
  seedForecast(routeCells(team.slug, route.slug), {
    hours: {
      [parisInstant(nine)]: {
        temperature: 13,
        apparentTemperature: 11,
        weatherCode: 3,
        precipitationProbability: 20,
        windSpeed: 18,
        windGusts: 31,
      },
      [parisInstant(eleven)]: {
        temperature: 16,
        weatherCode: 80,
        precipitationProbability: 70,
        precipitation: 1.2,
      },
    },
  })
  const fast = unique('Rapides')
  const easy = unique('Tranquilles')
  const ride = await newRide(user, team.slug, unique('Sortie météo'), {
    dateTime: wallTime(nine),
    groups: [
      { name: fast, averageSpeed: 30, routeSlug: route.slug },
      { name: easy, time: '11:00:00', averageSpeed: 20, routeSlug: route.slug },
    ],
  })
  return { user, team, route, ride, fast, easy }
}

test('a ride with several groups shows its departure weather, and each group card its own line', async ({
  page,
  context,
}) => {
  const { user, team, ride, fast, easy } = await rideWithTwoGroups()
  expect(ride.groups).toHaveLength(2)

  await signIn(context, user)
  await openRide(page, team.slug, ride)
  const main = page.getByRole('main')

  // The ride's block: the meeting point at the ride's own departure — the 09:00 hour.
  const departure = main.getByRole('region', { name: 'Météo au départ' })
  await expect(departure).toBeVisible()
  await expect(departure).toContainText('Au départ')
  await expect(departure).toContainText('09:00')
  await expect(departure).toContainText('13 °C')
  await expect(departure).toContainText('ressenti 11 °C')
  await expect(departure).toContainText('Couvert')
  await expect(departure).toContainText('Pluie 20 %')
  await expect(departure).toContainText('18 km/h')
  await expect(departure).toContainText('rafales 31 km/h')
  await expect(departure.getByRole('img', { name: 'Lever du soleil' })).toBeVisible()
  await expect(departure).toContainText('06:30')
  await expect(departure).toContainText('20:30')
  await expect(departure.getByRole('link', { name: 'Open-Meteo.com' })).toBeVisible()
  // Two groups: each one's route weather is shown for the group chosen in the bar, not in this block.
  await expect(departure).not.toContainText('Heure par heure')
  await expect(main.getByRole('region', { name: WEATHER_TITLE })).toHaveCount(0)

  // The card of each group reads the hour that group leaves at, not the ride's.
  const fastLine = summaryOf(groupCard(page, fast))
  await expect(fastLine).toContainText('13 °C')
  await expect(fastLine).toContainText('Pluie 20 %')
  await expect(fastLine).not.toContainText('vers')
  const easyLine = summaryOf(groupCard(page, easy))
  await expect(easyLine).toContainText('16 °C')
  // 70 % is over the alert threshold: said as an alert at the passage's hour.
  await expect(easyLine.getByTestId('ride-weather-rain-alert')).toHaveText('Pluie 70 % vers 11:00')
  await expect(easyLine).not.toContainText('13 °C')
})

test('a ride with several groups compares their weather on « Tous », and gives the whole route weather of the group chosen', async ({
  page,
  context,
}) => {
  const { user, team, ride, fast } = await rideWithTwoGroups()

  await signIn(context, user)
  await openRide(page, team.slug, ride)
  const main = page.getByRole('main')

  // « Tous » on a wide screen: one table, a row per group; on a phone the cards' lines are enough.
  const table = main.getByRole('region', { name: 'Météo des groupes' })
  if (test.info().project.use.isMobile) await expect(table).toBeHidden()
  else await expect(table.getByRole('row')).toHaveCount(3)
  await expect(main.getByRole('region', { name: WEATHER_TITLE })).toHaveCount(0)

  // A group chosen in the bar: its route's whole weather, in the same page.
  const link = page.getByTestId('group-bar-item').filter({ hasText: fast })
  await hydrated(link)
  await link.click()
  const section = main.getByRole('region', { name: WEATHER_TITLE })
  await expect(section).toBeVisible()
  await expect(section.getByRole('link', { name: 'Open-Meteo.com' })).toBeVisible()
  await expect(table).toHaveCount(0)
})

test('the ride weather block and the group lines read in the dark scheme', async ({
  page,
  context,
}) => {
  const { user, team, ride, fast, easy } = await rideWithTwoGroups()
  await page.emulateMedia({ colorScheme: 'dark' })

  await signIn(context, user)
  await openRide(page, team.slug, ride)
  // Never chosen, the theme follows the device.
  await expect(page.locator('html')).toHaveAttribute('data-mantine-color-scheme', 'dark')
  const departure = page.getByRole('main').getByRole('region', { name: 'Météo au départ' })
  await expect(departure).toContainText('13 °C')
  await expect(summaryOf(groupCard(page, fast))).toContainText('13 °C')
  await expect(summaryOf(groupCard(page, easy)).getByTestId('ride-weather-rain-alert')).toHaveText(
    'Pluie 70 % vers 11:00'
  )
})

test('a ride whose cells nobody has fetched yet offers to try again', async ({ page, context }) => {
  const { user, team, route } = await teamWithRoute('sortie en attente')
  seedUnfetchedCells(routeCells(team.slug, route.slug))
  const ride = await newRide(user, team.slug, unique('Sortie en attente'), {
    dateTime: wallTime(parisDaysAhead(2, 9, 0)),
    groups: [
      { name: unique('Un'), routeSlug: route.slug },
      { name: unique('Deux'), routeSlug: route.slug },
    ],
  })

  await signIn(context, user)
  await openRide(page, team.slug, ride)
  const departure = page.getByRole('main').getByRole('region', { name: 'Météo au départ' })
  await expect(departure).toBeVisible()
  await expect(departure.getByRole('button', { name: 'Réessayer' })).toBeVisible()
  await expect(departure).not.toContainText('°C')
})

// ---------------------------------------------------------------------------------------------
// Trips and their stages (WEB-61, WEB-67)
// ---------------------------------------------------------------------------------------------

/** A published trip whose stages leave at the given wall clocks — `newTrip` leaves the hour to the clock. */
function timedTrip(
  by: AuthResponse,
  teamSlug: string,
  name: string,
  stages: { name: string; routeSlug: string; averageSpeed?: number; at: WallClock }[]
) {
  const request: TripRequest = {
    name,
    media: markdownMedia(),
    dateTime: wallTime(stages[0].at),
    status: 'PUBLISHED',
    visibility: 'TEAM',
    stages: stages.map(({ at, ...stage }) => ({
      ...stage,
      dateTime: wallTime(at),
      media: markdownMedia(),
    })),
  }
  return apiPost<TripDto>(by, `/api/teams/${teamSlug}/trips`, request)
}

/** Two stages on two routes: a rainy one at 08:00 in two days, a bright one at 09:30 the day after. */
async function tripOfTwoStages() {
  const user = await newUser(unique('Cycliste voyage météo'))
  const team = await newTeam(user, unique('Équipe voyage météo'))
  const [spotA, spotB] = [newSpot(), newSpot()]
  const routeA = await newRoute(
    user,
    team.slug,
    unique('Étape A'),
    eastward(spotA.lat, spotA.lon, FOUR_KM)
  )
  const routeB = await newRoute(
    user,
    team.slug,
    unique('Étape B'),
    eastward(spotB.lat, spotB.lon, FOUR_KM)
  )
  const first = parisDaysAhead(2, 8, 0)
  const second = parisDaysAhead(3, 9, 30)
  seedForecast(routeCells(team.slug, routeA.slug), {
    hours: {
      [parisInstant(first)]: {
        temperature: 11,
        apparentTemperature: 9,
        weatherCode: 61,
        precipitationProbability: 80,
      },
    },
  })
  seedForecast(routeCells(team.slug, routeB.slug), {
    // 09:30 is as near the 09:00 hour as the 10:00 one: the nearest is the earlier.
    hours: { [parisInstant(second)]: { temperature: 19, weatherCode: 0 } },
  })
  const names = { first: unique('Première étape'), second: unique('Seconde étape') }
  const trip = await timedTrip(user, team.slug, unique('Voyage météo'), [
    { name: names.first, routeSlug: routeA.slug, averageSpeed: 20, at: first },
    { name: names.second, routeSlug: routeB.slug, at: second },
  ])
  return { user, team, trip, names }
}

test('the stage cards of a trip carry their own weather line', async ({ page, context }) => {
  const { user, team, trip, names } = await tripOfTwoStages()

  await signIn(context, user)
  await page.goto(tripPath(team.slug, trip.slug))
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { level: 1, name: trip.name })).toBeVisible()
  const card = (stageName: string) =>
    main
      .getByRole('link', { name: stageName, exact: true })
      .locator('xpath=ancestor::div[contains(concat(" ", @class, " "), " mantine-Paper-root ")][1]')

  // The first stage: 11 °C and a 80 % rain, raised as an alert at its departure.
  const firstLine = card(names.first).getByTestId('ride-weather-summary')
  await expect(firstLine).toContainText('11 °C')
  await expect(firstLine.getByTestId('ride-weather-rain-alert')).toHaveText('Pluie 80 % vers 08:00')
  // The second, a day later and on another route: 19 °C and dry (the default 10 %).
  const secondLine = card(names.second).getByTestId('ride-weather-summary')
  await expect(secondLine).toContainText('19 °C')
  await expect(secondLine).toContainText('Pluie 10 %')
  await expect(secondLine.getByTestId('ride-weather-rain-alert')).toHaveCount(0)
  // Two stages: the whole weather is on each stage's view; « Tous » compares them in a table.
  await expect(main.getByRole('region', { name: WEATHER_TITLE })).toHaveCount(0)
})

test('a trip of several stages compares their weather on « Tous », and a row opens the stage on its route weather', async ({
  page,
  context,
  isMobile,
}) => {
  const { user, team, trip, names } = await tripOfTwoStages()

  await signIn(context, user)
  await page.goto(tripPath(team.slug, trip.slug))
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { level: 1, name: trip.name })).toBeVisible()

  // On a wide screen, one table with a row per stage, each dated; on a phone the cards' lines are enough.
  const table = main.getByRole('region', { name: 'Météo des étapes' })
  if (isMobile) {
    await expect(table).toBeHidden()
    return
  }
  await expect(table.getByRole('row')).toHaveCount(3)
  const rows = table.getByTestId('stage-weather-row')
  await expect(rows.first()).toContainText(names.first)
  await expect(rows.first()).toContainText('08:00')
  await expect(rows.first()).toContainText('80 %')
  const second = rows.filter({ hasText: names.second })
  await expect(second).toContainText('09:30')
  await expect(second).toContainText('19 °C')

  // A row opens its stage, down on its « Météo du parcours » (#meteo), on the same page.
  const link = second.getByRole('link')
  await hydrated(link)
  await link.click()
  await expect(page).toHaveURL(new RegExp(`/etapes/${trip.stages[1].slug}$`))
  await expect(
    page.getByTestId('stage-bar-item').filter({ hasText: names.second })
  ).toHaveAttribute('aria-current', 'true')
  const section = main.getByRole('region', { name: WEATHER_TITLE })
  await expect(section).toContainText('19 °C au départ')
  await expect(section).toBeInViewport()
  await expect(table).toHaveCount(0)
})

test("a trip's map says the wind of its stages in its legend and above its profile", async ({
  page,
  context,
  hasTouch,
}) => {
  const { user, team, trip, names } = await tripOfTwoStages()

  await signIn(context, user)
  await page.goto(tripPath(team.slug, trip.slug))
  const main = page.getByRole('main')
  // Drawn by the browser alone: the page is hydrated, the switch answers.
  await showMap(page)
  await expect(main.locator('canvas.maplibregl-canvas')).toBeVisible()
  const scale = main.getByTestId('trace-scale')
  await expect(scale).toContainText('Pente')
  await main.getByTestId('trip-map-mode').getByText('Météo', { exact: true }).click()
  await expect(scale).toContainText('Vent')

  // Open since the arrival with a mouse, the switch pressed outside it did not close it (WEB-283).
  if (hasTouch) await main.getByRole('button', { name: 'Légende', exact: true }).click()
  await expect(page.getByTestId('trace-list')).toContainText(names.first)
  await expect(page.getByTestId('trace-list')).toContainText(names.second)
  const legend = page.getByTestId('trace-legend')
  await expect(legend).toContainText('Vent sur le tracé')
  await expect(legend.getByRole('link', { name: 'Open-Meteo.com' })).toBeVisible()
})

test("a trip's map colours its stages by the difficulty, and back (WEB-247)", async ({
  page,
  context,
  hasTouch,
}) => {
  const { user, team, trip, names } = await tripOfTwoStages()

  await signIn(context, user)
  await page.goto(tripPath(team.slug, trip.slug))
  const main = page.getByRole('main')
  await showMap(page)
  await expect(main.locator('canvas.maplibregl-canvas')).toBeVisible()
  const scale = main.getByTestId('trace-scale')
  const mode = main.getByTestId('trip-map-mode')
  await mode.getByText('Difficulté', { exact: true }).click()
  await expect(scale).toContainText('Difficulté')

  // Open since the arrival with a mouse; a sheet over the page on a touch screen (WEB-283).
  const legend = page.getByTestId('trace-legend')
  if (hasTouch) await main.getByRole('button', { name: 'Légende', exact: true }).click()
  await expect(page.getByTestId('trace-list')).toContainText(names.first)
  await expect(page.getByTestId('trace-list')).toContainText(names.second)
  await expect(legend).toContainText('Comme une pente de')
  await expect(legend.getByRole('link', { name: 'Open-Meteo.com' })).toBeVisible()
  if (hasTouch) {
    await page.keyboard.press('Escape')
    await expect(legend).toBeHidden()
  }

  // Back on one colour per stage: the grade's scale, no mode left in the legend.
  await mode.getByText('Étapes', { exact: true }).click()
  await expect(scale).toContainText('Pente')
  await expect(legend).toHaveCount(0)
})

test("a stage's view shows the whole weather of its route", async ({ page, context }) => {
  const { user, team, trip, names } = await tripOfTwoStages()
  const [first] = trip.stages

  await signIn(context, user)
  await page.goto(stagePath(team.slug, trip.slug, first.slug))
  const main = page.getByRole('main')
  const panel = main.getByTestId('stage-panel')
  await expect(panel.getByRole('heading', { level: 2, name: names.first })).toBeVisible()
  const section = main.getByRole('region', { name: WEATHER_TITLE })
  await expect(section).toBeVisible()
  await expect(section).toContainText('11 °C au départ, ressenti 9 °C')
  await expect(section).toContainText('Dès le départ (08:00), 80 %.')
  await expect(section).toContainText('Vent dans le dos')
  await expect(section).toContainText('Passages estimés à 20 km/h')
  await expect(section).not.toContainText('vitesse par défaut')
  await expect(section.getByRole('link', { name: 'Open-Meteo.com' })).toBeVisible()
  // The stage's view is the trip's one map: slope and weather, no « Étapes » (WEB-329).
  const modes = main.getByTestId('trip-map-mode')
  await expect(modes).toContainText('Pente')
  await expect(modes).toContainText('Météo')
  await expect(modes).not.toContainText('Étapes')

  // The other stage has its own forecast, and no pace of its own: the default one, said.
  await page.getByTestId('stage-bar-item').filter({ hasText: names.second }).click()
  await expect(panel.getByRole('heading', { level: 2, name: names.second })).toBeVisible()
  const other = main.getByRole('region', { name: WEATHER_TITLE })
  await expect(other).toHaveCount(1)
  await expect(other).toContainText('19 °C au départ')
  await expect(other).toContainText('vitesse par défaut')
  await expect(other).not.toContainText('Dès le départ')
})

test('a trip of one stage unrolls that stage weather on its own page', async ({
  page,
  context,
}) => {
  const { user, team, route } = await teamWithRoute('voyage une étape')
  const at = parisDaysAhead(2, 8, 0)
  seedForecast(routeCells(team.slug, route.slug), {
    hours: { [parisInstant(at)]: { temperature: 12, weatherCode: 3 } },
  })
  const trip = await timedTrip(user, team.slug, unique('Voyage une étape'), [
    { name: unique('Étape unique'), routeSlug: route.slug, averageSpeed: 25, at },
  ])

  await signIn(context, user)
  await page.goto(tripPath(team.slug, trip.slug))
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { level: 1, name: trip.name })).toBeVisible()
  const section = main.getByRole('region', { name: WEATHER_TITLE })
  await expect(section).toBeVisible()
  await expect(section).toContainText('12 °C')
  await expect(section).toContainText('Couvert')
})
