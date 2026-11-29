import { randomInt } from 'node:crypto'
import { psql, quote } from './sql'

/**
 * The weather cache, filled by hand (docs/LEDGER_*.md WEB-61, WEB-133).
 *
 * The backend never calls the forecast provider while it answers: `WeatherPlanner` asks for the ~5 km
 * cells the rides and the dated GPX previews of the next seven days need, `WeatherFetchWorker`
 * fills them, and the weather endpoints read `weather_cells` / `weather_hourly` / `weather_daily`
 * and nothing else. The e2e stack has no forecast to fetch (nothing mocked, nothing reachable on
 * purpose), so a test writes the cache itself, with a forecast it knows to the decimal, then reads
 * the page that words it.
 *
 * Every cell a test seeds is pinned (`attempts` 1, `next_refresh_at` thirty days ahead): the planner
 * leaves the refresh date of a cell in backoff alone and the worker only claims the due ones, so
 * nothing overwrites the numbers a test asserts on. The cache is global, and a test runs next to the
 * others: {@link newSpot} hands out a cell of its own.
 */

/** One forecast cell: a 0.05° square and, when the track knows its altitude, a 100 m band. */
export interface CellKey {
  latIdx: number
  lonIdx: number
  eleBand: number | null
}

const STEP_DEGREES = 0.05
const ELEVATION_BAND = 100

/** `CellKey.of` of the backend: `Math.round` on both sides (floor of x + 0.5), band to 100 m. */
export function cellOf(lat: number, lon: number, elevation?: number | null): CellKey {
  return {
    latIdx: Math.round(lat / STEP_DEGREES),
    lonIdx: Math.round(lon / STEP_DEGREES),
    eleBand:
      elevation === undefined || elevation === null || Number.isNaN(elevation)
        ? null
        : Math.round(elevation / ELEVATION_BAND) * ELEVATION_BAND,
  }
}

const keyOf = (c: CellKey) => `${c.latIdx}/${c.lonIdx}/${c.eleBand}`

/** The centre of a cell, to the grid's own precision. */
const centre = (index: number) => Math.round(index * STEP_DEGREES * 100) / 100

/**
 * The centre of a cell no other test uses, in central France (inland, one time zone: Europe/Paris,
 * the team's). A track starting here and heading east 4 km crosses into the next cell east after
 * about 1.9 km, so a spot takes an even column and the odd one after it: two spots never share a
 * cell.
 *
 * Drawn at random, then claimed in the database — tests run in parallel processes, and the cache
 * outlives a run: the spot's departure cell (no altitude band) is inserted, or taken over if no test
 * touched it for ten minutes, in one statement the unique key serialises. A cell another test holds
 * returns no row, and another spot is drawn.
 */
export function newSpot(): { lat: number; lon: number } {
  for (let attempt = 0; attempt < 50; attempt++) {
    const latIdx = randomInt(920, 950) // 46.00° to 47.45°
    const lonIdx = 2 * randomInt(10, 29) // 1.00° to 2.80°, even: the odd column east is its own too
    const id = randomInt(1, 2 ** 31) * 2 ** 20 + randomInt(0, 2 ** 20)
    const claimed = psql(`
      insert into weather_cells
        (id, lat_idx, lon_idx, ele_band, latitude, longitude, timezone, fetched_at,
         next_refresh_at, nearest_need_at, last_demand_at, attempts, last_error, created_at, updated_at)
      values
        (${id}, ${latIdx}, ${lonIdx}, null, ${centre(latIdx)}, ${centre(lonIdx)}, 'Europe/Paris', null,
         now() + interval '30 days', null, now(), 1, 'e2e: claimed', now(), now())
      on conflict (lat_idx, lon_idx, ele_band) do update set
        last_error = 'e2e: claimed', updated_at = now()
        where weather_cells.updated_at < now() - interval '10 minutes'
      returning id`)
    if (claimed !== '') return { lat: centre(latIdx), lon: centre(lonIdx) }
  }
  throw new Error('no free forecast cell left to claim')
}

