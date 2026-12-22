import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { onlineManager, QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { AxiosError } from 'axios'

/** The planner off, as the tests of the file alone want it; on for those of its saved state. */
const planner = vi.hoisted(() => ({ enabled: false }))
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }))
vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
vi.mock('@/hooks/useAppName', () => ({ useAppName: () => 'Pédalons' }))
vi.mock('@/hooks/useCanonicalPath', () => ({ useCanonicalPath: () => {} }))
vi.mock('@/config/appConfig', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/config/appConfig')>()),
  isGpxPlannerEnabled: () => planner.enabled,
}))
vi.mock('@/components/gpxtool/GpxPreviewView', () => ({
  GpxPreviewView: ({ preview }: { preview: { name: string } }) => <p>Fiche {preview.name}</p>,
}))
vi.mock('@/components/route/MapColorFullscreenView', () => ({
  MapColorFullscreenView: ({ title }: { title: string }) => <p>Carte {title}</p>,
}))
vi.mock('@/components/gpxtool/GpxPreviewEditor', () => ({
  GpxPreviewEditor: (props: { initialName: string; initialPlannerState?: { v: string } }) => (
    <>
      <input aria-label="Nom" defaultValue={props.initialName} />
      <p>État {props.initialPlannerState?.v ?? 'absent'}</p>
    </>
  ),
}))

import {
  getGetPreviewPlannerStateQueryKey,
  getGetPreviewQueryKey,
} from '@/api/endpoints/gpx-previews/gpx-previews'
import { AXIOS_INSTANCE } from '@/lib/axiosInstance'
import { makeQueryClient } from '@/lib/queryClient'
import { EditGpxPreviewPage } from './EditGpxPreviewPage'
import { GpxPreviewFullscreenMapPage } from './GpxPreviewFullscreenMapPage'
import { GpxPreviewPage } from './GpxPreviewPage'
import { MyGpxPreviewsPage } from './MyGpxPreviewsPage'

/** What the pages of the GPX tools say of a failure, down to the HTTP call (docs/LEDGER_*.md WEB-391). */

const PREVIEW = {
  id: 'p1',
  name: 'Boucle',
  owned: true,
  tracks: [
    {
      line: {
        coordinates: [
          [4.8, 45.7],
          [4.9, 45.8],
        ],
      },
    },
  ],
  waypoints: [],
}

/** The status every read answers with. */
let status: number
/** What the saved planner state answers: its own status, and the state. */
let stateStatus: number
let savedState: { v: string } | null
const originalAdapter = AXIOS_INSTANCE.defaults.adapter

beforeEach(() => {
  status = 200
  stateStatus = 200
  savedState = { v: 'gardé' }
  planner.enabled = false
  AXIOS_INSTANCE.defaults.adapter = async (config) => {
    const answer = { statusText: '', headers: {}, config }
    if (config.url!.endsWith('/planner-state')) {
      if (stateStatus !== 200) {
        throw new AxiosError('failed', 'ERR_BAD_RESPONSE', config, null, {
          ...answer,
          status: stateStatus,
          data: { code: 'INTERNAL_ERROR', message: 'failed' },
        })
      }
      return { ...answer, status: 200, data: { state: savedState } }
    }
    if (status !== 200) {
      const code = status === 404 ? 'GPX_NOT_FOUND' : 'INTERNAL_ERROR'
      throw new AxiosError('failed', 'ERR_BAD_RESPONSE', config, null, {
        ...answer,
        status,
        data: { code, message: code },
      })
    }
    return {
      ...answer,
      status,
      data: PREVIEW,
    }
  }
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  onlineManager.setOnline(true)
  AXIOS_INSTANCE.defaults.adapter = originalAdapter
})

function goOffline() {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  onlineManager.setOnline(false)
}

function open(page: string, seed?: (queryClient: QueryClient) => void) {
  const queryClient = makeQueryClient()
  seed?.(queryClient)
  const { queries } = queryClient.getDefaultOptions()
  queryClient.setDefaultOptions({ queries: { ...queries, retryDelay: 0 } })
  const router = createMemoryRouter(
    [
      { path: '/list', element: <MyGpxPreviewsPage /> },
      { path: '/view/:previewId', element: <GpxPreviewPage /> },
      { path: '/edit/:previewId', element: <EditGpxPreviewPage /> },
      { path: '/map/:previewId', element: <GpxPreviewFullscreenMapPage /> },
      { path: '*', element: <p>Outils</p> },
    ],
    { initialEntries: [page] }
  )
  render(
    <QueryClientProvider client={queryClient}>
      <MantineProvider>
        <RouterProvider router={router} />
      </MantineProvider>
    </QueryClientProvider>
  )
  return { queryClient, router }
}

