import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useForm } from '@mantine/form'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { RideRequest, RouteDetailDto, RouteDto, TeamDetailDto } from '@/api/dto'
import { encode2 } from '@/lib/polyline'

const mutateAsync = vi.hoisted(() => vi.fn())
const duplicateAsync = vi.hoisted(() => vi.fn())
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
vi.mock('@/api/endpoints/routes/routes', () => ({
  useCreateRoute: () => ({ mutateAsync }),
  useDuplicateRoute: () => ({ mutateAsync: duplicateAsync }),
}))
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
let bulk: Record<string, RouteDetailDto> = {}
let formApi: ReturnType<typeof useForm<RideRequest>>

function Harness({ values }: { values: RideRequest }) {
  const form = useForm<RideRequest>({ initialValues: values })
  formApi = form
  api = useSheetRouteCreation({
    form,
    team: TEAM,
    label: (i) => form.values.groups[i]?.name ?? `Groupe ${i + 1}`,
    dateLabel: '5 déc.',
    rideId: 'r1',
    known: (slug) => bulk[slug],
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
  bulk = {}
  for (const m of [mutateAsync, duplicateAsync, notify, offer, invalidateRoutes, invalidateQuota])
    m.mockReset()
  mutateAsync.mockResolvedValue(created)
})
afterEach(cleanup)

describe('useSheetRouteCreation (WEB-250)', () => {
  it('creates from a polyline: named, aligned, as points, never a GPX', async () => {
    renderHarness()
    let route: RouteDto | undefined
    await act(async () => {
      route = await api.fromPolyline({ indices: [0, 1] }, polyline, 'GRAVEL', {
        lineage: { parentSlug: 'old', sharedM: 61_000 },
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
    expect(body.data.route.lineage).toEqual({ parentSlug: 'old', sharedM: 61_000 })
    expect(body.data.route.takeOverVariants).toBeUndefined()
  })

  it('gives the route to the target, remembers it as made here, refreshes the caches', async () => {
    renderHarness()
    await act(async () => {
      await api.fromPolyline({ indices: [0, 1] }, polyline, 'GRAVEL')
    })
    expect(formApi.getValues().groups.map((g) => g.routeSlug)).toEqual(['new', 'new'])
    expect(api.isCreatedHere('new')).toBe(true)
    expect(api.canDelete('new')).toBe(true)
    expect(api.nameOf('new')).toBe(created.name)
    expect(invalidateRoutes).toHaveBeenCalled()
    expect(invalidateQuota).toHaveBeenCalled()
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('Social ride') })
    )
    api.answered('new')
    expect(api.isCreatedHere('new')).toBe(false)
  })

  it('sends the takeover of the variants of a realigned route with the creation (API-246)', async () => {
    renderHarness()
    const takeOverVariants = { fromRouteSlug: 'old', keptM: 50_000, variantSlugs: ['v1'] }
    await act(async () => {
      await api.fromPolyline({ indices: [0] }, polyline, 'GRAVEL', { takeOverVariants })
    })
    expect(mutateAsync.mock.calls[0][0].data.route.takeOverVariants).toEqual(takeOverVariants)
    expect(mutateAsync.mock.calls[0][0].data.route.lineage).toBeUndefined()
  })

  it('reads « made for this ride » from the bulk, and not for another ride (API-246)', () => {
    renderHarness()
    bulk = {
      here: { createdForRideId: 'r1', permissions: { canDelete: true } } as RouteDetailDto,
      other: { createdForRideId: 'r9', permissions: { canDelete: true } } as RouteDetailDto,
      none: {} as RouteDetailDto,
    }
    expect(api.isCreatedHere('here')).toBe(true)
    expect(api.canDelete('here')).toBe(true)
    expect(api.isCreatedHere('other')).toBe(false)
    expect(api.isCreatedHere('none')).toBe(false)
    expect(api.isCreatedHere('unknown')).toBe(false)
  })

  it('reads « made for this ride » even once its question is answered (WEB-260)', () => {
    renderHarness()
    bulk = {
      here: { createdForRideId: 'r1' } as RouteDetailDto,
      other: { createdForRideId: 'r9' } as RouteDetailDto,
    }
    api.answered('here')
    expect(api.isCreatedHere('here')).toBe(false)
    expect(api.isMadeForRide('here')).toBe(true)
    expect(api.isMadeForRide('other')).toBe(false)
  })

  it('copies a route under the sheet name and visibility, quota-free, and gives it as made here (WEB-260)', async () => {
    duplicateAsync.mockResolvedValue({ ...created, slug: 'copy' })
    renderHarness()
    let copy: RouteDto | undefined
    await act(async () => {
      copy = await api.fromCopy({ indices: [0, 1] }, 'old')
    })
    expect(duplicateAsync).toHaveBeenCalledWith({
      teamSlug: 'club',
      routeSlug: 'old',
      // A public ride: the copy is public by link, never the source's PUBLIC
      data: { name: 'Social ride – Groupe A et Groupe B', visibility: 'PUBLIC_UNLISTED' },
    })
    expect(copy?.slug).toBe('copy')
    expect(formApi.getValues().groups.map((g) => g.routeSlug)).toEqual(['copy', 'copy'])
    expect(api.isMadeForRide('copy')).toBe(true)
    expect(api.unsentFor([{ routeSlug: 'copy' }])).toEqual(['copy'])
    expect(invalidateRoutes).toHaveBeenCalled()
    expect(invalidateQuota).not.toHaveBeenCalled()
  })

  it('copies a route of a members-only ride as TEAM (WEB-260)', async () => {
    duplicateAsync.mockResolvedValue({ ...created, slug: 'copy' })
    renderHarness(values({ visibility: 'TEAM' } as Partial<RideRequest>))
    await act(async () => {
      await api.fromCopy({ indices: [0] }, 'old')
    })
    expect(duplicateAsync.mock.calls[0][0].data.visibility).toBe('TEAM')
  })

  it('gives nothing when the copy fails (WEB-260)', async () => {
    duplicateAsync.mockRejectedValue(new Error('refused'))
    renderHarness()
    let copy: RouteDto | undefined
    await act(async () => {
      copy = await api.fromCopy({ indices: [0, 1] }, 'old')
    })
    expect(copy).toBeUndefined()
    expect(formApi.getValues().groups.map((g) => g.routeSlug)).toEqual(['old', 'old'])
  })

  it('keeps a route unsent until its save lands, and only for the groups sent (API-246)', async () => {
    renderHarness()
    await act(async () => {
      await api.fromPolyline({ indices: [0, 1] }, polyline, 'GRAVEL')
    })
    expect(api.unsentFor([{ routeSlug: 'old' }])).toEqual([])
    expect(api.unsentFor([{ routeSlug: 'new' }, { routeSlug: 'old' }])).toEqual(['new'])
    // a failed save does not settle: the next one carries it again
    expect(api.unsentFor([{ routeSlug: 'new' }])).toEqual(['new'])
    api.settle(['new'])
    expect(api.unsentFor([{ routeSlug: 'new' }])).toEqual([])
    // still made here after the save, until it is answered
    expect(api.isCreatedHere('new')).toBe(true)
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
    expect(api.isCreatedHere('new')).toBe(false)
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
    expect(api.isCreatedHere('new')).toBe(false)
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
    expect(api.isCreatedHere('new')).toBe(true)
  })
})
