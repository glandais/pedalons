import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type {
  GeneratedRouteDto,
  RouteGeneratorCatalogResponse,
  RouteGeneratorResponse,
  TeamDetailDto,
} from '@/api/dto'
import { ApiClientError } from '@/lib/apiError'

const generateMock = vi.hoisted(() => vi.fn())
const catalogMock = vi.hoisted(() => vi.fn())
const counts = vi.hoisted(() => ({
  state: { counts: { ROAD: 2, GRAVEL: 1, MTB: 0 }, isPending: false } as {
    counts: { ROAD?: number; GRAVEL?: number; MTB?: number }
    isPending: boolean
  },
}))
const places = vi.hoisted(() => ({
  state: { startPlaces: [], endPlaces: [] } as {
    startPlaces: { id: string; name: string; point: { lat: number; lng: number } }[]
    endPlaces: { id: string; name: string; point: { lat: number; lng: number } }[]
  },
}))
const mapProps = vi.hoisted(() => ({ last: undefined as Record<string, unknown> | undefined }))

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
vi.mock('@/api/endpoints/route-generator/route-generator', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/endpoints/route-generator/route-generator')>()),
  generateRoutes: generateMock,
  getRouteGeneratorCatalog: catalogMock,
}))
vi.mock('@/pages/route/routeGeneratorData', () => ({
  useGeneratorTypeCounts: () => counts.state,
  useGeneratorPlaces: () => places.state,
}))
// The map is out of scope: a stand-in that exposes what the panel gives it, and places points.
vi.mock('./RouteGeneratorMap', () => ({
  RouteGeneratorMap: (props: {
    candidates: unknown[]
    selected: number
    clickMode: string | null
    onSelect: (index: number) => void
    onPick: (mode: 'start' | 'end', point: { lat: number; lng: number }) => void
  }) => {
    mapProps.last = props as never
    return (
      <div
        data-testid="map"
        data-lines={props.candidates.length}
        data-selected={props.selected}
        data-click-mode={props.clickMode}
      >
        <button onClick={() => props.onSelect(2)}>select third line</button>
        <button onClick={() => props.onPick('end', { lat: 45, lng: 6 })}>pick far end</button>
        <button onClick={() => props.onPick('end', { lat: 45.01, lng: 5.01 })}>
          pick near end
        </button>
        <button onClick={() => props.onPick('start', { lat: 46, lng: 4 })}>pick start</button>
      </div>
    )
  },
}))

import {
  RouteGeneratorPanel,
  type RouteGeneratorPanelParams,
  type UnplacedPlaces,
} from './RouteGeneratorPanel'
import { generatorParamPatch } from '@/hooks/filters/routeGeneratorFilters'

const TEAM = (over: Record<string, unknown> = {}) =>
  ({
    slug: 'club',
    role: 'ORGANIZER',
    enableRoutePlanner: true,
    geometry: { type: 'Point', coordinates: [5, 45] },
    ...over,
  }) as unknown as TeamDetailDto

const candidate = (over: Partial<GeneratedRouteDto> = {}): GeneratedRouteDto => ({
  polyline: '_p~iF~ps|U',
  fingerprint: '0123456789abcdef',
  distanceM: 82000,
  ascentM: 640,
  descentM: 640,
  teamShare: 0.5,
  unpavedShare: 0,
  sharedM: 0,
  crossings: 0,
  bounds: { minLat: 45, minLon: 5, maxLat: 45.1, maxLon: 5.1 },
  ...over,
})

const response = (over: Partial<RouteGeneratorResponse> = {}): RouteGeneratorResponse => ({
  candidates: [
    candidate({ distanceM: 82000, ascentM: 640, teamShare: 0.8, sharedM: 1200 }),
    candidate({ distanceM: 79000, ascentM: 700, teamShare: 1, sharedM: 40 }),
    candidate({ distanceM: 85000, ascentM: 500, teamShare: 0.3 }),
  ],
  partialCoverage: false,
  ...over,
})

const DEFAULTS: RouteGeneratorPanelParams = {
  distanceKm: 50,
  discovery: 0.25,
  seed: 0,
  selected: 0,
  go: false,
}

