import { UnitSystem } from '@/api/dto'

// Conversion constants
const KM_TO_MI = 0.621371
const M_TO_FT = 3.28084
const KMH_TO_MPH = 0.621371

/**
 * The unit of each quantity in a unit system. Callers test the unit of the quantity they show
 * (`config.distanceUnit === 'mi'`), never the system's name: `UK` mixes miles and feet with °C and
 * mm (docs/LEDGER_*.md API-103).
 */
export interface UnitConfig {
  distanceUnit: 'km' | 'mi'
  elevationUnit: 'm' | 'ft'
  speedUnit: 'km/h' | 'mph'
  temperatureUnit: '°C' | '°F'
  precipitationUnit: 'mm' | 'in'
  distanceMultiplier: number // from meters
  elevationMultiplier: number // from meters
  speedMultiplier: number // from km/h
}

const METRIC_CONFIG: UnitConfig = {
  distanceUnit: 'km',
  elevationUnit: 'm',
  speedUnit: 'km/h',
  temperatureUnit: '°C',
  precipitationUnit: 'mm',
  distanceMultiplier: 0.001, // meters to km
  elevationMultiplier: 1,
  speedMultiplier: 1,
}

const MILES_AND_FEET = {
  distanceUnit: 'mi',
  elevationUnit: 'ft',
  speedUnit: 'mph',
  distanceMultiplier: KM_TO_MI / 1000, // meters to miles
  elevationMultiplier: M_TO_FT,
  speedMultiplier: KMH_TO_MPH,
} as const

const UNIT_CONFIGS: Record<UnitSystem, UnitConfig> = {
  METRIC: METRIC_CONFIG,
  IMPERIAL: { ...MILES_AND_FEET, temperatureUnit: '°F', precipitationUnit: 'in' },
  // Miles, mph and feet, but the weather in °C and mm.
  UK: { ...MILES_AND_FEET, temperatureUnit: '°C', precipitationUnit: 'mm' },
}

export function getUnitConfig(unitSystem: UnitSystem): UnitConfig {
  // A value this build does not know (a newer contract) reads as metric.
  return UNIT_CONFIGS[unitSystem] ?? METRIC_CONFIG
}

/** No-break space (U+00A0), between a value and its unit (docs/BRANDING.md §8.3). */
export const NBSP = '\u00a0'

/**
 * Intl's output with its narrow no-break spaces (U+202F, the French thousands separator CLDR
 * writes) turned into ordinary no-break spaces (U+00A0): « 1 240 m », « 1 200,00 € » — the decision
 * of 2026-11-12 (KIT §9), shared with the app. A narrow space reads « 1240 » in bold with the
 * system fonts. Only for numbers: an English time keeps CLDR's space before « AM ».
 */
export function normalGroupSpaces(formatted: string): string {
  return formatted.replace(/\u202f/g, NBSP)
}

const decimalFormats = new Map<string, Intl.NumberFormat>()

/**
 * A number in the language of the interface, to a fixed number of decimals: « 92,4 » and « 1 240 »
 * (no-break space, U+00A0, `normalGroupSpaces`) in French, « 92.4 » and « 1,240 » in English
 * (docs/LEDGER_*.md WEB-167, D13). Cached per language: a chart formats hundreds of labels.
 */
export function formatNumber(value: number, locale: string, fractionDigits: number = 0): string {
  const key = `${locale}/${fractionDigits}`
  let format = decimalFormats.get(key)
  if (!format) {
    format = new Intl.NumberFormat(locale, {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    })
    decimalFormats.set(key, format)
  }
  // `+ 0` folds -0 into 0: « -0 m » reads as a bug.
  return normalGroupSpaces(format.format((fractionDigits === 0 ? Math.round(value) : value) + 0))
}

/** A value and its unit, bound by a no-break space: « 92,4 km » never splits at a line end. */
export function withUnit(value: string, symbol: string): string {
  return `${value}${NBSP}${symbol}`
}

/** A route's length, to the tenth, without its unit: « 92,4 » (fr), « 28.8 » (mi, en). */
export function formatDistance(meters: number, unitSystem: UnitSystem, locale: string): string {
  const config = getUnitConfig(unitSystem)
  return formatNumber(meters * config.distanceMultiplier, locale, 1)
}

/** A climb or an altitude, to the unit, without its unit: « 1 240 » (fr), « 4,068 » (ft, en). */
export function formatElevation(meters: number, unitSystem: UnitSystem, locale: string): string {
  const config = getUnitConfig(unitSystem)
  return formatNumber(meters * config.elevationMultiplier, locale)
}

