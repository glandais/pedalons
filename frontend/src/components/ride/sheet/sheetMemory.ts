import type { CreatedHere } from './useSheetRouteCreation'

/**
 * The routes made for a ride while its sheet was open, kept in the tab for that ride: the sheet is
 * left and reopened (the address changes when the ride is first saved, a reload) and « created for
 * this ride » must survive it, since the API does not say so (ledger `API-246`). `sessionStorage`
 * dies with the tab, which is all the memory the question « Garder ce parcours ? » is allowed.
 */
const PREFIX = 'pedalons.sheet.createdHere.'
/** Before the ride exists, under no id. */
const NEW = 'new'

const storage = (): Storage | undefined => {
  try {
    return typeof window === 'undefined' ? undefined : window.sessionStorage
  } catch {
    return undefined
  }
}

export function loadCreatedHere(rideId: string | undefined): Map<string, CreatedHere> {
  // A sheet on a new ride starts empty: what a left creation kept is not this ride's
  if (!rideId) return new Map()
  try {
    const raw = storage()?.getItem(PREFIX + rideId)
    const entries = raw ? (JSON.parse(raw) as Array<[string, CreatedHere]>) : []
    return new Map(entries)
  } catch {
    return new Map()
  }
}

export function saveCreatedHere(rideId: string | undefined, map: ReadonlyMap<string, CreatedHere>) {
  try {
    const key = PREFIX + (rideId ?? NEW)
    if (map.size === 0) storage()?.removeItem(key)
    else storage()?.setItem(key, JSON.stringify([...map]))
  } catch {
    // Storage full or refused: the memory of this opening alone remains
  }
}

/** The ride was just created: what was made before it had an id is now under its id. */
export function moveCreatedHere(rideId: string) {
  try {
    const raw = storage()?.getItem(PREFIX + NEW)
    if (!raw) return
    storage()?.setItem(PREFIX + rideId, raw)
    storage()?.removeItem(PREFIX + NEW)
  } catch {
    // See saveCreatedHere
  }
}

/** The ride is deleted: nothing is left to ask about. */
export function forgetCreatedHere(rideId: string) {
  try {
    storage()?.removeItem(PREFIX + rideId)
  } catch {
    // See saveCreatedHere
  }
}
