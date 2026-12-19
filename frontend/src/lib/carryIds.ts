/** A ride's group or a trip's stage, as a form holds it: without an id until the server gives one. */
interface NamedChild {
  id?: string
  name: string
}

/**
 * Where the ids the server gave to the children it created (a ride's groups, a trip's stages) go in the form.
 *
 * `sent` is the list that went out — after the filter of the empty names, so its positions are not
 * the form's — and `created` the children the server answered with, in the same order. A child sent
 * with no id gets the id found at its position; the form may have moved on while the save was in
 * flight, so a child is only given an id when it still has none and still bears the sent name, and
 * is otherwise looked for by name among those without one. Without this carry-over, the next save
 * would send the child again with no id and the server would create it twice.
 *
 * Returns the form's indices and the ids to set there.
 */
export function carryIds(
  sent: readonly NamedChild[],
  created: ReadonlyArray<{ id: string }>,
  current: readonly NamedChild[]
): Map<number, string> {
  const result = new Map<number, string>()
  // The positions of the named children in the form, in the order they were sent
  const named = current.flatMap((child, index) => (child.name.trim() ? [index] : []))
  sent.forEach((child, position) => {
    const id = created[position]?.id
    if (child.id || !id) return
    const free = (index: number | undefined): index is number =>
      index !== undefined &&
      !current[index]?.id &&
      !result.has(index) &&
      current[index]?.name === child.name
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
