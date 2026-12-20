import type { TFunction } from 'i18next'
import type { Locale } from '@/config/paths'
import { createHeadingSlugger, foldText } from '@/lib/headingSlug'
import { HELP_PAGES, isHelpPageAvailable, type HelpPage } from './helpCatalog'
import { helpContent } from './helpContent'
import { isHelpQuery } from './helpQuery'

export { isHelpQuery }

/**
 * The help centre's search engine, in the browser: no backend (docs/LEDGER_*.md WEB-370). Pure
 * functions, no React. The texts are the Markdown of `helpContent`, split into sections (the intro,
 * then one per `##` or `###`), indexed once per locale on first use.
 */

export interface ExcerptSegment {
  text: string
  /** The segment is what the query matched: shown in a `<mark>`. */
  match: boolean
}

export interface HelpSearchResult {
  page: HelpPage
  /** The section the match is in, when it is in one rather than in the page's title. */
  section: { heading: string; anchor: string } | null
  excerpt: ExcerptSegment[]
}

interface Word {
  /** Folded: lower case, no accent. */
  w: string
  /** Offsets in the original text. */
  start: number
  end: number
}

interface Field {
  text: string
  words: Word[]
}

export interface IndexedSection {
  heading: string
  /** The id the page's heading carries (`MarkdownDisplay`'s `headingAnchors`); none for the intro. */
  anchor: string | null
  headingField: Field
  body: Field
}

interface IndexedPage {
  page: HelpPage
  title: Field
  summary: Field
  sections: IndexedSection[]
}

export interface HelpIndex {
  pages: IndexedPage[]
  /** Every folded word of the help, for the typo fallback. */
  vocabulary: string[]
}

// --- Folding and tokenising ---

/** Folds with a map from each folded character to its offset in `text` (ligatures change length). */
export function tokenize(text: string): Word[] {
  let folded = ''
  const map: number[] = []
  for (let i = 0; i < text.length; i++) {
    const piece = foldText(text[i]!)
    for (let j = 0; j < piece.length; j++) map.push(i)
    folded += piece
  }
  const words: Word[] = []
  // « e-mail » is one word, spelled « email » or not: the texts use both.
  for (const m of folded.matchAll(/(?<![\p{L}\p{N}])e-mail[\p{L}\p{N}]*|[\p{L}\p{N}]+/gu)) {
    words.push({
      w: m[0].replace('-', ''),
      start: map[m.index]!,
      end: map[m.index + m[0].length - 1]! + 1,
    })
  }
  return words
}

function field(text: string): Field {
  return { text, words: tokenize(text) }
}

// --- Markdown to plain text ---

