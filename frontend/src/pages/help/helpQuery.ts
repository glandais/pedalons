import { foldText } from '@/lib/headingSlug'

/**
 * One character, or only punctuation, is no query: the page keeps its usual summary
 * (docs/LEDGER_*.md WEB-370). Apart from `helpSearch` so that the home page can ask without
 * loading the help's texts.
 */
export function isHelpQuery(query: string): boolean {
  return (foldText(query).match(/[\p{L}\p{N}]/gu) ?? []).length >= 2
}