/** A speed, to the unit, without its unit: « 25 », « 16 » (mph). */
export function formatSpeed(kmh: number, unitSystem: UnitSystem, locale: string): string {
  const config = getUnitConfig(unitSystem)
  return formatNumber(kmh * config.speedMultiplier, locale)
}

/** « 92,4 km », « 28.8 mi » — the one rendering of a distance (`useUnits().distance`). */
export function distanceText(meters: number, unitSystem: UnitSystem, locale: string): string {
  return withUnit(
    formatDistance(meters, unitSystem, locale),
    getUnitConfig(unitSystem).distanceUnit
  )
}

/**
 * A round distance, to the unit: « 15 km », « 9 mi ». For a search radius, never a route's length,
 * which keeps its tenth (`distanceText`).
 */
export function wholeDistanceText(meters: number, unitSystem: UnitSystem, locale: string): string {
  const config = getUnitConfig(unitSystem)
  return withUnit(formatNumber(meters * config.distanceMultiplier, locale), config.distanceUnit)
}

/** « 1 240 m », « 4,068 ft » (`useUnits().elevation`). */
export function elevationText(meters: number, unitSystem: UnitSystem, locale: string): string {
  return withUnit(
    formatElevation(meters, unitSystem, locale),
    getUnitConfig(unitSystem).elevationUnit
  )
}

/** A short horizontal length, to the unit: « 150 m », « 492 ft » (`useUnits().shortDistance`). */
export function shortDistanceText(meters: number, unitSystem: UnitSystem, locale: string): string {
  const config = getUnitConfig(unitSystem)
  return withUnit(formatNumber(meters * config.elevationMultiplier, locale), config.elevationUnit)
}

/** « 25 km/h », « 16 mph » (`useUnits().speed`). */
export function speedText(kmh: number, unitSystem: UnitSystem, locale: string): string {
  return withUnit(formatSpeed(kmh, unitSystem, locale), getUnitConfig(unitSystem).speedUnit)
}

/**
 * A whole percentage: « 60 % ». The no-break space before « % » holds in English too — the app's
 * rendering (`AppFormatters.formatPercent`), kept by `contracts/format-cases.json`.
 */
export function formatPercent(percent: number, locale: string): string {
  return withUnit(formatNumber(percent, locale), '%')
}

/** A gradient, to the tenth: « 6,5 % » (fr), « 6.5 % » (en) — the app's `formatGrade`. */
export function formatGrade(percent: number, locale: string): string {
  // A hair under zero rounds to 0, never to « -0,0 % »
  return withUnit(formatNumber(Math.abs(percent) < 0.05 ? 0 : percent, locale, 1), '%')
}

/**
 * A temperature from the API (always °C) in the reader's unit system, rounded to the degree:
 * °F for IMPERIAL, °C for METRIC and UK. Degrees are shown whole — a forecast is not precise to
 * the tenth.
 */
export function temperatureToDisplay(celsius: number, unitSystem: UnitSystem): number {
  const fahrenheit = getUnitConfig(unitSystem).temperatureUnit === '°F'
  const value = fahrenheit ? (celsius * 9) / 5 + 32 : celsius
  // `+ 0` folds -0 into 0: « -0 °C » reads as a bug.
  return Math.round(value) + 0
}

export function formatTemperature(celsius: number, unitSystem: UnitSystem): string {
  return temperatureToDisplay(celsius, unitSystem).toString()
}

/**
 * A range of temperatures, without its unit: « 9–13 » (an en dash, no spaces — the app's
 * `AppFormatters.formatTemperatureRange`), or the one value when both ends round to the same
 * degree in the reader's units (docs/LEDGER_*.md WEB-167, R2).
 */
export function formatTemperatureRange(
  minCelsius: number,
  maxCelsius: number,
  unitSystem: UnitSystem
): string {
  const low = temperatureToDisplay(Math.min(minCelsius, maxCelsius), unitSystem)
  const high = temperatureToDisplay(Math.max(minCelsius, maxCelsius), unitSystem)
  return low === high ? String(high) : `${low}\u2013${high}`
}

const MM_PER_INCH = 25.4

/**
 * An amount of precipitation from the API (always mm) in the reader's unit system and language:
 * « 1,2 » mm in French, « 1.2 » in English (METRIC and UK), inches to the hundredth for IMPERIAL
 * (« 0.05 ») — a tenth of an inch is 2.5 mm, too coarse for a shower.
 */