function Harness({
  team,
  initial,
  unplaced,
  catalog,
}: {
  team: TeamDetailDto
  initial?: Partial<RouteGeneratorPanelParams>
  unplaced?: UnplacedPlaces
  catalog?: boolean
}) {
  const [params, setParams] = useState<RouteGeneratorPanelParams>({ ...DEFAULTS, ...initial })
  const more = () => setParams((p) => ({ ...p, seed: p.seed + 1, selected: 0, go: true }))
  return (
    <>
      <RouteGeneratorPanel
        team={team}
        layout="page"
        params={params}
        onParamsChange={(patch) =>
          setParams((p) => ({ ...p, ...generatorParamPatch(patch) }) as never)
        }
        onGenerate={() => (params.go ? more() : setParams((p) => ({ ...p, go: true })))}
        onMoreProposals={more}
        onSelect={(selected) => setParams((p) => ({ ...p, selected }))}
        onOpen={onOpen}
        unplaced={unplaced}
        catalog={catalog}
      />
      <output data-testid="bearing">{params.bearing ?? ''}</output>
    </>
  )
}
const onOpen = vi.fn()

// The team's location is 45, 5; the backend measures its usual start there
const catalogResponse = (
  over: Partial<RouteGeneratorCatalogResponse> = {}
): RouteGeneratorCatalogResponse => ({
  type: 'ROAD',
  distanceKm: 50,
  start: { lat: 45.0005, lng: 5.0005 },
  preparedAt: '2026-12-14T03:10:00Z',
  routes: [
    { bearing: 'N', route: candidate({ distanceM: 51000, teamShare: 0.4 }) },
    { bearing: 'NE', route: candidate({ distanceM: 49000, teamShare: 0.6 }) },
    { bearing: 'S', route: candidate({ distanceM: 52000, teamShare: 0.2 }) },
  ],
  ...over,
})

function renderPanel(
  team = TEAM(),
  initial?: Partial<RouteGeneratorPanelParams>,
  unplaced?: UnplacedPlaces,
  catalog?: boolean
) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MantineProvider>
        <Harness team={team} initial={initial} unplaced={unplaced} catalog={catalog} />
      </MantineProvider>
    </QueryClientProvider>
  )
}

const generate = () => screen.getByRole('button', { name: 'Générer' }) as HTMLButtonElement
const cards = () => screen.queryAllByTestId('generated-route-card')

