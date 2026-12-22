import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import type { ReactNode } from 'react'
import type { AssetDto, RouteDetailDto, RouteDto } from '@/api/dto'

const scheme = vi.hoisted(() => ({ current: 'light' as 'light' | 'dark' }))

vi.mock('@/hooks/useResolvedColorScheme', () => ({
  useResolvedColorScheme: () => scheme.current,
}))
vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

import { RoutePreviewCard } from './RoutePreview'
import { RoutePickerBanner, RouteThumbnail } from './RouteThumbnail'

const LIGHT = '/img/light/{size}'
const DARK = '/img/dark/{size}'

type Tones = { light?: boolean; dark?: boolean }

/** A route with the thumbnails named, none of them just after its save (OPS-78). */
function route({ light, dark }: Tones) {
  return {
    name: 'Boucle du lac',
    distance: 45000,
    elevationGain: 320,
    media: {
      markdown: '',
      assets: {
        thumbnailLight: light ? ({ imageUrl: LIGHT } as AssetDto) : undefined,
        thumbnailDark: dark ? ({ imageUrl: DARK } as AssetDto) : undefined,
      },
    },
  } as unknown as RouteDto & RouteDetailDto
}

const surfaces: Record<string, { element: (tones: Tones) => ReactNode; height: string }> = {
  RouteThumbnail: {
    element: ({ light, dark }) => (
      <RouteThumbnail
        thumbnailLightUrl={light ? LIGHT : undefined}
        thumbnailDarkUrl={dark ? DARK : undefined}
      />
    ),
    height: '',
  },
  RoutePickerBanner: {
    element: (tones) => <RoutePickerBanner route={route(tones)} />,
    height: '128px',
  },
  'RoutePreviewCard, large': {
    element: (tones) => <RoutePreviewCard large route={route(tones)} isLoading={false} />,
    height: '200px',
  },
  'RoutePreviewCard, small': {
    element: (tones) => <RoutePreviewCard route={route(tones)} isLoading={false} />,
    height: '',
  },
}

function show(node: ReactNode) {
  cleanup()
  render(<MantineProvider>{node}</MantineProvider>)
}

const source = () => screen.getByRole('img').getAttribute('src')

describe.each(Object.entries(surfaces))('the place of the map: %s', (_name, surface) => {
  beforeEach(() => {
    scheme.current = 'light'
  })
  afterEach(cleanup)

  it('shows the map in the scheme of the reader', () => {
    show(surface.element({ light: true, dark: true }))
    expect(source()).toContain('/img/light/')
    expect(screen.queryByTestId('map-thumbnail-placeholder')).toBeNull()

    scheme.current = 'dark'
    show(surface.element({ light: true, dark: true }))
    expect(source()).toContain('/img/dark/')
  })

  it('shows the only tone there is', () => {
    show(surface.element({ dark: true }))
    expect(source()).toContain('/img/dark/')

    scheme.current = 'dark'
    show(surface.element({ light: true }))
    expect(source()).toContain('/img/light/')
  })

  it('holds a box of the same size until the map is drawn', () => {
    show(surface.element({ light: true, dark: true }))
    const drawn = screen.getByTestId('map-thumbnail').getAttribute('style')

    show(surface.element({}))
    const place = screen.getByTestId('map-thumbnail-placeholder')

    expect(place.getAttribute('style')).toBe(drawn)
    expect(place.style.minHeight).toBe(surface.height)
    expect(place.getAttribute('aria-hidden')).toBe('true')
    expect(screen.queryByRole('img')).toBeNull()
  })
})

describe('RoutePreviewCard', () => {
  afterEach(cleanup)

  it('holds no place for a route still loading or not found', () => {
    const actions = <button type="button">Retirer</button>
    show(<RoutePreviewCard large route={undefined} isLoading actions={actions} />)
    expect(screen.queryByTestId('map-thumbnail-placeholder')).toBeNull()
    show(<RoutePreviewCard large route={undefined} isLoading={false} actions={actions} />)
    expect(screen.queryByTestId('map-thumbnail-placeholder')).toBeNull()
  })
})
