/**
 * The id of a heading from its plain text (docs/LEDGER_*.md WEB-370). Shared by the remark plugin
 * that sets the ids and by the help search that links to them: one function, so both always agree.
 */

/** Prefixed so that no id of a page's shell (`#meteo`, `#search`…) can collide with a heading. */
export const HEADING_ID_PREFIX = 'section-'

/** Lower case, accents removed, ligatures spelled out: what matching and slugs compare. */
export function foldText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
}

export function headingSlug(text: string): string {
  const slug = foldText(text)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return HEADING_ID_PREFIX + (slug || 'titre')
}

/** One per page: a heading met again gets `-2`, `-3`… */
export function createHeadingSlugger(): (text: string) => string {
  const seen = new Map<string, number>()
  return (text) => {
    const base = headingSlug(text)
    const count = (seen.get(base) ?? 0) + 1
    seen.set(base, count)
    return count === 1 ? base : `${base}-${count}`
  }
}