describe('« Mes fichiers GPX »', () => {
  it('says « Pas de connexion », not « aucun fichier », when the network went away', async () => {
    goOffline()
    open('/list')
    expect(await screen.findByText('Pas de connexion')).toBeTruthy()
    expect(screen.queryByText(/^Vous n'avez aucun fichier/)).toBeNull()
  })
})

describe.each([
  ['the page of a file', '/view/p1', () => screen.findByText('Fiche Boucle')],
  ['its editor', '/edit/p1', () => screen.findByDisplayValue('Boucle')],
  ['its fullscreen map', '/map/p1', () => screen.findByText('Carte Boucle')],
])('%s', (_, page, findContent) => {
  it('stays on a server failure, and « Réessayer » opens it', async () => {
    status = 500
    const { router } = open(page)
    expect(await screen.findByRole('heading', { name: 'Chargement impossible' })).toBeTruthy()
    expect(router.state.location.pathname).toBe(page)
    status = 200
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(await findContent()).toBeTruthy()
  })

  it('stays when the network went away', async () => {
    goOffline()
    const { router } = open(page)
    expect(await screen.findByRole('heading', { name: 'Pas de connexion' })).toBeTruthy()
    expect(router.state.location.pathname).toBe(page)
  })

  it('goes to the GPX tools when the file no longer exists', async () => {
    status = 404
    open(page)
    expect(await screen.findByText('Outils')).toBeTruthy()
  })
})

it('the editor stays, with what was typed, when a re-read of the file fails', async () => {
  const { queryClient } = open('/edit/p1')
  fireEvent.change(await screen.findByLabelText('Nom'), { target: { value: 'Nouveau nom' } })
  status = 500
  await act(() => queryClient.invalidateQueries({ queryKey: getGetPreviewQueryKey('p1') }))
  await waitFor(() =>
    expect(queryClient.getQueryState(getGetPreviewQueryKey('p1'))?.status).toBe('error')
  )
  expect(screen.getByDisplayValue('Nouveau nom')).toBeTruthy()
})

describe('the editor and its saved planner state (WEB-397)', () => {
  const stateKey = getGetPreviewPlannerStateQueryKey('p1')
  beforeEach(() => {
    planner.enabled = true
  })

  it('does not open over a state held back offline, and opens with it once back', async () => {
    goOffline()
    open('/edit/p1', (client) => client.setQueryData(getGetPreviewQueryKey('p1'), PREVIEW as never))
    expect(await screen.findByRole('heading', { name: 'Pas de connexion' })).toBeTruthy()
    expect(screen.queryByLabelText('Nom')).toBeNull()
    vi.restoreAllMocks()
    act(() => onlineManager.setOnline(true))
    expect(await screen.findByText('État gardé')).toBeTruthy()
  })

  it('opens when the server answers there is no state', async () => {
    savedState = null
    open('/edit/p1')
    expect(await screen.findByText('État absent')).toBeTruthy()
  })

  it('still opens on the track, saying so, when the server fails to give the state', async () => {
    stateStatus = 500
    open('/edit/p1')
    expect(await screen.findByText('État absent')).toBeTruthy()
    expect(screen.getByRole('alert')).toBeTruthy()
  })

  it('stays open, with what was typed, when the state is read again', async () => {
    stateStatus = 500
    const { queryClient } = open('/edit/p1')
    fireEvent.change(await screen.findByLabelText('Nom'), { target: { value: 'Nouveau nom' } })
    stateStatus = 200
    await act(() => queryClient.refetchQueries({ queryKey: stateKey }))
    await waitFor(() => expect(queryClient.getQueryState(stateKey)?.status).toBe('success'))
    expect(screen.getByDisplayValue('Nouveau nom')).toBeTruthy()
    // The editor stays on the track it opened on: the page goes on saying the state was not read
    expect(screen.getByRole('alert')).toBeTruthy()
  })
})
