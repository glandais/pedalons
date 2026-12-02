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
export function groupBlocks(groups: ReadonlyArray<Pick<GroupRequest, 'routeSlug'>>): GroupBlock[] {
  const blocks: GroupBlock[] = []
  const bySlug = new Map<string, GroupBlock>()
  groups.forEach((g, i) => {
    const slug = g.routeSlug || undefined // '' means « no route »
    if (!slug) {
      blocks.push({ key: `none:${i}`, indices: [i] })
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
