import { describe, expect, it, beforeEach } from 'vitest'
import type { TFunction } from 'i18next'
import fr from '@/locales/fr/common.json'
import en from '@/locales/en/common.json'
import type { Locale } from '@/config/paths'
import {
  isHelpQuery,
  STOP_WORDS,
  resetHelpIndex,
  searchHelp,
  splitSections,
  tokenize,
  withinOneEdit,
} from './helpSearch'

/** Searching the help in the browser (docs/LEDGER_*.md WEB-370), on the real catalogue. */

const catalogues: Record<Locale, Record<string, string>> = { fr, en }
const tOf = (locale: Locale) =>
  ((key: string) => catalogues[locale][key] ?? key) as unknown as TFunction

const find = (query: string, locale: Locale = 'fr') => searchHelp(query, locale, tOf(locale))
const ids = (query: string, locale: Locale = 'fr') => find(query, locale).map((r) => r.page.id)
const shown = (r: ReturnType<typeof find>[number]) => r.excerpt.map((s) => s.text).join('')
const marked = (r: ReturnType<typeof find>[number]) =>
  r.excerpt.filter((s) => s.match).map((s) => s.text)

beforeEach(() => resetHelpIndex())

describe('the query', () => {
  it('is no query for one character or punctuation', () => {
    for (const q of ['', ' ', 'a', '?', "'", '...', ' é ']) expect(isHelpQuery(q), q).toBe(false)
    expect(isHelpQuery('ab')).toBe(true)
    expect(find('?')).toEqual([])
  })

  it('ignores case and accents', () => {
    expect(ids('METEO')).toEqual(ids('météo'))
    expect(ids('météo').length).toBeGreaterThan(0)
  })

  it('splits on apostrophes', () => {
    expect(ids("l'agenda")).toEqual(ids('agenda'))
  })

  it('reads a plural as its singular', () => {
    expect(ids('parcours')).toEqual(ids('parcour'))
    expect(ids('sorties')).toEqual(ids('sortie'))
  })

  it('matches a word by its start', () => {
    expect(ids('inviter')).toContain('invite-members')
    expect(ids('invit').length).toBeGreaterThan(0)
  })

  it('forgives one typo from five letters', () => {
    expect(ids('metoe')).toEqual(ids('meteo'))
    expect(ids('karro')).toEqual(ids('karoo'))
    expect(ids('karoo').length).toBeGreaterThan(0)
  })

  it('does not forgive a typo in a short term', () => {
    expect(find('zzzz')).toEqual([])
  })

  it('drops the stop words, unless nothing else is left', () => {
    expect(ids('comment inviter')).toEqual(ids('inviter'))
    expect(ids('how to invite', 'en')).toEqual(ids('invite', 'en'))
    expect(find('comment').length).toBeGreaterThan(0)
  })

  it('keeps the pages matching the most terms when none matches all', () => {
    const some = ids('karoo xylophone')
    expect(some).toEqual(ids('karoo'))
    expect(find('xylophone qwertz')).toEqual([])
  })

  it('ranks the title above the text', () => {
    expect(ids('météo')[0]).toBe('ride-weather')
  })
})

describe('edit distance', () => {
  it.each([
    ['meteo', 'metoe', true],
    ['meteo', 'metteo', true],
    ['meteo', 'mto', false],
    ['meteo', 'meteo', true],
    ['meteo', 'metxo', true],
    ['meteo', 'mxtxo', false],
  ])('%s ~ %s is %s', (a, b, expected) => expect(withinOneEdit(a, b)).toBe(expected))
})

describe('the sections', () => {
  const md = [
    'Intro **gras** et [un lien](/x).',
    '',
    '## Premier *titre*',
    '- une puce',
    '![alt perdu](img)',
    '| a | b |',
    '|---|---|',
    '| c | d |',
    '### Sous-titre',
    'Corps œuvre.',
    '#### Quatre',
    'Suite.',
    '## Premier titre',
  ].join('\n')

  it('cuts at ## and ###, with their anchors, and numbers a heading met again', () => {
    const sections = splitSections(md)
    expect(sections.map((s) => [s.heading, s.anchor])).toEqual([
      ['', null],
      ['Premier titre', 'section-premier-titre'],
      ['Sous-titre', 'section-sous-titre'],
      ['Premier titre', 'section-premier-titre-2'],
    ])
  })

  it('counts the deeper headings in the numbering without cutting at them', () => {
    expect(splitSections('## A\n#### A\n## A').map((s) => s.anchor)).toEqual([
      null,
      'section-a',
      'section-a-3',
    ])
  })
})

