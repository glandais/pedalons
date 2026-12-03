import { useState } from 'react'
import type { GroupRequest } from '@/api/dto'

interface Entry {
  group: GroupRequest
  key: string
}

/**
 * A key per group that follows the group, not its position: the group's id when it has one, else
 * the same object seen before (a move keeps the objects), else the same position when the group
 * was edited in place (the form then holds a new object). Anything else is a new group.
 */
export function reconcileGroupKeys(
  previous: ReadonlyArray<Entry>,
  groups: ReadonlyArray<GroupRequest>,
  fresh: () => string
): Entry[] {
  const taken = new Set<number>()
  const find = (match: (e: Entry) => boolean) => {
    const at = previous.findIndex((e, i) => !taken.has(i) && match(e))
    if (at >= 0) taken.add(at)
    return at >= 0 ? previous[at] : undefined
  }
  const byObject = groups.map((g) => find((e) => e.group === g))
  return groups.map((group, i) => {
    const same =
      byObject[i] ??
      (group.id ? find((e) => e.group.id === group.id) : undefined) ??
      (!group.id && previous[i] && !taken.has(i) && !previous[i].group.id
        ? (taken.add(i), previous[i])
        : undefined)
    return { group, key: same?.key ?? fresh() }
  })
}

/** The stable keys of the groups of a form, in the order of its groups. */
export function useGroupKeys(groups: GroupRequest[]): string[] {
  const [state, setState] = useState(() => {
    let n = 0
    return {
      n: groups.length,
      entries: groups.map((group) => ({ group, key: `g${n++}` })),
    }
  })
  let n = state.n
  const entries = reconcileGroupKeys(state.entries, groups, () => `g${n++}`)
  const same =
    entries.length === state.entries.length &&
    entries.every((e, i) => e.group === state.entries[i].group && e.key === state.entries[i].key)
  if (!same) setState({ n, entries })
  return entries.map((e) => e.key)
}