/** What one forecast hour holds, as the provider's hourly series. Temperatures °C, speeds km/h, mm. */
export interface HourValues {
  temperature: number
  apparentTemperature: number
  precipitationProbability: number | null
  precipitation: number
  /** WMO code: 0 clear, 2 partly cloudy, 3 overcast, 61 rain, 80 showers… */
  weatherCode: number
  windSpeed: number
  /** Where the wind comes from, degrees clockwise from north. */
  windDirection: number
  windGusts: number | null
}

/** A dry, mild, partly cloudy day with a light westerly wind. */
export const MILD: HourValues = {
  temperature: 14,
  apparentTemperature: 12,
  precipitationProbability: 10,
  precipitation: 0,
  weatherCode: 2,
  windSpeed: 15,
  windDirection: 270,
  windGusts: 28,
}

export interface Forecast {
  /** What every hour holds unless `hours` says otherwise. Default: {@link MILD}. */
  base?: Partial<HourValues>
  /** Hour-specific values, by the instant of the hour (any ISO instant: it is cut to its hour). */
  hours?: Record<string, Partial<HourValues>>
  /** How old the fetch is. Default 0: fresh. A forecast older than twice its refresh interval is STALE. */
  fetchedHoursAgo?: number
}

/** The hour an instant falls in, as an ISO instant. */
export const hourOf = (instant: string | Date | number) => {
  const d = new Date(instant)
  d.setUTCMinutes(0, 0, 0)
  return d.toISOString()
}

const sqlNumber = (value: number | null) => (value === null ? 'null' : String(value))

/**
 * Writes the forecast of `cells` — every hour from 12 h ago to 9 days ahead, sunrise at 06:30 and
 * sunset at 20:30 Paris time — over whatever the cache held for them. Idempotent: seeding a cell
 * again replaces its hours.
 */
export function seedForecast(cells: CellKey[], forecast: Forecast = {}) {
  const unique = [...new Map(cells.map((c) => [keyOf(c), c])).values()]
  if (unique.length === 0) return
  const base = { ...MILD, ...forecast.base }
  const hours = Object.fromEntries(
    Object.entries(forecast.hours ?? {}).map(([instant, values]) => [hourOf(instant), values])
  )
  const start = new Date(hourOf(Date.now() - 12 * 3_600_000)).getTime()
  const times = Array.from({ length: 24 * 9 + 12 }, (_, i) => new Date(start + i * 3_600_000))

  const statements: string[] = []
  for (const cell of unique) {
    const id = randomInt(1, 2 ** 31) * 2 ** 20 + randomInt(0, 2 ** 20)
    const latitude = centre(cell.latIdx)
    const longitude = centre(cell.lonIdx)
    const eleBand = sqlNumber(cell.eleBand)
    const rows = times.map((time) => {
      const v = { ...base, ...hours[time.toISOString()] }
      return `(${quote(time.toISOString())}::timestamptz, ${v.temperature}, ${v.apparentTemperature}, ${sqlNumber(v.precipitationProbability)}, ${v.precipitation}, ${v.weatherCode}, ${v.windSpeed}, ${v.windDirection}, ${sqlNumber(v.windGusts)})`
    })
    statements.push(`
      with c as (
        insert into weather_cells
          (id, lat_idx, lon_idx, ele_band, latitude, longitude, timezone, fetched_at,
           next_refresh_at, nearest_need_at, last_demand_at, attempts, last_error, created_at, updated_at)
        values
          (${id}, ${cell.latIdx}, ${cell.lonIdx}, ${eleBand}, ${latitude}, ${longitude}, 'Europe/Paris',
           now() - interval '${forecast.fetchedHoursAgo ?? 0} hours', now() + interval '30 days', null, now(),
           1, 'e2e: pinned', now(), now())
        on conflict (lat_idx, lon_idx, ele_band) do update set
          timezone = excluded.timezone, fetched_at = excluded.fetched_at,
          next_refresh_at = excluded.next_refresh_at, last_demand_at = now(), attempts = 1,
          claimed_until = null, updated_at = now()
        returning id
      ), h as (
        insert into weather_hourly
          (cell_id, time, temperature, apparent_temperature, precipitation_probability,
           precipitation, weather_code, wind_speed, wind_direction, wind_gusts)
        select c.id, v.* from c, (values ${rows.join(',\n')}) as v(time, t, a, p, pr, w, ws, wd, wg)
        on conflict (cell_id, time) do update set
          temperature = excluded.temperature, apparent_temperature = excluded.apparent_temperature,
          precipitation_probability = excluded.precipitation_probability,
          precipitation = excluded.precipitation, weather_code = excluded.weather_code,
          wind_speed = excluded.wind_speed, wind_direction = excluded.wind_direction,
          wind_gusts = excluded.wind_gusts
      )
      insert into weather_daily (cell_id, date, sunrise, sunset)
      select c.id, d::date,
             (d::date + time '06:30') at time zone 'Europe/Paris',
             (d::date + time '20:30') at time zone 'Europe/Paris'
      from c, generate_series(current_date - 2, current_date + 11, interval '1 day') d
      on conflict (cell_id, date) do update set sunrise = excluded.sunrise, sunset = excluded.sunset;
    `)
  }
  psql(statements.join('\n'))
}

