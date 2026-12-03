import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useForm } from '@mantine/form'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { RideRequest, RouteDto, TeamDetailDto } from '@/api/dto'
import { encode2 } from '@/lib/polyline'

const mutateAsync = vi.hoisted(() => vi.fn())
const notify = vi.hoisted(() => vi.fn())
const offer = vi.hoisted(() => vi.fn())
const invalidateRoutes = vi.hoisted(() => vi.fn())
const invalidateQuota = vi.hoisted(() => vi.fn())

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
vi.mock('@mantine/notifications', () => ({ notifications: { show: notify } }))
vi.mock('@/api/endpoints/routes/routes', () => ({ useCreateRoute: () => ({ mutateAsync }) }))
vi.mock('@/lib/routeCacheInvalidation', () => ({ invalidateRouteQueries: invalidateRoutes }))
vi.mock('@/lib/plannerQuota', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/plannerQuota')>()),
  invalidatePlannerQuota: invalidateQuota,
}))
vi.mock('../../planner/usePlannerQuotaRefusal', () => ({
  usePlannerQuotaRefusal: () => ({ offer, modal: null }),
}))

import { useSheetRouteCreation, type SheetRouteCreation } from './useSheetRouteCreation'

const TEAM = {
  slug: 'club',
  role: 'ORGANIZER',
  defaultContentVisibility: 'TEAM',
  allowedContentVisibilities: { route: ['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'] },
  plannerQuota: { limit: 20, used: 3, resetsOn: '2027-01-01' },
} as unknown as TeamDetailDto

let api: SheetRouteCreation
let formApi: ReturnType<typeof useForm<RideRequest>>

function Harness({ values }: { values: RideRequest }) {
  const form = useForm<RideRequest>({ initialValues: values })
  formApi = form
  api = useSheetRouteCreation({
    form,
    team: TEAM,
    label: (i) => form.values.groups[i]?.name ?? `Groupe ${i + 1}`,
    dateLabel: '5 déc.',
  })
  return <>{api.overlays}</>
}

const values = (over: Partial<RideRequest> = {}) =>
  ({
    name: 'Social ride',
    visibility: 'PUBLIC',
    groups: [
      { name: 'Groupe A', routeSlug: 'old', practice: 'GRAVEL' },
      { name: 'Groupe B', routeSlug: 'old', practice: 'GRAVEL' },
    ],
    ...over,
  }) as unknown as RideRequest

const polyline = encode2([
  [4.8, 45.7],
  [4.9, 45.8],
])
const created = {
  slug: 'new',
  name: 'Social ride – Groupe A et Groupe B',
  permissions: { canDelete: true },
} as unknown as RouteDto

function renderHarness(v = values()) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Harness values={v} />
    </QueryClientProvider>
  )
}

beforeEach(() => {
  for (const m of [mutateAsync, notify, offer, invalidateRoutes, invalidateQuota]) m.mockReset()
  mutateAsync.mockResolvedValue(created)
})
afterEach(cleanup)

