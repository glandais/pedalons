// How hard each stretch of a route rides, the grade and the wind taken together (ledger WEB-247):
// the speed a lone rider holds at a constant power on it (Martin et al. 1998's power balance, the
// wind as an apparent wind), said back as the grade that would give that speed in a calm — the
// « equivalent grade », a percentage a rider reads without being told what it means. A 5 % climb
// with 18 km/h behind rides like 4.6 %, a flat road with 29 km/h in the face like 3.4 %.
//
// The rider's constants only put the wind and the grade on one scale: they do not predict a speed.
import type { TrackDto } from '@/api/dto'
import type { PointWind } from './weatherOnRoute'
import { chainedDistances } from './weatherOnRoute'

type Tracks = Pick<TrackDto, 'line'>[]

/** A cyclosportive rider alone: power at the pedals (W), rider and bike (kg), position on the hoods (m²). */
export const RIDER = {
  power: 200,
  mass: 85,
  cda: 0.32,
  crr: 0.004,
  /** Drivetrain efficiency (Martin et al. 1998). */
  efficiency: 0.976,
  /** Air density, kg/m³, sea level at about 15 °C. */
  rho: 1.2,
} as const

const G = 9.81

/**
 * The wind forecast at 10 m, weakened to what a rider meets about 1 m above the road. A choice, not
 * a sourced value (ledger WEB-247).
 */
export const WIND_AT_RIDER = 0.75

/** Half the length the grade is read over: a sustained effort, not the GPS altitude's noise. */
export const GRADE_HALF_WINDOW = 150

/** From this equivalent grade down, %, the « easy » colour is full: below it one hardly pedals. */
export const DIFFICULTY_EASY_AT = -3

/**
 * The ground speed, m/s, at `RIDER.power` on a grade (a fraction, 0.05 for 5 %) with a wind whose
 * component in the face is `head` and across is `cross` (m/s). Bisection on the power balance,
 * which grows with the speed wherever it reaches the rider's power.
 */
export function speedAt(grade: number, head = 0, cross = 0): number {
  const { power, mass, cda, crr, efficiency, rho } = RIDER
  const theta = Math.atan(grade)
  const resist = mass * G * (Math.sin(theta) + crr * Math.cos(theta))
  const target = power * efficiency
  const demand = (v: number) => {
    const along = v + head
    const air = Math.hypot(along, cross)
    return v * (resist + 0.5 * rho * cda * air * along)
  }
  let lo = 0.1
  let hi = 40
  for (let k = 0; k < 60; k++) {
    const mid = (lo + hi) / 2
    if (demand(mid) < target) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

/**
 * The grade, %, that gives the speed `v` (m/s) in a calm at the rider's power — closed form:
 * m·g·(sin θ + Crr·cos θ) = P·η / v − ½·ρ·CdA·v².
 */
export function equivalentGrade(v: number): number {
  const { power, mass, cda, crr, efficiency, rho } = RIDER
  const force = (power * efficiency) / v - 0.5 * rho * cda * v * v
  const k = Math.hypot(1, crr)
  const s = Math.max(-1, Math.min(1, force / (mass * G * k)))
  return Math.tan(Math.asin(s) - Math.atan(crr)) * 100
}

/** The equivalent grade, %, of a stretch: its grade (a fraction) and the wind as the rider meets it. */
export function difficultyOf(grade: number, wind: PointWind | undefined): number {
  const w = wind ? (wind.speed / 3.6) * WIND_AT_RIDER : 0
  // `alignment` is 1 with the wind behind: the component in the face is its opposite
  const head = wind ? -w * wind.alignment : 0
  const cross = wind ? w * Math.sqrt(Math.max(0, 1 - wind.alignment ** 2)) : 0
  return equivalentGrade(speedAt(grade, head, cross))
}

/**
 * The grade of the segment each point starts (one array per track, same indexes as the geometry),
 * a fraction, read between the points ±`GRADE_HALF_WINDOW` around its midpoint on the track's own
 * distance — an altitude difference over at least a few hundred metres. Undefined without an
 * altitude at both ends. The backend reads a climb's maximum gradient the same way
 * (`SmoothedGrades.java`, docs/LEDGER_*.md API-304): change both, and the app's, together.
 */
export function smoothedGrades(tracks: Tracks): (number | undefined)[][] {
  const chained = chainedDistances(tracks)
  return tracks.map((track, t) => {
    const points = track.line.coordinates
    const distances = chained[t]
    const n = points.length
    const grades: (number | undefined)[] = []
    let a = 0
    let b = 0
    for (let i = 0; i < n - 1; i++) {
      const middle = (distances[i] + distances[i + 1]) / 2
      while (a < i && middle - distances[a + 1] >= GRADE_HALF_WINDOW) a++
      if (b < i + 1) b = i + 1
      while (b < n - 1 && distances[b] - middle < GRADE_HALF_WINDOW) b++
      const run = distances[b] - distances[a]
      const rise = (points[b][2] ?? NaN) - (points[a][2] ?? NaN)
      grades.push(run > 0 && Number.isFinite(rise) ? rise / run : undefined)
    }
    if (n > 0) grades.push(n > 1 ? grades[n - 2] : undefined)
    return grades
  })
}

/**
 * The grade, %, of the segment each point starts (one array per track), smoothed as the difficulty
 * reads it (`smoothedGrades`): what the « Pente » mode draws, climbs, flats and descents alike, on
 * the map and on the profile (docs/LEDGER_*.md WEB-281).
 */
export function pointGrades(tracks: Tracks): (number | undefined)[][] {
  return smoothedGrades(tracks).map((grades) =>
    grades.map((grade) => (grade === undefined ? undefined : grade * 100))
  )
}

/**
 * The equivalent grade, %, of every point (one array per track); undefined where the grade or the
 * wind is unknown — the grade alone would pass for a difficulty in a calm (docs/LEDGER_*.md WEB-247).
 */
export function pointDifficulties(
  tracks: Tracks,
  winds: (PointWind | undefined)[][]
): (number | undefined)[][] {
  return smoothedGrades(tracks).map((grades, t) =>
    grades.map((grade, i) => {
      const wind = winds[t]?.[i]
      return grade === undefined || !wind ? undefined : difficultyOf(grade, wind)
    })
  )
}