/**
 * Cells that exist and were never fetched — what the planner leaves behind a first pass, before the
 * worker has been through — pinned like the others: the page reads them as UNAVAILABLE.
 */
export function seedUnfetchedCells(cells: CellKey[]) {
  const unique = [...new Map(cells.map((c) => [keyOf(c), c])).values()]
  if (unique.length === 0) return
  psql(
    unique
      .map((cell) => {
        const id = randomInt(1, 2 ** 31) * 2 ** 20 + randomInt(0, 2 ** 20)
        return `insert into weather_cells
          (id, lat_idx, lon_idx, ele_band, latitude, longitude, timezone, fetched_at,
           next_refresh_at, nearest_need_at, last_demand_at, attempts, last_error, created_at, updated_at)
        values
          (${id}, ${cell.latIdx}, ${cell.lonIdx}, ${sqlNumber(cell.eleBand)}, ${centre(cell.latIdx)}, ${centre(cell.lonIdx)},
           'Europe/Paris', null, now() + interval '30 days', null, now(), 1, 'e2e: pinned', now(), now())
        on conflict (lat_idx, lon_idx, ele_band) do update set
          fetched_at = null, next_refresh_at = excluded.next_refresh_at, last_demand_at = now(),
          attempts = 1, claimed_until = null, updated_at = now();
        delete from weather_hourly where cell_id in
          (select id from weather_cells where lat_idx = ${cell.latIdx} and lon_idx = ${cell.lonIdx}
             and ele_band is not distinct from ${sqlNumber(cell.eleBand)});`
      })
      .join('\n')
  )
}

interface StoredPoint {
  lat: number
  lng: number
  ele: number
}

const pointsOf = (json: string): StoredPoint[] => {
  const parsed = JSON.parse(json || '[]') as unknown[]
  return parsed.flat() as StoredPoint[]
}

/** The cells the stored track of a GPX preview samples (short tracks: its first and last points), and its departure cell. */
export function previewCells(previewId: string): CellKey[] {
  const json = psql(
    `select coalesce(jsonb_agg(p), '[]'::jsonb) from gpx_previews g,
       jsonb_array_elements(g.tracks) t, jsonb_array_elements(t -> 'trackPoints') p
     where g.public_id = ${quote(previewId)}::uuid`
  )
  const points = pointsOf(json)
  const cells = points.map((p) => cellOf(p.lat, p.lng, p.ele))
  // The departure block reads the first point's cell without an altitude band.
  if (points.length > 0) cells.push(cellOf(points[0].lat, points[0].lng))
  return cells
}

/**
 * The cells a ride, a trip or a stage reads of one route: its track points with their altitude
 * band, and the departure cell (no band) of its first point.
 */
export function routeCells(teamSlug: string, routeSlug: string): CellKey[] {
  const json = psql(
    `select coalesce(jsonb_agg(p), '[]'::jsonb)
       from team_entities r
       join teams t on t.id = r.team_id
       join gpx_tracks g on g.route_id = r.id,
       jsonb_array_elements(g.track_points) p
      where t.slug = ${quote(teamSlug)} and r.slug = ${quote(routeSlug)}`
  )
  const points = pointsOf(json)
  const cells = points.map((p) => cellOf(p.lat, p.lng, p.ele))
  if (points.length > 0) cells.push(cellOf(points[0].lat, points[0].lng))
  return cells
}
