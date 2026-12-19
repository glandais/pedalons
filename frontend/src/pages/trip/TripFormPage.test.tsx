import { useEffect } from 'react'
import { act, cleanup, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TripDto } from '@/api/dto'
import type { TripSheetProps } from '@/components/trip/sheet/TripSheet'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
vi.mock('@/hooks/useCanonicalPath', () => ({ useCanonicalPath: () => {} }))
vi.mock('@/config/paths', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/config/paths')>()
  return {
    ...actual,
    paths: {
      ...actual.paths,
      tripEdit: (_team: string, slug: string) => `/club/trips/${slug}/edit`,
      trip: (_team: string, slug: string) => `/club/trips/${slug}`,
    },
  }
})

const trip = (slug: string, over: Partial<TripDto> = {}) =>
  ({
    id: `id-${slug}`,
    slug,
    name: slug,
    version: 1,
    status: 'DRAFT',
    visibility: 'TEAM',
    dateTime: '2027-06-12T06:00:00Z',
    timezone: 'Europe/Paris',
    media: { markdown: '', assets: { images: [], attachments: [] } },
    stages: [],
    tags: [],
    permissions: { canEdit: true },
    ...over,
  }) as unknown as TripDto

const team = {
  slug: 'club',
  name: 'Club',
  role: 'ORGANIZER',
  timezone: 'Europe/Paris',
  enableTrips: true,
  enableRoutes: true,
  defaultContentVisibility: 'TEAM',
  allowedContentVisibilities: { trip: ['TEAM'] },
}
const trips: Record<string, TripDto> = {}
const result = <T,>(data: T | undefined) => ({ data, isLoading: false })
vi.mock('./tripFormData', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./tripFormData')>()),
  useEditTripFormData: (_team: string, slug?: string) => ({
    team: result(team),
    trip: result(slug ? trips[slug] : undefined),
  }),
}))
vi.mock('@/api/endpoints/trips/trips', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/endpoints/trips/trips')>()),
  useGetTrip: (_team: string, slug: string) => result(trips[slug]),
  useChangeTripSlug: () => ({
    mutateAsync: async ({ data }: { data: { slug: string } }) =>
      (trips[data.slug] = trip(data.slug)),
  }),
}))

const sheet = { mounts: 0, props: undefined as unknown as TripSheetProps }
vi.mock('@/components/trip/sheet/TripSheet', () => ({
  TripSheet: (props: TripSheetProps) => {
    sheet.props = props
    useEffect(() => {
      sheet.mounts += 1
    }, [])
    return <div data-testid="sheet">{props.persistence.entity?.slug ?? 'none'}</div>
  },
}))

import { TripFormPage } from './TripFormPage'

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: '/:teamSlug/trips/new', element: <TripFormPage /> },
      {
        path: '/:teamSlug/trips/:tripSlug/edit',
        element: <TripFormPage />,
        // The edit route's prefetch: a render happens between the push and the match
        loader: () => new Promise((resolve) => setTimeout(() => resolve(null), 20)),
      },
      { path: '*', element: <div data-testid="elsewhere" /> },
    ],
    { initialEntries: [path] }
  )
  render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </MantineProvider>
  )
  return router
}
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 60)))

describe('TripFormPage (WEB-363)', () => {
  beforeEach(() => {
    for (const slug of Object.keys(trips)) delete trips[slug]
    sheet.mounts = 0
  })
  afterEach(cleanup)

  it('keeps the sheet mounted when the address becomes the draft it made, then through a rename', async () => {
    const router = renderAt('/club/trips/new')
    await settle()
    expect(sheet.props.persistence.mode).toBe('draft')
    act(() => sheet.props.persistence.onCreated!(trip('tour')))
    await settle()
    expect(router.state.location.pathname).toBe('/club/trips/tour/edit')
    expect(screen.getByTestId('sheet')).toHaveTextContent('tour')
    await act(async () => sheet.props.onSlugChange!('tour-bis'))
    await settle()
    expect(router.state.location.pathname).toBe('/club/trips/tour-bis/edit')
    expect(screen.getByTestId('sheet')).toHaveTextContent('tour-bis')
    expect(sheet.mounts).toBe(1)
  })

  it('opens a fresh sheet for another creation once the draft is left', async () => {
    const router = renderAt('/club/trips/new')
    await settle()
    act(() => sheet.props.persistence.onCreated!(trip('tour')))
    await settle()
    await act(() => router.navigate('/club/trips/new'))
    await settle()
    expect(screen.getByTestId('sheet')).toHaveTextContent('none')
    expect(sheet.mounts).toBe(2)
  })

  it('saves a trip already out when asked only, each trip in its own sheet', async () => {
    trips.alpes = trip('alpes', { status: 'PUBLISHED' })
    trips.jura = trip('jura')
    const router = renderAt('/club/trips/alpes/edit')
    await settle()
    expect(sheet.props.persistence.mode).toBe('edit')
    await act(() => router.navigate('/club/trips/jura/edit'))
    await settle()
    expect(sheet.props.persistence.mode).toBe('draft')
    expect(sheet.mounts).toBe(2)
  })

  it('sends away who may not edit the trip', async () => {
    trips.alpes = trip('alpes', { permissions: { canEdit: false } as never })
    renderAt('/club/trips/alpes/edit')
    await settle()
    expect(screen.getByTestId('elsewhere')).toBeVisible()
  })
})
