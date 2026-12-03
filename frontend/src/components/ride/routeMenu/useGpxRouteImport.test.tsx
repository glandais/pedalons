import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { RouteDto, SurfaceType, TeamDetailDto, Visibility } from '@/api/dto'

const mutateAsync = vi.hoisted(() => vi.fn())
const notify = vi.hoisted(() => vi.fn())
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k, i18n: { language: 'fr' } }),
}))
vi.mock('@mantine/notifications', () => ({ notifications: { show: notify } }))
vi.mock('@/api/endpoints/routes/routes', () => ({ useCreateRoute: () => ({ mutateAsync }) }))
vi.mock('@/lib/routeCacheInvalidation', () => ({ invalidateRouteQueries: vi.fn() }))

import { useGpxRouteImport } from './useGpxRouteImport'

const TEAM = { slug: 'club', defaultContentVisibility: 'TEAM' } as unknown as TeamDetailDto
const gpx = (name: string, fileName = 'trace.gpx') =>
  new File(
    [
      `<?xml version="1.0"?><gpx><trk><name>${name}</name><trkseg><trkpt lat="45" lon="5"/></trkseg></trk></gpx>`,
    ],
    fileName
  )

function Harness(props: {
  onImported: (target: string, route: RouteDto) => void
  onNeedsForm: (target: string, file: File) => void
  fields?: (target: string) => { name: string; visibility: Visibility; surfaceType: SurfaceType }
}) {
  const gpxImport = useGpxRouteImport<string>({ team: TEAM, ...props })
  return (
    <>
      <button onClick={() => gpxImport.open('groupe-1', 'GRAVEL')}>import</button>
      <span data-testid="busy">{gpxImport.importing ?? ''}</span>
      {gpxImport.input}
    </>
  )
}

function renderHarness(fields?: Parameters<typeof Harness>[0]['fields']) {
  const onImported = vi.fn()
  const onNeedsForm = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Harness onImported={onImported} onNeedsForm={onNeedsForm} fields={fields} />
    </QueryClientProvider>
  )
  return { onImported, onNeedsForm }
}

const choose = (file: File) =>
  fireEvent.change(screen.getByTestId('gpx-file-input'), { target: { files: [file] } })

beforeEach(() => {
  mutateAsync.mockReset()
  notify.mockReset()
})
afterEach(cleanup)

describe('useGpxRouteImport (WEB-237)', () => {
  it('opens the file dialog, creates the route named after its track and hands it over', async () => {
    const route = { slug: 'boucle', name: 'Boucle du lac' } as RouteDto
    mutateAsync.mockResolvedValue(route)
    const { onImported, onNeedsForm } = renderHarness()
    const input = screen.getByTestId('gpx-file-input') as HTMLInputElement
    const click = vi.spyOn(input, 'click')
    fireEvent.click(screen.getByText('import'))
    expect(click).toHaveBeenCalledOnce()

    const file = gpx('Boucle du lac')
    choose(file)
    await waitFor(() => expect(onImported).toHaveBeenCalledWith('groupe-1', route))
    expect(mutateAsync).toHaveBeenCalledWith({
      teamSlug: 'club',
      data: {
        route: expect.objectContaining({
          name: 'Boucle du lac',
          surfaceType: 'GRAVEL',
          visibility: 'TEAM',
        }),
        gpxFile: file,
      },
    })
    expect(onNeedsForm).not.toHaveBeenCalled()
    expect(screen.getByTestId('busy').textContent).toBe('')
  })

  it('does nothing for a file it was not asked for', async () => {
    const { onImported } = renderHarness()
    choose(gpx('Boucle du lac'))
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(mutateAsync).not.toHaveBeenCalled()
    expect(onImported).not.toHaveBeenCalled()
  })

  it('refuses a file that is not a .gpx, without creating anything', async () => {
    renderHarness()
    fireEvent.click(screen.getByText('import'))
    choose(gpx('Notes', 'notes.txt'))
    await waitFor(() =>
      expect(notify).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'routes.create.validation.invalidFileType' })
      )
    )
    expect(mutateAsync).not.toHaveBeenCalled()
  })

  it('hands a file it cannot name to the creation form', async () => {
    const { onImported, onNeedsForm } = renderHarness()
    fireEvent.click(screen.getByText('import'))
    const file = new File(['not a gpx'], 'A.gpx')
    choose(file)
    await waitFor(() => expect(onNeedsForm).toHaveBeenCalledWith('groupe-1', file))
    expect(mutateAsync).not.toHaveBeenCalled()
    expect(onImported).not.toHaveBeenCalled()
  })

  it('leaves the form as it was when the server refuses the file', async () => {
    mutateAsync.mockRejectedValue(new Error('refused'))
    const { onImported } = renderHarness()
    fireEvent.click(screen.getByText('import'))
    choose(gpx('Boucle du lac'))
    await waitFor(() => expect(mutateAsync).toHaveBeenCalled())
    await waitFor(() => expect(screen.getByTestId('busy').textContent).toBe(''))
    expect(onImported).not.toHaveBeenCalled()
  })

  it('names the route itself, never asks the form and keeps quiet, with `fields` (WEB-250)', async () => {
    const route = { slug: 'sheet', name: 'Sortie – Groupe A' } as RouteDto
    mutateAsync.mockResolvedValue(route)
    const { onImported, onNeedsForm } = renderHarness(() => ({
      name: 'Sortie – Groupe A',
      visibility: 'PUBLIC_UNLISTED',
      surfaceType: 'MTB',
    }))
    fireEvent.click(screen.getByText('import'))
    // A file no name could be read from: still imported, under the sheet's name
    const file = new File(['not a gpx'], 'A.gpx')
    choose(file)
    await waitFor(() => expect(onImported).toHaveBeenCalledWith('groupe-1', route))
    expect(mutateAsync).toHaveBeenCalledWith({
      teamSlug: 'club',
      data: {
        route: expect.objectContaining({
          name: 'Sortie – Groupe A',
          surfaceType: 'MTB',
          visibility: 'PUBLIC_UNLISTED',
        }),
        gpxFile: file,
      },
    })
    expect(onNeedsForm).not.toHaveBeenCalled()
    expect(notify).not.toHaveBeenCalled()
  })
})