describe('RouteGeneratorPanel (WEB-179)', () => {
  beforeEach(() => {
    // Mantine's combobox scrolls to the selected option, which jsdom does not implement
    Element.prototype.scrollIntoView = vi.fn()
    generateMock.mockReset()
    catalogMock.mockReset().mockResolvedValue(catalogResponse({ routes: [] }))
    onOpen.mockReset()
    counts.state = { counts: { ROAD: 2, GRAVEL: 1, MTB: 0 }, isPending: false }
    places.state = { startPlaces: [], endPlaces: [] }
  })
  afterEach(cleanup)

  it('cannot generate for a team without location until a start is chosen', () => {
    renderPanel(TEAM({ geometry: undefined }))
    expect(generate().disabled).toBe(true)
    expect(screen.getByText('Choisissez un départ sur la carte.')).toBeTruthy()
    expect(screen.getByText(/L'équipe n'a ni localisation ni lieu de départ/)).toBeTruthy()
    fireEvent.click(screen.getByText('pick start'))
    expect(generate().disabled).toBe(false)
  })

  it('cannot generate with an end « Ailleurs » that is not placed yet', () => {
    // Neither a team location nor an end place: the map is the only way to place the end
    renderPanel(TEAM({ geometry: undefined }), { start: '45.00000,5.00000' })
    expect(generate().disabled).toBe(false)
    fireEvent.click(screen.getByText('Ailleurs'))
    expect(generate().disabled).toBe(true)
    expect(screen.getByTestId('map').getAttribute('data-click-mode')).toBe('end')
    expect(screen.getByText("Choisissez l'arrivée sur la carte.")).toBeTruthy()
    fireEvent.click(screen.getByText('pick near end'))
    expect(generate().disabled).toBe(false)
  })

  it('opens on « Ailleurs » for a ride end without position, and waits for the end', () => {
    renderPanel(TEAM({ geometry: undefined }), { start: '45.00000,5.00000' }, { end: 'Col' })
    expect(
      screen.getByText(/« Col », le lieu d'arrivée de la sortie, n'a pas de position/)
    ).toBeTruthy()
    expect(generate().disabled).toBe(true)
    fireEvent.click(screen.getAllByText('Choisir sur la carte').at(-1)!)
    expect(screen.getByTestId('map').getAttribute('data-click-mode')).toBe('end')
    fireEvent.click(screen.getByText('pick near end'))
    expect(generate().disabled).toBe(false)
    expect(screen.queryByText(/« Col »/)).toBeNull()
  })

  it('says a ride start has no position until a start is chosen', () => {
    renderPanel(TEAM(), {}, { start: 'Gare' })
    expect(
      screen.getByText(/« Gare », le lieu de départ de la sortie, n'a pas de position/)
    ).toBeTruthy()
    fireEvent.click(screen.getByText('pick start'))
    expect(screen.queryByText(/« Gare »/)).toBeNull()
  })

  it('offers the start places of a team without location, and sends the one picked', async () => {
    generateMock.mockResolvedValue(response())
    places.state = {
      startPlaces: [{ id: 'p1', name: 'Parking du stade', point: { lat: 45.2, lng: 5.7 } }],
      endPlaces: [],
    }
    renderPanel(TEAM({ geometry: undefined }))
    expect(generate().disabled).toBe(true)
    expect(screen.getByText('Choisissez un départ dans la liste ou sur la carte.')).toBeTruthy()
    expect(screen.queryByText(/L'équipe n'a ni localisation/)).toBeNull()
    fireEvent.click(screen.getByRole('combobox', { name: 'Départ' }))
    expect(
      screen.queryByRole('option', { name: "Localisation de l'équipe", hidden: true })
    ).toBeNull()
    fireEvent.click(screen.getByRole('option', { name: 'Parking du stade', hidden: true }))
    fireEvent.click(generate())
    await waitFor(() => expect(generateMock).toHaveBeenCalled())
    expect(generateMock.mock.calls[0][1].start).toEqual({ lat: 45.2, lng: 5.7 })
  })

  it('names the place that stands at the team location, and lists it once (WEB-301)', () => {
    const team = TEAM()
    const [lng, lat] = team.geometry!.coordinates!
    places.state = {
      startPlaces: [{ id: 'p1', name: 'Fonderies', point: { lat, lng } }],
      endPlaces: [],
    }
    renderPanel(team)
    const select = screen.getByRole('combobox', { name: 'Départ' }) as HTMLInputElement
    expect(select.value).toBe('Fonderies')
    fireEvent.click(select)
    const options = screen.getAllByRole('option', { hidden: true }).map((o) => o.textContent)
    expect(options).toEqual(['Fonderies'])
  })

  it('lists the team location first and recognises a place from its point', async () => {
    generateMock.mockResolvedValue(response())
    places.state = {
      startPlaces: [{ id: 'p1', name: 'Parking du stade', point: { lat: 45.2, lng: 5.7 } }],
      endPlaces: [],
    }
    renderPanel(TEAM(), { start: '45.20000,5.70000' })
    const select = screen.getByRole('combobox', { name: 'Départ' }) as HTMLInputElement
    expect(select.value).toBe('Parking du stade')
    fireEvent.click(select)
    const options = screen.getAllByRole('option', { hidden: true }).map((o) => o.textContent)
    expect(options).toEqual(["Localisation de l'équipe", 'Parking du stade'])
    // Back to the team location: no start is sent at all
    fireEvent.click(screen.getByRole('option', { name: "Localisation de l'équipe", hidden: true }))
    fireEvent.click(generate())
    await waitFor(() => expect(generateMock).toHaveBeenCalled())
    expect('start' in generateMock.mock.calls[0][1]).toBe(false)
  })

  it('filters the places as the name is typed', async () => {
    generateMock.mockResolvedValue(response())
    places.state = {
      startPlaces: [
        { id: 'p1', name: 'Parking du stade', point: { lat: 45.2, lng: 5.7 } },
        { id: 'p2', name: 'Place de la mairie', point: { lat: 45.3, lng: 5.8 } },
      ],
      endPlaces: [],
    }
    renderPanel(TEAM())
    const select = screen.getByRole('combobox', { name: 'Départ' })
    // Mantine takes a change on an unfocused input for an autofill, not for typing
    select.focus()
    fireEvent.click(select)
    fireEvent.change(select, { target: { value: 'mai' } })
    const options = screen.getAllByRole('option', { hidden: true }).map((o) => o.textContent)
    expect(options).toEqual(['Place de la mairie'])
    fireEvent.change(select, { target: { value: 'zzz' } })
    expect(screen.queryAllByRole('option', { hidden: true })).toEqual([])
    expect(screen.getByText('Aucun lieu ne correspond')).toBeTruthy()
    fireEvent.change(select, { target: { value: 'stade' } })
    fireEvent.click(screen.getByRole('option', { name: 'Parking du stade', hidden: true }))
    fireEvent.click(generate())
    await waitFor(() => expect(generateMock).toHaveBeenCalled())
    expect(generateMock.mock.calls[0][1].start).toEqual({ lat: 45.2, lng: 5.7 })
  })

  it('shows a point clicked on the map as such in the list', () => {
    renderPanel(TEAM())
    fireEvent.click(screen.getByText('pick start'))
    expect((screen.getByRole('combobox', { name: 'Départ' }) as HTMLInputElement).value).toBe(
      'Point choisi sur la carte'
    )
  })

  it('offers the team location and the end places for an end « Ailleurs »', async () => {
    generateMock.mockResolvedValue(response())
    places.state = {
      startPlaces: [],
      endPlaces: [{ id: 'p2', name: 'Gare', point: { lat: 45.05, lng: 5.05 } }],
    }
    renderPanel()
    fireEvent.click(screen.getByText('Ailleurs'))
    // A list to pick from: the map does not take the click until asked
    expect(screen.getByTestId('map').getAttribute('data-click-mode')).toBeNull()
    expect(generate().disabled).toBe(true)
    expect(screen.getByText("Choisissez l'arrivée dans la liste ou sur la carte.")).toBeTruthy()
    const endSelect = screen.getByRole('combobox', { name: "Lieu d'arrivée" })
    fireEvent.click(endSelect)
    const listbox = document.getElementById(endSelect.getAttribute('aria-controls')!)!
    const options = within(listbox)
      .getAllByRole('option', { hidden: true })
      .map((o) => o.textContent)
    expect(options).toEqual(["Localisation de l'équipe", 'Gare'])
    fireEvent.click(screen.getByRole('option', { name: 'Gare', hidden: true }))
    fireEvent.click(generate())
    await waitFor(() => expect(generateMock).toHaveBeenCalled())
    expect(generateMock.mock.calls[0][1].end).toEqual({ lat: 45.05, lng: 5.05 })
  })

  it('sends the dominant type, no start and no bearing for the team location', async () => {
    generateMock.mockResolvedValue(response())
    renderPanel()
    fireEvent.click(generate())
    await waitFor(() => expect(generateMock).toHaveBeenCalledTimes(1))
    const [slug, body, options] = generateMock.mock.calls[0]
    expect(slug).toBe('club')
    expect(body).toEqual({ distanceKm: 50, discovery: 0.25, type: 'ROAD', seed: 0 })
    expect(options).toEqual({ skipErrorToast: true })
  })

  it('hides the paths control on a road ride and sends no unpaved', async () => {
    generateMock.mockResolvedValue(response())
    renderPanel(TEAM(), { unpaved: 'HIGH' })
    expect(screen.queryByRole('radio', { name: 'Beaucoup' })).toBeNull()
    fireEvent.click(generate())
    await waitFor(() => expect(generateMock).toHaveBeenCalled())
    expect('unpaved' in generateMock.mock.calls[0][1]).toBe(false)
  })

  it('offers the paths control on a gravel ride, at the usual stop, and sends the chosen one', async () => {
    generateMock.mockResolvedValue(response())
    renderPanel(TEAM(), { type: 'GRAVEL' })
    expect(
      (screen.getByRole('radio', { name: "Comme d'habitude" }) as HTMLInputElement).checked
    ).toBe(true)
    fireEvent.click(screen.getByRole('radio', { name: 'Beaucoup' }))
    fireEvent.click(generate())
    await waitFor(() => expect(generateMock).toHaveBeenCalled())
    expect(generateMock.mock.calls[0][1]).toMatchObject({ type: 'GRAVEL', unpaved: 'HIGH' })
  })

  it('stops the distance slider at the backend maximum, 200 km', async () => {
    generateMock.mockResolvedValue(response())
    renderPanel()
    const slider = screen.getByRole('slider', { name: 'Distance' })
    expect(slider.getAttribute('aria-valuemax')).toBe('200')
    fireEvent.keyDown(slider, { key: 'End' })
    fireEvent.click(generate())
    await waitFor(() => expect(generateMock).toHaveBeenCalled())
    expect(generateMock.mock.calls[0][1].distanceKm).toBe(200)
  })

  it('moves the sliders by a useful large step with Shift+Arrow', () => {
    renderPanel()
    const distance = screen.getByRole('slider', { name: 'Distance' })
    const before = Number(distance.getAttribute('aria-valuenow'))
    fireEvent.keyDown(distance, { key: 'ArrowRight', shiftKey: true })
    expect(Number(distance.getAttribute('aria-valuenow'))).toBe(before + 20)

    // Ten steps, Mantine's default, would jump from one end of the scale to the other.
    const discovery = screen
      .getAllByRole('slider')
      .find((slider) => slider.getAttribute('aria-valuemax') === '1')!
    fireEvent.keyDown(discovery, { key: 'Home' })
    fireEvent.keyDown(discovery, { key: 'ArrowRight', shiftKey: true })
    expect(discovery.getAttribute('aria-valuenow')).toBe('0.5')
  })

  it('takes the type with the most routes', async () => {
    counts.state = { counts: { ROAD: 1, GRAVEL: 4, MTB: 0 }, isPending: false }
    generateMock.mockResolvedValue(response())
    renderPanel()
    fireEvent.click(generate())
    await waitFor(() => expect(generateMock).toHaveBeenCalled())
    expect(generateMock.mock.calls[0][1].type).toBe('GRAVEL')
  })

  it('does not send the bearing when the end is far, and the compass is disabled', async () => {
    generateMock.mockResolvedValue(response())
    renderPanel(TEAM(), { bearing: 'N', distanceKm: 50 })
    fireEvent.click(screen.getByText('Ailleurs'))
    fireEvent.click(screen.getByText('pick far end'))
    // 6° of longitude at 45°N is about 470 km: far
    expect((screen.getByRole('button', { name: 'Nord' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(generate())
    await waitFor(() => expect(generateMock).toHaveBeenCalled())
    expect('bearing' in generateMock.mock.calls[0][1]).toBe(false)
    expect(generateMock.mock.calls[0][1].end).toEqual({ lat: 45, lng: 6 })
  })

  it('sends the bearing for a near end', async () => {
    generateMock.mockResolvedValue(response())
    renderPanel(TEAM(), { bearing: 'N' })
    fireEvent.click(screen.getByText('Ailleurs'))
    fireEvent.click(screen.getByText('pick near end'))
    fireEvent.click(generate())
    await waitFor(() => expect(generateMock).toHaveBeenCalled())
    expect(generateMock.mock.calls[0][1].bearing).toBe('N')
  })

  it('shows the cards in the API order, with the shared stretch from 100 m and no unpaved share on a road ride', async () => {
    generateMock.mockResolvedValue(response())
    renderPanel()
    fireEvent.click(generate())
    await waitFor(() => expect(cards()).toHaveLength(3))
    expect(screen.getByTestId('map').getAttribute('data-lines')).toBe('3')
    const [first, second, third] = cards()
    expect(within(first).getByText('Proposition 1')).toBeTruthy()
    expect(within(first).getByText(/82([,.]0)?\s?km/)).toBeTruthy()
    expect(within(first).getByText(/Dénivelé positif 640/)).toBeTruthy()
    expect(within(first).getByText(/80\s?% sur les routes de l'équipe/)).toBeTruthy()
    expect(within(first).getByText(/Tronçon commun aller-retour/)).toBeTruthy()
    expect(within(second).getByText(/100\s?% sur les routes de l'équipe/)).toBeTruthy()
    expect(within(second).queryByText(/Tronçon commun/)).toBeNull()
    expect(within(third).getByText(/30\s?% sur les routes de l'équipe/)).toBeTruthy()
    expect(within(third).queryByText(/Non revêtu/)).toBeNull()
  })

  it('shows the unpaved share on a gravel ride', async () => {
    generateMock.mockResolvedValue(response())
    renderPanel(TEAM(), { type: 'GRAVEL' })
    fireEvent.click(generate())
    await waitFor(() => expect(cards()).toHaveLength(3))
    expect(within(cards()[0]).getByText(/Non revêtu : 0\s?%/)).toBeTruthy()
  })

  it('says when the area gave fewer or more paths than asked for', async () => {
    generateMock.mockResolvedValue(
      response({
        candidates: [
          candidate({ unpavedShare: 0.3, unpavedTarget: 0.6, unpavedTargetReached: false }),
          candidate({ unpavedShare: 0.8, unpavedTarget: 0.25, unpavedTargetReached: false }),
          candidate({ unpavedShare: 0.58, unpavedTarget: 0.6, unpavedTargetReached: true }),
        ],
      })
    )
    renderPanel(TEAM(), { type: 'GRAVEL' })
    fireEvent.click(generate())
    await waitFor(() => expect(cards()).toHaveLength(3))
    const [first, second, third] = cards()
    expect(within(first).getByText('Moins de chemins que demandé dans ce secteur')).toBeTruthy()
    expect(within(second).getByText('Plus de chemins que demandé dans ce secteur')).toBeTruthy()
    expect(within(third).queryByText(/que demandé/)).toBeNull()
  })

  it('hands the chosen candidate and its type to the host', async () => {
    generateMock.mockResolvedValue(response())
    renderPanel()
    fireEvent.click(generate())
    await waitFor(() => expect(cards()).toHaveLength(3))
    fireEvent.click(within(cards()[1]).getByRole('button', { name: "Ouvrir dans l'éditeur" }))
    expect(onOpen).toHaveBeenCalledTimes(1)
    expect(onOpen.mock.calls[0][0].distanceM).toBe(79000)
    expect(onOpen.mock.calls[0][1]).toBe('ROAD')
  })

  it('« Autres propositions » sends seed 1 and keeps the previous cards, dimmed, until the answer', async () => {
    let release: (r: RouteGeneratorResponse) => void = () => {}
    generateMock.mockResolvedValueOnce(response())
    generateMock.mockImplementationOnce(
      () => new Promise<RouteGeneratorResponse>((resolve) => (release = resolve))
    )
    renderPanel()
    fireEvent.click(generate())
    await waitFor(() => expect(cards()).toHaveLength(3))
    fireEvent.click(screen.getByRole('button', { name: 'Autres propositions' }))
    await waitFor(() => expect(generateMock).toHaveBeenCalledTimes(2))
    expect(generateMock.mock.calls[1][1].seed).toBe(1)
    expect(cards()).toHaveLength(3)
    expect(cards()[0].style.opacity).toBe('0.5')
    release(response({ candidates: [candidate({ distanceM: 90000 })] }))
    await waitFor(() => expect(cards()).toHaveLength(1))
    expect(cards()[0].style.opacity).toBe('1')
  })

  it('a changed parameter drops the results', async () => {
    generateMock.mockResolvedValue(response())
    renderPanel()
    fireEvent.click(generate())
    await waitFor(() => expect(cards()).toHaveLength(3))
    fireEvent.click(screen.getByText('Gravel'))
    expect(cards()).toHaveLength(0)
    expect(screen.getByText('Aucune proposition pour le moment')).toBeTruthy()
  })

  it('words the failure in French, without a toast, and retries on a busy server', async () => {
    generateMock.mockRejectedValueOnce(new ApiClientError(503, { code: 'ROUTE_GENERATOR_BUSY' }))
    generateMock.mockResolvedValueOnce(response())
    renderPanel()
    fireEvent.click(generate())
    expect(await screen.findByText(/très demandé/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    await waitFor(() => expect(cards()).toHaveLength(3))
  })

  it('names the distance of a refusal and does not offer a retry', async () => {
    generateMock.mockRejectedValue(new ApiClientError(400, { code: 'GENERATOR_NO_ROUTE' }))
    renderPanel(TEAM(), { distanceKm: 120 })
    fireEvent.click(generate())
    expect(await screen.findByText(/pour 120([,.]0)?\s?km/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Réessayer' })).toBeNull()
  })

  it.each([
    ['GENERATOR_OUT_OF_COVERAGE', /hors de la région que couvre le générateur/],
    ['GENERATOR_NETWORK_NOT_READY', /en préparation pour le générateur/],
    ['GENERATOR_UNAVAILABLE', /indisponible pour le moment/],
  ])('words %s and offers a retry only where it may pass', async (code, message) => {
    generateMock.mockRejectedValue(
      new ApiClientError(code === 'GENERATOR_UNAVAILABLE' ? 503 : 400, { code } as never)
    )
    renderPanel()
    fireEvent.click(generate())
    expect(await screen.findByText(message)).toBeTruthy()
    const retry = screen.queryByRole('button', { name: 'Réessayer' })
    if (code === 'GENERATOR_UNAVAILABLE') expect(retry).not.toBeNull()
    else expect(retry).toBeNull()
  })

  it('shows the date of the team roads and the partial coverage notice', async () => {
    generateMock.mockResolvedValue(
      response({ networkPreparedAt: '2026-11-15T12:10:00Z', partialCoverage: true })
    )
    renderPanel()
    fireEvent.click(generate())
    expect(
      await screen.findByText(/Routes de l'équipe prises en compte jusqu'au .*2026/)
    ).toBeTruthy()
    expect(screen.getByText(/sort de la région couverte/)).toBeTruthy()
  })

  it('shows no notice when the response carries neither', async () => {
    generateMock.mockResolvedValue(response())
    renderPanel()
    fireEvent.click(generate())
    await waitFor(() => expect(cards()).toHaveLength(3))
    expect(screen.queryByText(/prises en compte jusqu'au/)).toBeNull()
    expect(screen.queryByText(/sort de la région couverte/)).toBeNull()
  })

  it('shows no elevation line when the engine gave none', async () => {
    generateMock.mockResolvedValue(
      response({ candidates: [candidate({ ascentM: undefined, descentM: undefined })] })
    )
    renderPanel()
    fireEvent.click(generate())
    await waitFor(() => expect(cards()).toHaveLength(1))
    expect(within(cards()[0]).queryByText(/Dénivelé positif/)).toBeNull()
  })

  it('offers the discovery slider at its second stop by default', () => {
    renderPanel()
    const thumb = screen.getByRole('slider', { name: "Routes de l'équipe ↔ Découverte" })
    expect(thumb.getAttribute('aria-valuenow')).toBe('0.25')
    expect(thumb.getAttribute('aria-valuetext')).toBe("Surtout les routes de l'équipe")
  })

  it("disables « Ouvrir dans l'éditeur » at a spent quota", async () => {
    generateMock.mockResolvedValue(response())
    renderPanel(TEAM({ plannerQuota: { limit: 20, used: 20, resetsOn: '2026-12-01' } }))
    fireEvent.click(generate())
    await waitFor(() => expect(cards()).toHaveLength(3))
    expect(
      (
        within(cards()[0]).getByRole('button', {
          name: "Ouvrir dans l'éditeur",
        }) as HTMLButtonElement
      ).disabled
    ).toBe(true)
    // The tooltip's reason, also the label of the focusable wrapper (WEB-227)
    const reason = within(cards()[0]).getByLabelText(/en offre Essentielle/)
    expect(reason.getAttribute('aria-label')).toContain('le compteur repart le 1er décembre')
  })
})

describe('The rose of the usual start (WEB-312)', () => {
  const rose = () => screen.queryByTestId('catalog-rose')
  const empty = () => screen.queryByText('Aucune proposition pour le moment')
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn()
    generateMock.mockReset()
    catalogMock.mockReset().mockResolvedValue(catalogResponse())
    onOpen.mockReset()
    counts.state = { counts: { ROAD: 2, GRAVEL: 1, MTB: 0 }, isPending: false }
    places.state = { startPlaces: [], endPlaces: [] }
  })
  afterEach(cleanup)

  it('asks nothing without the catalog prop (the modal)', () => {
    renderPanel()
    expect(catalogMock).not.toHaveBeenCalled()
    expect(empty()).toBeTruthy()
  })

  it('shows the night loops from the team location instead of the empty state', async () => {
    renderPanel(TEAM(), { distanceKm: 60 }, undefined, true)
    await waitFor(() => expect(rose()).toBeTruthy())
    expect(catalogMock.mock.calls[0][1]).toEqual({ type: 'ROAD', distanceKm: 60 })
    expect(empty()).toBeNull()
    expect(screen.getByText('Boucles préparées cette nuit')).toBeTruthy()
    // Every loop on the map, the first served shown when no bearing is chosen
    const map = screen.getByTestId('map')
    expect(map.getAttribute('data-lines')).toBe('3')
    expect(map.getAttribute('data-selected')).toBe('0')
    expect(within(rose()!).getByText('Boucle · Nord')).toBeTruthy()
    // A bearing without a loop keeps its place, disabled
    const east = screen.getByRole('button', { name: 'Est : pas de boucle préparée' })
    expect((east as HTMLButtonElement).disabled).toBe(true)
  })

  it('chooses a loop by its bearing, in the query string and on the map', async () => {
    renderPanel(TEAM(), {}, undefined, true)
    await waitFor(() => expect(rose()).toBeTruthy())
    const ne = screen.getByRole('button', { name: /^Nord-est : / })
    expect(ne.getAttribute('aria-label')).toContain("sur les routes de l'équipe")
    fireEvent.click(ne)
    expect(screen.getByTestId('bearing').textContent).toBe('NE')
    expect(ne.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByTestId('map').getAttribute('data-selected')).toBe('1')
    // The compass of the request follows: it is the next generation's direction
    const compass = screen.getByRole('group', { name: 'Direction' })
    expect(
      within(compass).getByRole('button', { name: 'Nord-est' }).getAttribute('aria-pressed')
    ).toBe('true')
    // A line chosen on the map is its bearing
    fireEvent.click(screen.getByText('select third line'))
    expect(screen.getByTestId('bearing').textContent).toBe('S')
    expect(within(rose()!).getByText('Boucle · Sud')).toBeTruthy()
  })

  it('falls back on the first loop for a bearing without one', async () => {
    renderPanel(TEAM(), { bearing: 'W' }, undefined, true)
    await waitFor(() => expect(rose()).toBeTruthy())
    expect(within(rose()!).getByText('Boucle · Nord')).toBeTruthy()
    expect(screen.getByTestId('bearing').textContent).toBe('W')
  })

  it('opens the chosen loop in the editor like a proposal', async () => {
    renderPanel(TEAM(), { bearing: 'S' }, undefined, true)
    await waitFor(() => expect(rose()).toBeTruthy())
    fireEvent.click(within(rose()!).getByRole('button', { name: "Ouvrir dans l'éditeur" }))
    expect(onOpen).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ distanceM: 52000 }),
      'ROAD'
    )
  })

  it('shows the empty state when nothing is prepared', async () => {
    catalogMock.mockResolvedValue(catalogResponse({ routes: [] }))
    renderPanel(TEAM(), {}, undefined, true)
    await waitFor(() => expect(catalogMock).toHaveBeenCalled())
    expect(rose()).toBeNull()
    expect(empty()).toBeTruthy()
  })

  it('says nothing when the call fails', async () => {
    catalogMock.mockRejectedValue(new ApiClientError(403, { code: 'FORBIDDEN' } as never))
    renderPanel(TEAM(), {}, undefined, true)
    await waitFor(() => expect(catalogMock).toHaveBeenCalled())
    expect(rose()).toBeNull()
    expect(empty()).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('shows nothing from a start that is not the usual one', async () => {
    renderPanel(TEAM(), { start: '45.01000,5.00000' }, undefined, true)
    await waitFor(() => expect(catalogMock).toHaveBeenCalled())
    expect(rose()).toBeNull()
    expect(empty()).toBeTruthy()
  })

  it('asks nothing for a ride elsewhere, for MTB, or at a spent quota', () => {
    renderPanel(TEAM(), { end: '45.50000,5.50000' }, undefined, true)
    cleanup()
    renderPanel(TEAM(), { type: 'MTB' }, undefined, true)
    cleanup()
    renderPanel(
      TEAM({ plannerQuota: { limit: 20, used: 20, resetsOn: '2026-12-01' } }),
      {},
      undefined,
      true
    )
    expect(catalogMock).not.toHaveBeenCalled()
  })

  it('gives way to the generated proposals', async () => {
    generateMock.mockResolvedValue(response())
    renderPanel(TEAM(), {}, undefined, true)
    await waitFor(() => expect(rose()).toBeTruthy())
    fireEvent.click(generate())
    await waitFor(() => expect(cards()).toHaveLength(3))
    expect(rose()).toBeNull()
    expect(screen.getByTestId('map').getAttribute('data-lines')).toBe('3')
  })
})

describe('« Générer » on a phone (WEB-250)', () => {
  const scrolled = vi.fn()
  const original = { matchMedia: window.matchMedia, scroll: Element.prototype.scrollIntoView }
  const screenIs = (coarse: boolean) => {
    window.matchMedia = ((query: string) => ({
      matches: coarse && query.includes('coarse'),
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
    })) as never
  }
  beforeEach(() => {
    generateMock.mockReset().mockResolvedValue(response())
    scrolled.mockReset()
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled(this.querySelector('[data-testid="map"]') !== null)
    }
  })
  afterEach(() => {
    cleanup()
    window.matchMedia = original.matchMedia
    Element.prototype.scrollIntoView = original.scroll
  })

  it('brings the map, and the proposals under it, on screen', () => {
    screenIs(true)
    renderPanel()
    fireEvent.click(generate())
    expect(scrolled).toHaveBeenCalledExactlyOnceWith(true)
  })

  it('moves nothing beside the map', () => {
    screenIs(false)
    renderPanel()
    fireEvent.click(generate())
    expect(scrolled).not.toHaveBeenCalled()
  })
})
