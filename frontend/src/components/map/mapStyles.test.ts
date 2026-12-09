import { describe, it, expect } from 'vitest'
import {
  groupStyles,
  isDarkBasemap,
  isKnownGroup,
  labelLanguage,
  rendersDark,
  resolveMapChoice,
  styleUrlFor,
  type MapStyle,
} from './mapStyles'

const style = (
  id: string,
  group: string,
  darkVariant?: string,
  attribution?: string
): MapStyle => ({
  id,
  label: id,
  group,
  url: `https://tiles.example/${id}.json`,
  hillshade: 'FULL',
  ...(darkVariant ? { darkVariant } : {}),
  ...(attribution ? { attribution } : {}),
})

const SERVED: MapStyle[] = [
  style('colorful', 'vector', 'https://tiles.example/eclipse.json'),
  style('ign-vector', 'vector', undefined, '<a href="https://www.ign.fr/">IGN</a>'),
  style('ign-satellite', 'satellite'),
  style('cyclosm', 'raster'),
]

describe('resolveMapChoice', () => {
  it('falls back to the first served basemap when the remembered id has left the contract', () => {
    // The server may drop a basemap between two restarts; better a map than none.
    expect(resolveMapChoice(SERVED, 'graybeard')?.id).toBe('colorful')
    expect(resolveMapChoice(SERVED, null)?.id).toBe('colorful')
  })

  it('renders nothing rather than an invented style when nothing is served yet', () => {
    expect(resolveMapChoice([], 'colorful')).toBeUndefined()
  })

  it('carries the served attribution through to the resolved style', () => {
    // `MapAttribution` reads it off the resolved style and passes it as `customAttribution`. It is
    // set only where the provider's own style document declares none — IGN's PLAN.IGN — so losing
    // it in resolution would leave that one basemap uncredited, and only that one, which is
    // precisely the kind of gap nobody notices.
    expect(resolveMapChoice(SERVED, 'ign-vector')?.attribution).toContain('IGN')
    expect(resolveMapChoice(SERVED, 'colorful')?.attribution).toBeUndefined()
  })

  it('reads a pick remembered with its former rendering suffix as its basemap', () => {
    // Written before WEB-177, when « (sombre) » and « (clair) » were lines of their own.
    expect(resolveMapChoice(SERVED, 'colorful:dark')?.id).toBe('colorful')
    expect(resolveMapChoice(SERVED, 'ign-vector:light')?.id).toBe('ign-vector')
  })
})

describe('rendersDark', () => {
  it('follows the theme, unless a light map was asked for', () => {
    expect(rendersDark(SERVED[0], true, false)).toBe(true)
    expect(rendersDark(SERVED[0], true, true)).toBe(false)
  })

  it('never renders a dark map under a light theme', () => {
    expect(rendersDark(SERVED[0], false, false)).toBe(false)
    expect(rendersDark(SERVED[0], false, true)).toBe(false)
  })

  it('leaves a basemap without a dark counterpart as it is', () => {
    expect(rendersDark(SERVED[3], true, false)).toBe(false)
    expect(rendersDark(undefined, true, false)).toBe(false)
  })
})

describe('styleUrlFor', () => {
  it('loads the dark counterpart only when there is one', () => {
    // A satellite view has no night version: hiding it after dark would be worse than showing it.
    expect(styleUrlFor(SERVED[0], true)).toBe('https://tiles.example/eclipse.json')
    expect(styleUrlFor(SERVED[2], true)).toBe(SERVED[2].url)
  })

  // cycling-style ≥ 1.1.0 publishes each variant per language (WEB-306).
  const road: MapStyle = {
    ...style('cycling-road', 'vector', 'https://cdn.example/style-road-dark.json'),
    url: 'https://cdn.example/style-road.json',
    labels: [
      {
        language: 'en',
        url: 'https://cdn.example/style-road.en.json',
        darkVariant: 'https://cdn.example/style-road-dark.en.json',
      },
      {
        language: 'fr',
        url: 'https://cdn.example/style-road.fr.json',
        darkVariant: 'https://cdn.example/style-road-dark.fr.json',
      },
    ],
  }

  it('loads the document of the interface language, light or dark', () => {
    expect(styleUrlFor(road, false, 'fr')).toBe('https://cdn.example/style-road.fr.json')
    expect(styleUrlFor(road, true, 'fr')).toBe('https://cdn.example/style-road-dark.fr.json')
    // A regional tag is reduced to its language.
    expect(styleUrlFor(road, false, 'en-GB')).toBe('https://cdn.example/style-road.en.json')
  })

  it('falls back on url / darkVariant when the language is not announced', () => {
    expect(styleUrlFor(road, false, 'de')).toBe('https://cdn.example/style-road.json')
    expect(styleUrlFor(road, true, 'de')).toBe('https://cdn.example/style-road-dark.json')
    expect(styleUrlFor(road, true)).toBe('https://cdn.example/style-road-dark.json')
    // A basemap with no per-language edition is unchanged.
    expect(styleUrlFor(SERVED[0], false, 'fr')).toBe(SERVED[0].url)
  })

  it('keeps a basemap without a dark counterpart light in every language', () => {
    const light: MapStyle = {
      ...style('light-only', 'vector'),
      labels: [{ language: 'fr', url: 'https://cdn.example/light-only.fr.json' }],
    }
    expect(styleUrlFor(light, true, 'fr')).toBe('https://cdn.example/light-only.fr.json')
  })
})

describe('labelLanguage', () => {
  it('keeps the language of a tag, lowercase', () => {
    expect(labelLanguage('fr')).toBe('fr')
    expect(labelLanguage('fr-FR')).toBe('fr')
    expect(labelLanguage('EN_us')).toBe('en')
  })
})

describe('isDarkBasemap', () => {
  it('follows what is rendered, not the colour scheme alone', () => {
    // Dark mode loads the dark counterpart where there is one…
    expect(isDarkBasemap(SERVED[0], true)).toBe(true)
    expect(isDarkBasemap(SERVED[0], false)).toBe(false)
    // …and keeps a light basemap that has none
    expect(isDarkBasemap(SERVED[1], true)).toBe(false)
    expect(isDarkBasemap(SERVED[3], true)).toBe(false)
    // A satellite view is dark at any hour
    expect(isDarkBasemap(SERVED[2], false)).toBe(true)
  })
})

describe('groupStyles', () => {
  it('sections in served order without re-sorting', () => {
    expect(groupStyles(SERVED).map((s) => [s.group, s.styles.length])).toEqual([
      ['vector', 2],
      ['satellite', 1],
      ['raster', 1],
    ])
  })

  it('keeps two runs of the same group apart', () => {
    // A server that separated them meant to: merging would silently overrule its classification.
    const interleaved = [SERVED[0], SERVED[2], SERVED[1]]
    expect(groupStyles(interleaved).map((s) => s.group)).toEqual(['vector', 'satellite', 'vector'])
  })

  it('leaves an unknown group to be titled by its raw value', () => {
    expect(isKnownGroup('vector')).toBe(true)
    expect(isKnownGroup('hillshade')).toBe(false)
  })
})
