// Kept free of kdbush/geokdbush (and so of the map vendor chunk): pages that only need a colour or
// a distance import this module; mapUtils re-exports it.
// Color calculation (matching biketeam single-map.js `getColor`)
const NEUTRAL_HUE = 210
// Hue ramp: 0% grade → 85 (green), 18% grade → -105 (which wraps to 255 = red/magenta), passing
// through yellow/orange/red for the usual 3–10% range. MAX_HUE stays negative on purpose; the
// `+ 360` below wraps it back into a valid CSS hue only after the linear interpolation.
const MIN_HUE = 85
const MAX_HUE = -105
const SATURATION = '86%'
const LIGHTNESS = '62%'
export const NEUTRAL_COLOR = `hsl(${NEUTRAL_HUE},${SATURATION},${LIGHTNESS})`

// Calculate color based on gradient
export function getColorFromGradient(gradient: number): string {
  if (gradient === 0) return NEUTRAL_COLOR

  // Map gradient (0% to 18%) to hue (MIN_HUE to MAX_HUE)
  const normalizedGradient = Math.min(18, Math.max(0, gradient))
  let hue = Math.round(MIN_HUE + (normalizedGradient / 18.0) * (MAX_HUE - MIN_HUE))

  // Clamp into [MAX_HUE, MIN_HUE] before wrapping negatives back into [0, 360).
  hue = Math.min(MIN_HUE, Math.max(MAX_HUE, hue))

  if (hue < 0) {
    hue = hue + 360
  }

  return `hsl(${hue},${SATURATION},${LIGHTNESS})`
}

// Simple distance calculation (Haversine formula)
export function distance(lng1: number, lat1: number, lng2: number, lat2: number): number {
  const R = 6371000 // Earth radius in meters
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLon = ((lng2 - lng1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}
