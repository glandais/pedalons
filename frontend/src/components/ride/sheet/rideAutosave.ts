import type { GroupRequest, RideRequest } from '@/api/dto'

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
