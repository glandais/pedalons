import type { GroupRequest, RideRequest } from '@/api/dto'
import { CreateRideBody } from '@/api/zod/rides/rides.zod'

/** A group with a name is sent; the others are dropped, as the previous form always did. */
export function namedGroups(groups: readonly GroupRequest[]): GroupRequest[] {
  return groups.filter((group) => group.name.trim())
}

/**
 * What decides whether the ride changed since the last save: the request as it would be sent, minus
 * the groups' ids. The ids the server hands back after a save are carried into the form
 * (`carryGroupIds`) without being a change of their own, or each save would call for another.
 */
export function autosaveSignature(values: RideRequest): string {
  return JSON.stringify({
    ...values,
    groups: namedGroups(values.groups).map((group) => ({ ...group, id: undefined })),
  })
}

/**
 * Where the ids the server gave to the groups it created go in the form.
 *
 * `sent` is the list that went out — after the filter of the empty names, so its positions are not
 * the form's — and `created` the groups the server answered with, in the same order. A group sent
 * with no id gets the id found at its position; the form may have moved on while the save was in
 * flight, so a group is only given an id when it still has none and still bears the sent name, and
 * is otherwise looked for by name among those without one. Without this carry-over, the next save
 * would send the group again with no id and the server would create it twice.
 *
 * Returns the form's indices and the ids to set there.
 */
export function carryGroupIds(
  sent: readonly GroupRequest[],
  created: ReadonlyArray<{ id: string }>,
  current: readonly GroupRequest[]
): Map<number, string> {
  const result = new Map<number, string>()
  // The positions of the named groups in the form, in the order they were sent
  const named = current.flatMap((group, index) => (group.name.trim() ? [index] : []))
  sent.forEach((group, position) => {
    const id = created[position]?.id
    if (group.id || !id) return
    const free = (index: number | undefined): index is number =>
      index !== undefined &&
      !current[index]?.id &&
      !result.has(index) &&
      current[index]?.name === group.name
    const atPosition = named[position]
    if (free(atPosition)) {
      result.set(atPosition, id)
      return
    }
    const byName = current.findIndex((_, index) => free(index))
    if (byName >= 0) result.set(byName, id)
  })
  return result
}

/** What the foot names when the form refuses the ride: the fields the sheet knows by name. */
export type InvalidField = 'name' | 'dateTime' | 'startPlaceId' | 'groups' | 'other'

const KNOWN_FIELDS: readonly InvalidField[] = ['name', 'dateTime', 'startPlaceId', 'groups']

/**
 * The fields of `values` the form refuses, in the order of the sheet (docs/LEDGER_*.md WEB-268):
 * the foot says « il manque le lieu de départ » where the form would only grey a button. Empty when
 * the values are accepted.
 */
export function invalidFields(values: RideRequest): InvalidField[] {
  const result = CreateRideBody.safeParse(values)
  if (result.success) return []
  const found = new Set<InvalidField>()
  for (const issue of result.error.issues) {
    const head = String(issue.path[0] ?? '')
    // « il manque le nom » says a name is absent: a name that is too long is another refusal
    if (head === 'name' && issue.code !== 'too_small' && issue.code !== 'invalid_type') {
      found.add('other')
      continue
    }
    found.add(KNOWN_FIELDS.find((field) => field === head) ?? 'other')
  }
  return [...KNOWN_FIELDS, 'other' as const].filter((field) => found.has(field))
}