describe('the excerpt', () => {
  it('is plain text, marked at the match, accents kept', () => {
    const r = find('météo')[0]!
    expect(shown(r)).not.toMatch(/[*[\]#|]/)
    expect(marked(r).length).toBeGreaterThan(0)
    for (const m of marked(r)) expect(m.toLowerCase()).toMatch(/^m[ée]t[ée]o/)
  })

  it('stays around 160 characters, cut on word boundaries with ellipses', () => {
    for (const q of ['karoo', 'mot de passe', 'inviter', 'parcours', 'équipe']) {
      for (const r of find(q)) {
        const text = shown(r)
        expect(text.length, `${q} / ${r.page.id}`).toBeLessThanOrEqual(240)
        expect(text).not.toMatch(/\s{2}/)
      }
    }
  })

  it('is the summary when nothing in the body matches', () => {
    for (const q of ['aide', 'compte', 'sortie', 'GPX', 'application', 'équipe', 'carte']) {
      for (const r of find(q)) {
        if (r.excerpt.some((s) => s.match)) continue
        expect(shown(r), `${q} / ${r.page.id}`).toBe(fr[`help.pages.${r.page.id}.summary`])
      }
    }
  })

  it('keeps original offsets across a ligature', () => {
    // « œ » folds to two letters: the word must still cover exactly « cœur », « Œuvre »
    const text = "Un cœur, l'Œuvre ÉTÉ"
    const words = tokenize(text)
    expect(words.map((w) => w.w)).toEqual(['un', 'coeur', 'l', 'oeuvre', 'ete'])
    expect(words.map((w) => text.slice(w.start, w.end))).toEqual([
      'Un',
      'cœur',
      'l',
      'Œuvre',
      'ÉTÉ',
    ])
  })
})

describe('real queries', () => {
  it.each([
    ['fr', 'mot de passe', 'sign-in'],
    ['fr', 'karoo', 'device-apps'],
    ['fr', 'météo', 'ride-weather'],
    ['fr', 'inviter', 'invite-members'],
    ['en', 'weather', 'ride-weather'],
    ['en', 'karoo', 'device-apps'],
    ['en', 'invite', 'invite-members'],
    ['en', 'password', 'sign-in'],
  ] as const)('%s « %s » finds %s first', (locale, query, id) => {
    expect(ids(query, locale)[0]).toBe(id)
  })

  it('links to a section when the match is in one', () => {
    const withSection = find('mot de passe').filter((r) => r.section)
    for (const r of withSection) expect(r.section!.anchor).toMatch(/^section-[a-z0-9-]+$/)
  })

  it('returns each page once', () => {
    for (const q of ['parcours', 'sortie', 'équipe']) {
      const list = ids(q)
      expect(new Set(list).size).toBe(list.length)
    }
  })
})

describe('review fixes', () => {
  const words = (r: ReturnType<typeof find>[number]) => marked(r).map((m) => m.toLowerCase())

  it('reads e-mail as one word, whatever its spelling', () => {
    expect(ids('e-mail')).toEqual(ids('email'))
    expect(ids('e-mail', 'en')).toEqual(ids('email', 'en'))
    expect(ids('e-mail').length).toBeGreaterThan(0)
    for (const [q, locale] of [
      ['changer mon adresse e-mail', 'fr'],
      ['change my e-mail', 'en'],
      ["je ne reçois pas d'e-mail", 'fr'],
    ] as const) {
      for (const r of find(q, locale)) {
        for (const m of words(r)) expect(m.length, `${q}: ${m}`).toBeGreaterThan(2)
      }
    }
    expect(find('change my e-mail', 'en').length).toBeLessThan(10)
  })

  it('does not let a missing word land on an unrelated one', () => {
    expect(find('strava')).toEqual([])
    expect(ids('vendre')).not.toEqual(ids('rendre'))
    for (const r of find('vendre un vélo')) expect(words(r)).not.toContain('rendre')
    for (const r of find('mode sombre')) expect(words(r)).not.toContain('nombre')
    expect(new Set(ids('parcuor'))).toEqual(new Set(ids('parcours')))
    expect(ids('parcuor').length).toBeGreaterThan(0)
  })

  it('keeps a final s or x as a whole-word stem only', () => {
    for (const q of ['prix', 'cols', 'hors ligne']) {
      for (const r of find(q))
        for (const m of words(r)) expect(m, q).not.toMatch(/^(princip|priv|horaire|colonne)/)
    }
    expect(ids('équipes')).toEqual(ids('équipe'))
  })

  it('drops « ma », « dans » and the like', () => {
    for (const r of find('annuler ma participation')) expect(words(r)).not.toContain('manque')
    for (const r of find('créer un groupe dans une sortie')) expect(words(r)).not.toContain('dans')
    expect(ids('puis-je annuler une sortie')).toEqual(ids('annuler une sortie'))
    expect(ids("I don't receive the code", 'en')).toEqual(ids('receive code', 'en'))
  })

  it('has no stop word that tokenize would split', () => {
    for (const set of Object.values(STOP_WORDS)) {
      for (const w of set)
        expect(
          tokenize(w).map((x) => x.w),
          w
        ).toEqual([w])
    }
  })
})