export function formatPrecipitation(mm: number, unitSystem: UnitSystem, locale?: string): string {
  const imperial = getUnitConfig(unitSystem).precipitationUnit === 'in'
  const digits = imperial ? 2 : 1
  return normalGroupSpaces(
    new Intl.NumberFormat(locale, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(imperial ? mm / MM_PER_INCH : mm)
  )
}

// Round to avoid floating-point precision issues (e.g., 25.000000000000004)
function round(value: number, decimals: number = 2): number {
  const factor = Math.pow(10, decimals)
  return Math.round(value * factor) / factor
}

// Parse display value to number, returning undefined for empty/invalid input
function parseDisplayValue(displayVal: string | number | undefined): number | undefined {
  if (displayVal === '' || displayVal === undefined) return undefined
  const num = typeof displayVal === 'number' ? displayVal : parseFloat(displayVal)
  return isNaN(num) ? undefined : num
}

// Generic conversion: internal value to display value
function toDisplay(value: number | undefined, multiplier: number): number | undefined {
  if (value === undefined) return undefined
  return round(value * multiplier)
}

// Generic conversion: display value to internal value
function fromDisplay(
  displayVal: string | number | undefined,
  multiplier: number
): number | undefined {
  const num = parseDisplayValue(displayVal)
  if (num === undefined) return undefined
  return round(num / multiplier)
}

// Speed conversion helpers (internal: km/h)
export function speedToDisplay(
  kmh: number | undefined,
  unitSystem: UnitSystem
): number | undefined {
  // To the tenth: 25 km/h reads 15.5 mph, not 15.53 (docs/LEDGER_*.md WEB-187). The stored speed
  // only changes if the field is edited.
  if (kmh === undefined) return undefined
  return round(kmh * getUnitConfig(unitSystem).speedMultiplier, 1)
}

/** The decimal separator of a language, for a number field: « , » in French, « . » in English. */
export function decimalSeparator(locale: string): string {
  return (
    new Intl.NumberFormat(locale).formatToParts(1.5).find((p) => p.type === 'decimal')?.value ?? '.'
  )
}

export function speedFromDisplay(
  displayVal: string | number | undefined,
  unitSystem: UnitSystem
): number | undefined {
  return fromDisplay(displayVal, getUnitConfig(unitSystem).speedMultiplier)
}

// Distance conversion helpers (internal: meters)
export function distanceToDisplay(
  meters: number | undefined,
  unitSystem: UnitSystem
): number | undefined {
  return toDisplay(meters, getUnitConfig(unitSystem).distanceMultiplier)
}

export function distanceFromDisplay(
  displayVal: string | number | undefined,
  unitSystem: UnitSystem
): number | undefined {
  return fromDisplay(displayVal, getUnitConfig(unitSystem).distanceMultiplier)
}

// Elevation conversion helpers (internal: meters)
export function elevationToDisplay(
  meters: number | undefined,
  unitSystem: UnitSystem
): number | undefined {
  return toDisplay(meters, getUnitConfig(unitSystem).elevationMultiplier)
}

export function elevationFromDisplay(
  displayVal: string | number | undefined,
  unitSystem: UnitSystem
): number | undefined {
  return fromDisplay(displayVal, getUnitConfig(unitSystem).elevationMultiplier)
}

const FILE_SIZE_UNITS = ['byte', 'kilobyte', 'megabyte', 'gigabyte'] as const

/**
 * The size of a file, in decimal (SI) units as the platforms' file managers show it: « 240 ko »,
 * « 2,4 Mo » in French, « 240 kB » in English. One decimal below 10, none above — enough to tell
 * two files apart without reading like a measurement. docs/LEDGER_*.md API-7.
 */
export function formatFileSize(bytes: number, locale: string): string {
  let value = bytes
  let unit = 0
  while (unit < FILE_SIZE_UNITS.length - 1 && Math.round(value) >= 1000) {
    value /= 1000
    unit++
  }
  const fractionDigits = unit === 0 || value >= 9.95 ? 0 : 1
  return normalGroupSpaces(
    new Intl.NumberFormat(locale, {
      style: 'unit',
      unit: FILE_SIZE_UNITS[unit],
      unitDisplay: 'short',
      maximumFractionDigits: fractionDigits,
      minimumFractionDigits: 0,
    }).format(value)
  )
}
