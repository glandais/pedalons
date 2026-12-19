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

/** The groups' version of {@link carryIds}, kept under its name. */
export { carryIds as carryGroupIds } from '@/lib/carryIds'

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