function plainInline(text: string): string {
  return text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/(?<![\p{L}\p{N}])_([^_]+)_(?![\p{L}\p{N}])/gu, '$1')
    .replace(/\\([\\`*_{}[\]()#+\-.!|>])/g, '$1')
}

function plainBlock(line: string): string {
  return plainInline(
    line
      .replace(/^\s*>\s?/, '')
      .replace(/^\s*([-*+]|\d+[.)])\s+/, '')
      .replace(/^\s*\|/, '')
      .replace(/\|/g, ' ')
  )
}

const isRule = (line: string) => /^\s*([-*_])(\s*\1){2,}\s*$/.test(line)
const isTableSeparator = (line: string) => /^[\s|:-]+$/.test(line) && line.includes('-')

interface RawSection {
  heading: string
  anchor: string | null
  lines: string[]
}

/** The intro, then a section per `##` or `###`; every heading counts for the anchors' numbering. */
export function splitSections(markdown: string): RawSection[] {
  const slug = createHeadingSlugger()
  const sections: RawSection[] = [{ heading: '', anchor: null, lines: [] }]
  let fenced = false
  for (const line of markdown.split(/\r?\n/)) {
    if (/^\s*```/.test(line)) {
      fenced = !fenced
      continue
    }
    const m = fenced ? null : /^ {0,3}(#{1,6})[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/.exec(line)
    if (!m) {
      sections[sections.length - 1]!.lines.push(line)
      continue
    }
    const heading = plainInline(m[2]!).trim()
    const anchor = slug(heading)
    if (m[1]!.length === 2 || m[1]!.length === 3) sections.push({ heading, anchor, lines: [] })
  }
  return sections
}

function bodyText(lines: string[]): string {
  return (
    lines
      // A line with a variable (`{{mcpUrl}}`) is the deployment's, the index is everyone's.
      .filter((line) => !line.includes('{{'))
      .filter((line) => line.trim() !== '' && !isRule(line) && !isTableSeparator(line))
      .map(plainBlock)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
  )
}

// --- Index ---

const indexes = new Map<Locale, HelpIndex>()

/**
 * Built once per locale, on the first search. The help is immutable public data, so the index is
 * shared between requests on the server; nothing per request may be kept in it.
 */
export function getHelpIndex(locale: Locale, t: TFunction): HelpIndex {
  const cached = indexes.get(locale)
  if (cached) return cached
  const vocabulary = new Set<string>()
  const keep = (f: Field) => f.words.forEach(({ w }) => vocabulary.add(w))
  const pages = HELP_PAGES.map((page): IndexedPage => {
    const title = field(t(`help.pages.${page.id}.title`))
    const summary = field(t(`help.pages.${page.id}.summary`))
    const sections = splitSections(helpContent(page.id, locale)).map(
      ({ heading, anchor, lines }): IndexedSection => ({
        heading,
        anchor,
        headingField: field(heading),
        body: field(bodyText(lines)),
      })
    )
    keep(title)
    keep(summary)
    for (const s of sections) {
      keep(s.headingField)
      keep(s.body)
    }
    return { page, title, summary, sections }
  })
  const index = { pages, vocabulary: [...vocabulary] }
  indexes.set(locale, index)
  return index
}

/** For the tests: forget the indexes built so far. */
export function resetHelpIndex(): void {
  indexes.clear()
}

// --- Query ---

export const STOP_WORDS: Record<Locale, ReadonlySet<string>> = {
  fr: new Set(
    `a au aux avec ce ces c d de des du en et est il elle je j l la le les leur lui m me mes mon
    n ne nos notre nous on ou par pas pour qu que quel quelle quelles quels qui s sa se ses son sur
    t ta te tes ton tu un une vos votre vous y comment pourquoi quand combien ou peut peux puis
    dois faire fait ma dans cette cet sans`.split(/\s+/)
  ),
  en: new Set(
    `a an and are as at be by can do does for from how i in is it its my of on or s t that the
    to what when where which who why with you your don am me we our this if`.split(/\s+/)
  ),
}

interface Term {
  /** Folded, as typed: a word starting with it matches. */
  text: string
  /** `text` without a trailing plural `s` or `x` (4 letters up): matches as a whole word only. */
  stem: string
  /** The words a typo falls back to, once nothing in the help starts with the term. */
  fuzzy: ReadonlySet<string> | null
}

function queryWords(query: string): string[] {
  return tokenize(query).map(({ w }) => w)
}

/** Edit distance of at most 1 (a substitution, an insertion, a deletion, a swap of two letters). */
export function withinOneEdit(a: string, b: string): boolean {
  if (a === b) return true
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i++
  if (a.length === b.length) {
    if (a.slice(i + 1) === b.slice(i + 1)) return true
    return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2)
  }
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1)
}

function buildTerms(query: string, locale: Locale, index: HelpIndex): Term[] {
  const words = queryWords(query)
  const meaningful = words.filter((w) => !STOP_WORDS[locale].has(w))
  // A lone letter would match every word starting with it.
  const longer = meaningful.filter((w) => w.length > 1)
  const kept = longer.length > 0 ? longer : meaningful.length > 0 ? meaningful : words
  return [...new Set(kept)].map((word) => {
    const stem = word.length >= 4 ? word.replace(/[sx]$/, '') : word
    let fuzzy: Set<string> | null = null
    const known = index.vocabulary.some((w) => w.startsWith(word) || w === stem)
    if (stem.length >= 5 && !known) {
      // The first letter is right (or swapped with the second): a typo rarely starts a word, and
      // a word the help lacks must not land on an unrelated one (« strava » on « travail »).
      const firstOk = (w: string) => w[0] === stem[0] || (w[0] === stem[1] && w[1] === stem[0])
      const prefixToo = stem.length >= 6
      fuzzy = new Set(
        index.vocabulary.filter(
          (w) =>
            firstOk(w) &&
            (withinOneEdit(w, stem) ||
              (prefixToo &&
                [stem.length - 1, stem.length, stem.length + 1].some(
                  (n) => w.length > n && withinOneEdit(w.slice(0, n), stem)
                )))
        )
      )
    }
    return { text: word, stem, fuzzy }
  })
}

/** 2: the word is the term (or its plural); 1: it starts with it, or is a near miss; 0: no. */
function matchWord(term: Term, w: string): 0 | 1 | 2 {
  if (w.startsWith(term.text)) {
    return w === term.text || (w.length === term.text.length + 1 && /[sx]$/.test(w)) ? 2 : 1
  }
  if (w === term.stem) return 2
  return term.fuzzy?.has(w) ? 1 : 0
}

function best(words: Word[], term: Term): number {
  let top = 0
  for (const { w } of words) top = Math.max(top, matchWord(term, w))
  return top
}

/** Occurrences in a body: capped, so that a long page does not win by its length. */
const BODY_CAP = 8

function bodyScore(words: Word[], term: Term): number {
  let score = 0
  for (const { w } of words) score += matchWord(term, w)
  return Math.min(score, BODY_CAP)
}

// Title > heading > summary > body: each rung beats the one below it, whole word beats prefix.
const TITLE = [0, 60, 100]
const HEADING = [0, 25, 40]
const SUMMARY = [0, 9, 15]

interface Scored {
  entry: IndexedPage
  matched: number
  score: number
  index: number
}

function scorePage(entry: IndexedPage, terms: Term[], index: number): Scored {
  let matched = 0
  let score = 0
  for (const term of terms) {
    const title = best(entry.title.words, term)
    const summary = best(entry.summary.words, term)
    let heading = 0
    let body = 0
    for (const s of entry.sections) {
      heading = Math.max(heading, best(s.headingField.words, term))
      body += bodyScore(s.body.words, term)
    }
    body = Math.min(body, BODY_CAP)
    if (title || heading || summary || body) matched++
    score += TITLE[title]! + HEADING[heading]! + SUMMARY[summary]! + body
  }
  return { entry, matched, score, index }
}

// --- Section and excerpt ---

function sectionScore(s: IndexedSection, terms: Term[]): number {
  let score = 0
  for (const term of terms) {
    const h = best(s.headingField.words, term)
    const b = bodyScore(s.body.words, term)
    if (h || b) score += 100
    score += HEADING[h]! + Math.min(b, 4)
  }
  return score
}

const EXCERPT_LENGTH = 160
const EXCERPT_LEAD = 50

function excerptOf(f: Field, terms: Term[]): ExcerptSegment[] | null {
  const isMatch = (word: Word) => terms.some((term) => matchWord(term, word.w) > 0)
  const first = f.words.find(isMatch)
  if (!first) return null
  const { text } = f
  let start = Math.max(0, first.start - EXCERPT_LEAD)
  if (start > 0) start = text.lastIndexOf(' ', start) + 1
  let end = Math.min(text.length, start + EXCERPT_LENGTH)
  if (end < text.length) {
    const cut = text.lastIndexOf(' ', end)
    if (cut > first.end) end = cut
    else {
      const after = text.indexOf(' ', first.end)
      end = after < 0 ? text.length : after
    }
  }
  const segments: ExcerptSegment[] = []
  const push = (piece: string, match: boolean) => {
    if (!piece) return
    const last = segments[segments.length - 1]
    if (last && !last.match && !match) last.text += piece
    else segments.push({ text: piece, match })
  }
  if (start > 0) push('…', false)
  let at = start
  for (const word of f.words) {
    if (word.start < start || word.end > end || !isMatch(word)) continue
    push(text.slice(at, word.start), false)
    push(text.slice(word.start, word.end), true)
    at = word.end
  }
  push(text.slice(at, end), false)
  if (end < text.length) push('…', false)
  return segments
}

function buildResult(entry: IndexedPage, terms: Term[]): HelpSearchResult {
  const matchedTerms = terms.filter(
    (term) =>
      best(entry.title.words, term) ||
      best(entry.summary.words, term) ||
      entry.sections.some((s) => best(s.headingField.words, term) || best(s.body.words, term))
  )
  // A match in the title is the page's own: no section to point at.
  const titleCovers = matchedTerms.every((term) => best(entry.title.words, term) > 0)
  const scored = entry.sections
    .map((s) => ({ s, score: sectionScore(s, matchedTerms) }))
    .filter(({ score }) => score > 0)
  scored.sort((a, b) => b.score - a.score)
  const focus = scored[0]?.s ?? null

  const inSection = !titleCovers && focus?.anchor
  const source = inSection
    ? focus
    : ([...entry.sections].sort(
        (a, b) =>
          matchedTerms.reduce((n, term) => n + bodyScore(b.body.words, term), 0) -
          matchedTerms.reduce((n, term) => n + bodyScore(a.body.words, term), 0)
      )[0] ?? null)
  const excerpt = (source && excerptOf(source.body, matchedTerms)) ??
    excerptOf(entry.summary, matchedTerms) ?? [{ text: entry.summary.text, match: false }]
  return {
    page: entry.page,
    section: inSection && focus.anchor ? { heading: focus.heading, anchor: focus.anchor } : null,
    excerpt,
  }
}

/**
 * The pages of the help that answer `query`, best first. Only those matching every term; if none
 * does, those matching the most. Empty for no query (see `isHelpQuery`).
 */
export function searchHelp(query: string, locale: Locale, t: TFunction): HelpSearchResult[] {
  if (!isHelpQuery(query)) return []
  const index = getHelpIndex(locale, t)
  const terms = buildTerms(query, locale, index)
  // The index holds every page, shared between hosts: what this one has is told here, per request.
  const scored = index.pages
    .filter(({ page }) => isHelpPageAvailable(page))
    .map((entry, i) => scorePage(entry, terms, i))
  const most = Math.max(...scored.map((s) => s.matched))
  if (most === 0) return []
  return scored
    .filter((s) => s.matched === most)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ entry }) => buildResult(entry, terms))
}