describe('useSheetRouteCreation (WEB-250)', () => {
  it('creates from a polyline: named, aligned, as points, never a GPX', async () => {
    renderHarness()
    let route: RouteDto | undefined
    await act(async () => {
      route = await api.fromPolyline({ indices: [0, 1] }, polyline, 'GRAVEL', {
        parentSlug: 'old',
        parentName: 'Route 1',
        sharedM: 61_000,
      })
    })
    expect(route).toBe(created)
    const body = mutateAsync.mock.calls[0][0]
    expect(body.teamSlug).toBe('club')
    expect(body.data.gpxFile).toBeUndefined()
    expect(body.data.route).toMatchObject({
      name: 'Social ride – Groupe A et Groupe B',
      visibility: 'PUBLIC_UNLISTED',
      surfaceType: 'GRAVEL',
      excludedFromGenerator: false,
    })
    expect(body.data.route.points).toEqual([
      { lat: 45.7, lng: 4.8 },
      { lat: 45.8, lng: 4.9 },
    ])
    expect(body.data.route.plannerState).toBeUndefined()
  })

  it('gives the route to the target, remembers it and its lineage, refreshes the caches', async () => {
    renderHarness()
    await act(async () => {
      await api.fromPolyline({ indices: [0, 1] }, polyline, 'GRAVEL', {
        parentSlug: 'old',
        parentName: 'Route 1',
        sharedM: 61_000,
      })
    })
    expect(formApi.getValues().groups.map((g) => g.routeSlug)).toEqual(['new', 'new'])
    expect(api.createdHere.get('new')).toEqual({ name: created.name, canDelete: true })
    expect(api.lineage.get('new')?.sharedM).toBe(61_000)
    expect(invalidateRoutes).toHaveBeenCalled()
    expect(invalidateQuota).toHaveBeenCalled()
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('Social ride') })
    )
    api.forget('new')
    await waitFor(() => expect(api.createdHere.has('new')).toBe(false))
    expect(api.lineage.has('new')).toBe(false)
  })

  it('moves the variants of a realigned route to its copy, keeping the smaller share (WEB-251)', async () => {
    renderHarness()
    await act(async () => {
      await api.fromPolyline({ indices: [0] }, polyline, 'GRAVEL', {
        parentSlug: 'old',
        parentName: 'Route 1',
        sharedM: 61_000,
      })
    })
    // the realigned copy is given to the group first, as `accept` does
    act(() => formApi.setFieldValue('groups.0.routeSlug', 'copy'))
    act(() => api.relink('old', 'copy', 'Copie', 50_000))
    await waitFor(() => expect(api.lineage.get('new')?.parentSlug).toBe('copy'))
    expect(api.lineage.get('new')).toEqual({
      parentSlug: 'copy',
      parentName: 'Copie',
      sharedM: 50_000,
    })
  })

  it('does not move the variants to a copy that no group has (WEB-272)', async () => {
    renderHarness()
    await act(async () => {
      await api.fromPolyline({ indices: [0] }, polyline, 'GRAVEL', {
        parentSlug: 'old',
        parentName: 'Route 1',
        sharedM: 61_000,
      })
    })
    act(() => api.relink('old', 'copy', 'Copie', 50_000))
    expect(api.lineage.get('new')?.parentSlug).toBe('old')
  })

  it('creates one route at a time (WEB-274)', async () => {
    renderHarness()
    let release: (r: RouteDto) => void = () => {}
    mutateAsync.mockReturnValueOnce(new Promise<RouteDto>((resolve) => (release = resolve)))
    let first: Promise<RouteDto | undefined> = Promise.resolve(undefined)
    let second: RouteDto | undefined = created
    await act(async () => {
      first = api.fromPolyline({ indices: [0] }, polyline, 'GRAVEL')
      second = await api.fromPolyline({ indices: [1] }, polyline, 'GRAVEL')
    })
    expect(second).toBeUndefined()
    expect(mutateAsync).toHaveBeenCalledTimes(1)
    await act(async () => {
      release(created)
      await first
    })
    // once the first is over, a creation goes again
    await act(async () => {
      await api.fromPolyline({ indices: [1] }, polyline, 'GRAVEL')
    })
    expect(mutateAsync).toHaveBeenCalledTimes(2)
  })

  it('does not overwrite a group whose route changed meanwhile', async () => {
    let release: (r: RouteDto) => void = () => {}
    mutateAsync.mockReturnValue(new Promise<RouteDto>((resolve) => (release = resolve)))
    renderHarness()
    let promise!: Promise<unknown>
    act(() => {
      promise = api.fromPolyline({ indices: [0, 1] }, polyline, 'GRAVEL')
    })
    expect(api.pending).toEqual({ indices: [0, 1] })
    act(() => formApi.setFieldValue('groups.1.routeSlug', 'elsewhere'))
    await act(async () => {
      release(created)
      await promise
    })
    expect(formApi.getValues().groups.map((g) => g.routeSlug)).toEqual(['new', 'elsewhere'])
    expect(api.pending).toBeNull()
  })

  it('gives nobody, and says so, when every group changed meanwhile', async () => {
    let release: (r: RouteDto) => void = () => {}
    mutateAsync.mockReturnValue(new Promise<RouteDto>((resolve) => (release = resolve)))
    renderHarness()
    let promise!: Promise<unknown>
    act(() => {
      promise = api.fromPolyline({ indices: [0] }, polyline, 'GRAVEL')
    })
    act(() => formApi.setFieldValue('groups.0.routeSlug', 'elsewhere'))
    await act(async () => {
      release(created)
      await promise
    })
    expect(formApi.getValues().groups.map((g) => g.routeSlug)).toEqual(['elsewhere', 'old'])
    expect(api.createdHere.has('new')).toBe(false)
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('aucun ne l') })
    )
  })

  it('sends the planner state, or the points, and counts a drawn track only', async () => {
    renderHarness()
    const plannerState = { pieces: [] } as never
    await act(async () => {
      await api.fromPlanner({ indices: [0] }, { plannerState }, 'ROAD')
    })
    expect(mutateAsync.mock.calls[0][0].data.route.plannerState).toBe(plannerState)
    expect(invalidateQuota).toHaveBeenCalled()

    invalidateQuota.mockReset()
    const file = new File(['<gpx/>'], 'a.gpx')
    await act(async () => {
      await api.fromPlanner({ indices: [0] }, { file }, 'ROAD')
    })
    expect(mutateAsync.mock.calls[1][0].data.gpxFile).toBe(file)
    expect(invalidateQuota).not.toHaveBeenCalled()
  })

  it('hands a quota refusal to its dialog and gives nothing', async () => {
    const error = new Error('PLANNER_QUOTA_REACHED')
    mutateAsync.mockRejectedValue(error)
    renderHarness()
    let route: RouteDto | undefined = created
    await act(async () => {
      route = await api.fromPolyline({ indices: [0] }, polyline, 'ROAD')
    })
    expect(route).toBeUndefined()
    expect(offer).toHaveBeenCalledWith(error)
    expect(formApi.getValues().groups[0].routeSlug).toBe('old')
    expect(api.createdHere.size).toBe(0)
  })

  it('takes the practice of the groups, else the fallback, else road', () => {
    renderHarness(
      values({
        groups: [{ name: 'A', practice: 'MTB' }, { name: 'B', practice: 'ROAD' }, { name: 'C' }],
      } as Partial<RideRequest>)
    )
    expect(api.surfaceFor({ indices: [0] })).toBe('MTB')
    expect(api.surfaceFor({ indices: [0, 1] }, 'GRAVEL')).toBe('GRAVEL')
    expect(api.surfaceFor({ indices: [0, 1] })).toBe('ROAD')
  })

  it('imports a file under the sheet name and quota-free', async () => {
    renderHarness()
    fireEvent.click(document.body)
    act(() => api.importGpx({ indices: [0, 1] }))
    const file = new File(['<gpx/>'], 'trace.gpx')
    fireEvent.change(screen.getByTestId('gpx-file-input'), { target: { files: [file] } })
    await waitFor(() => expect(mutateAsync).toHaveBeenCalled())
    const body = mutateAsync.mock.calls[0][0]
    expect(body.data.gpxFile).toBe(file)
    expect(body.data.route).toMatchObject({
      name: 'Social ride – Groupe A et Groupe B',
      visibility: 'PUBLIC_UNLISTED',
      surfaceType: 'GRAVEL',
    })
    await waitFor(() =>
      expect(formApi.getValues().groups.map((g) => g.routeSlug)).toEqual(['new', 'new'])
    )
    expect(invalidateQuota).not.toHaveBeenCalled()
    expect(api.createdHere.has('new')).toBe(true)
  })
})
