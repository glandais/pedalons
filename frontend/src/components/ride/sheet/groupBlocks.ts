import type { GroupRequest } from '@/api/dto'

/** The groups of a ride that ride the same route (or one group with none), shown together. */
export interface GroupBlock {
  key: string
  routeSlug?: string
  /** Indices in the form's groups, in the form's order. */
  indices: number[]
}

/**
 * Blocks in the order of their first group. A group without a route is a block of its own; groups
 * on the same route are one block. Computed on every render: a route change moves a group by itself.
 */
export function groupBlocks(
  groups: ReadonlyArray<Pick<GroupRequest, 'routeSlug'>>,
  /** A stable key per group (useGroupKeys): a block without a route then keeps its key when others move. */
  keys?: ReadonlyArray<string>
): GroupBlock[] {
  const blocks: GroupBlock[] = []
  const bySlug = new Map<string, GroupBlock>()
  groups.forEach((g, i) => {
    const slug = g.routeSlug || undefined // '' means « no route »
    if (!slug) {
      blocks.push({ key: `none:${keys?.[i] ?? i}`, indices: [i] })
      return
    }
    const block = bySlug.get(slug)
    if (block) {
      block.indices.push(i)
      return
    }
    const created: GroupBlock = { key: `route:${slug}`, routeSlug: slug, indices: [i] }
    bySlug.set(slug, created)
    blocks.push(created)
  })
  return blocks
}

/**
 * The groups in the order the sheet shows them (block after block): what the form must hold so
 * that the ride's page, and the reorder arrows, agree with the sheet. Identity when each block is
 * contiguous already.
 */
export function blockOrder(groups: ReadonlyArray<Pick<GroupRequest, 'routeSlug'>>): number[] {
  return groupBlocks(groups).flatMap((b) => b.indices)
}

export function inBlockOrder<T extends Pick<GroupRequest, 'routeSlug'>>(groups: T[]): T[] {
  return blockOrder(groups).map((i) => groups[i])
}

/** The id of a group's panel, for the « Modifier le groupe » button's aria-controls. */
export function groupPanelId(index: number) {
  return `sheet-group-${index}-fields`
}

/** The id of a group's arrow, where the focus goes back after the group moved. */
export function groupArrowId(index: number, direction: 'up' | 'down') {
  return `sheet-group-${index}-move-${direction}`
}

/** The id of a group's « Modifier le groupe » button, where the focus goes back when its panel closes. */
export function groupEditId(index: number) {
  return `sheet-group-${index}-edit-button`
}

/**
 * The groups once the group at `index` is moved up or down, or null when it has nowhere to go.
 * The sheet lays groups out block after block, so a move is by block: inside its block the group
 * swaps with its neighbour; at the edge of its block, it takes its whole block across the
 * neighbouring one (swapping with the neighbour group would change nothing that is seen).
 */
export function moveGroup<T extends Pick<GroupRequest, 'routeSlug'>>(
  groups: ReadonlyArray<T>,
  index: number,
  direction: 'up' | 'down'
): T[] | null {
  const blocks = groupBlocks(groups).map((b) => ({ ...b, indices: [...b.indices] }))
  const at = blocks.findIndex((b) => b.indices.includes(index))
  if (at < 0) return null
  const block = blocks[at]
  const position = block.indices.indexOf(index)
  const step = direction === 'up' ? -1 : 1
  const swapWithin = position + step
  if (swapWithin >= 0 && swapWithin < block.indices.length) {
    ;[block.indices[position], block.indices[swapWithin]] = [
      block.indices[swapWithin],
      block.indices[position],
    ]
  } else {
    const neighbour = at + step
    if (neighbour < 0 || neighbour >= blocks.length) return null
    ;[blocks[at], blocks[neighbour]] = [blocks[neighbour], blocks[at]]
  }
  return blocks.flatMap((b) => b.indices).map((i) => groups[i])
}

/** The id of a group's name field in the sheet, where the focus goes to a group just added. */
export function groupNameId(index: number) {
  return `sheet-group-${index}-name`
}
