import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { paths } from '@/config/paths'
import { notifications } from '@mantine/notifications'
import { createPreview, mergePreviews } from '@/api/endpoints/gpx-previews/gpx-previews'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
vi.mock('@/api/endpoints/gpx-previews/gpx-previews', () => ({
  createPreview: vi.fn(),
  mergePreviews: vi.fn(),
  getListMyPreviewsQueryKey: () => ['gpx-previews'],
}))
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }))
const planner = vi.hoisted(() => ({ enabled: false }))
vi.mock('@/config/appConfig', () => ({ isGpxPlannerEnabled: () => planner.enabled }))

import { GpxToolsPage } from './GpxToolsPage'
import { useAuthStore } from '@/store/authStore'

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  planner.enabled = false
  useAuthStore.setState({ user: null })
})

function renderHub() {
  return render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[paths.gpxTools()]}>
          <Routes>
            <Route path={paths.gpxTools()} element={<GpxToolsPage />} />
            <Route path={paths.gpxToolsBlankMap()} element={<div data-testid="blank-map" />} />
            <Route
              path={paths.gpxToolsView(':previewId')}
              element={<div data-testid="preview" />}
            />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

function gpxFiles(count: number): File[] {
  return Array.from(
    { length: count },
    (_, i) => new File(['<gpx/>'], `part-${i}.gpx`, { type: 'application/gpx+xml' })
  )
}

function pickForMerge(files: File[]) {
  fireEvent.change(screen.getByTestId('gpx-merge-input'), { target: { files } })
}

describe('GpxToolsPage', () => {
  it('opens the map with no track from its card', () => {
    render(
      <MantineProvider>
        <QueryClientProvider client={new QueryClient()}>
          <MemoryRouter initialEntries={[paths.gpxTools()]}>
            <Routes>
              <Route path={paths.gpxTools()} element={<GpxToolsPage />} />
              <Route path={paths.gpxToolsBlankMap()} element={<div data-testid="blank-map" />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </MantineProvider>
    )

    expect(screen.getByText('Ouvrir une carte')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir la carte' }))
    expect(screen.getByTestId('blank-map')).toBeTruthy()
  })

  it('merges the picked files and opens the merged preview', async () => {
    vi.mocked(mergePreviews).mockResolvedValue({ id: 'abc123' } as Awaited<
      ReturnType<typeof mergePreviews>
    >)
    renderHub()

    expect(screen.getByText('Fusionner des fichiers')).toBeTruthy()
    const files = gpxFiles(3)
    pickForMerge(files)

    expect(await screen.findByTestId('preview')).toBeTruthy()
    expect(mergePreviews).toHaveBeenCalledWith({ gpxFiles: files })
  })

  it.each([1, 11])('refuses %i file(s) before uploading', (count) => {
    renderHub()

    pickForMerge(gpxFiles(count))

    expect(mergePreviews).not.toHaveBeenCalled()
    expect(notifications.show).toHaveBeenCalledWith(
      expect.objectContaining({
        color: 'yellow',
        message: expect.stringContaining('entre 2 et 10'),
      })
    )
  })

  it('uploads the picked file and opens its preview', async () => {
    vi.mocked(createPreview).mockResolvedValue({ id: 'abc123' } as Awaited<
      ReturnType<typeof createPreview>
    >)
    const { container } = renderHub()
    const input = container.querySelector('input[type="file"]:not([multiple])') as HTMLInputElement
    const [file] = gpxFiles(1)
    fireEvent.change(input, { target: { files: [file] } })
    expect(await screen.findByTestId('preview')).toBeTruthy()
    expect(createPreview).toHaveBeenLastCalledWith({ gpxFile: file })
  })

  describe('personal planner quota (BILL-10)', () => {
    const asUser = (plannerQuota: object, platformRole = 'USER') =>
      useAuthStore.setState({ user: { platformRole, plannerQuota } as never })
    const createButton = () =>
      screen.getByRole('button', { name: 'Tracer un fichier GPX' }) as HTMLButtonElement

    it('disables « Tracer un fichier GPX » with the reason once the month is used; files stay open', () => {
      planner.enabled = true
      asUser({ limit: 10, used: 10, resetsOn: '2026-12-01' })
      renderHub()
      expect(createButton().disabled).toBe(true)
      expect(screen.getByText(/aucune équipe en offre Illimitée/)).toBeTruthy()
      expect(screen.getByText(/repart le 1er décembre/)).toBeTruthy()
      expect(
        (screen.getByRole('button', { name: 'Choisir un fichier' }) as HTMLButtonElement).disabled
      ).toBe(false)
    })

    it('shows no counter and keeps it open below the quota, unlimited, or for the platform admin', () => {
      planner.enabled = true
      for (const [quota, role] of [
        [{ limit: 10, used: 9, resetsOn: '2026-12-01' }, 'USER'],
        [{ used: 40, resetsOn: '2026-12-01' }, 'USER'],
        [{ limit: 10, used: 10, resetsOn: '2026-12-01' }, 'PLATFORM_ADMIN'],
      ] as const) {
        asUser(quota, role)
        renderHub()
        expect(createButton().disabled).toBe(false)
        expect(screen.queryByTestId('planner-quota-message')).toBeNull()
        cleanup()
      }
    })
  })
})
