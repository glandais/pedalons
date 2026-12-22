/**
 * A proposal handed to the planner (route generator, retouch), with the real planner hook and only
 * the network simulated (docs/LEDGER_*.md WEB-233). `StrictMode` mounts, unmounts and mounts again,
 * as `pnpm dev` does: the import must survive it, and still be sent once without it.
 */
import { StrictMode, useEffect, useRef, type ComponentProps, type ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { GpxImportResponse, TeamDetailDto } from '@/api/dto'
import { defaultMedia } from '@/lib/apiUtils'
import { encode1, encode2 } from '@/lib/polyline'

interface PendingImport {
  signal: AbortSignal
  succeed: (response?: GpxImportResponse) => Promise<void>
  fail: () => Promise<void>
}
/** The import calls sent, in order, each settled by hand; an abort rejects it, as axios does. */
const sent = vi.hoisted(() => [] as PendingImport[])
const importGpx = vi.hoisted(() => vi.fn())
/** True: a call ignores its abort, so its answer still arrives afterwards. */
const deaf = vi.hoisted(() => ({ on: false }))

vi.mock('@/api/endpoints/router/router', () => ({
  importGpx,
  route: vi.fn(),
  lineElevation: vi.fn(),
  routerMatch: vi.fn(),
  routerEngines: vi.fn(async () => ({ engines: [] })),
  getRouterEnginesQueryKey: () => ['engines'],
}))
vi.mock('react-i18next', () => {
  const t = (key: string) => key
  return { useTranslation: () => ({ t, i18n: { language: 'fr' } }) }
})
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn(), hide: vi.fn() } }))
// The map and the chart need a canvas: the view only gives the gestures that settle an import.
vi.mock('./RoutePlanner', () => ({
  RoutePlanner: ({
    planner,
  }: {
    planner: { undo: () => void; setRouterProfile: (profile: string) => void }
  }) => (
    <>
      <button type="button" onClick={planner.undo}>
        undo
      </button>
      <button type="button" onClick={() => planner.setRouterProfile('GRAVEL')}>
        gravel
      </button>
    </>
  ),
}))
vi.mock('./PlannerElevationStrip', () => ({ PlannerElevationStrip: () => null }))
vi.mock('../common/MediaEditor', () => ({ MediaEditor: () => null }))
vi.mock('../common/SlugEditor', () => ({ SlugEditor: () => null }))
vi.mock('@/components/tag', () => ({ TagPicker: () => null }))
vi.mock('../routeGenerator/RouteGeneratorModal', () => ({ RouteGeneratorModal: () => null }))

import { useRoutePlanner } from '@/hooks/useRoutePlanner'
import { RouteEditor } from '../route/RouteEditor'
import { RoutePlannerField } from './RoutePlannerField'

const LINE = [
  [5, 45],
  [5.01, 45.01],
  [5.02, 45],
]
const POLYLINE = encode2(LINE)
const RESPONSE: GpxImportResponse = {
  name: 'Parcours généré',
  tracks: [
    {
      line: POLYLINE,
      ele: encode1([100, 110, 120]),
      climb: encode1([0, 10, 20]),
      dist: 2700,
      ascend: 20,
    },
  ],
  waypointCount: 0,
  elevationFallback: false,
}
const SAVED_TRACK = [
  [6, 46, 100, 0],
  [6.01, 46, 110, 800],
]
const REQUEST = { seq: 1, polyline: POLYLINE, name: 'Parcours généré' }

const onPointsChange = vi.fn()
const onBusyChange = vi.fn()
const onImportHandled = vi.fn()

type FieldProps = ComponentProps<typeof RoutePlannerField>

function setup(strict: boolean) {
  const queryClient = new QueryClient()
  const Mode = strict ? StrictMode : ({ children }: { children: ReactNode }) => <>{children}</>
  return (children: ReactNode) => (
    <Mode>
      <QueryClientProvider client={queryClient}>
        <MantineProvider>{children}</MantineProvider>
      </QueryClientProvider>
    </Mode>
  )
}

function renderField(props: Partial<FieldProps> = {}, strict = false) {
  const wrap = setup(strict)
  const field = (over: Partial<FieldProps> = {}) =>
    wrap(
      <RoutePlannerField
        onPointsChange={onPointsChange}
        onBusyChange={onBusyChange}
        onImportHandled={onImportHandled}
        importRequest={REQUEST}
        {...props}
        {...over}
      />
    )
  const view = render(field())
  return { ...view, update: (over: Partial<FieldProps>) => view.rerender(field(over)) }
}

const TEAM = {
  slug: 'club',
  visibility: 'TEAM',
  geometry: null,
  allowedContentVisibilities: { route: ['TEAM'] },
  defaultContentVisibility: 'TEAM',
} as unknown as TeamDetailDto

function renderEditor(strict = false) {
  render(
    setup(strict)(
      <RouteEditor
        team={TEAM}
        teamSlug="club"
        isCreateMode
        initialValues={{
          name: 'Boucle du lac',
          media: defaultMedia(),
          surfaceType: 'ROAD',
          visibility: 'TEAM',
          tagIds: [],
        }}
        initialGenerated={{ polyline: POLYLINE, type: 'ROAD', distanceM: 2700 }}
        submitButtonText="save"
        onSubmit={vi.fn()}
        onCancel={() => {}}
        isPending={false}
      />
    )
  )
}
const saveButton = () => screen.getByRole<HTMLButtonElement>('button', { name: 'save' })
const showPlanner = () =>
  fireEvent.click(screen.getByRole('button', { name: 'routes.create.form.sourceModePlanner' }))
const leaveForGpx = () =>
  fireEvent.change(screen.getByTestId('gpx-file-input'), {
    target: { files: [new File(['<gpx/>'], 'autre.gpx')] },
  })

const lastPoints = () => onPointsChange.mock.lastCall?.[0]
const alive = () => sent.filter((call) => !call.signal.aborted)

beforeEach(() => {
  sent.length = 0
  onPointsChange.mockReset()
  onBusyChange.mockReset()
  onImportHandled.mockReset()
  importGpx.mockReset()
  deaf.on = false
  importGpx.mockImplementation(
    (_body: unknown, _options: unknown, signal: AbortSignal) =>
      new Promise<GpxImportResponse>((resolve, reject) => {
        if (!deaf.on) signal.addEventListener('abort', () => reject(new Error('canceled')))
        sent.push({
          signal,
          succeed: (response = RESPONSE) => act(async () => resolve(response)),
          fail: () => act(async () => reject(new Error('refused'))),
        })
      })
  )
})

describe('a proposal under StrictMode (WEB-233)', () => {
  it('the field loads it and stops calculating', async () => {
    renderField({}, true)
    await waitFor(() => expect(alive()).toHaveLength(1))
    expect(onImportHandled).not.toHaveBeenCalled()
    await alive()[0].succeed()
    expect(lastPoints()).toHaveLength(3)
    expect(onBusyChange).toHaveBeenLastCalledWith(false)
    expect(onImportHandled.mock.calls).toEqual([[1]])
  })

  it('the route editor loads it and can be saved', async () => {
    renderEditor(true)
    await waitFor(() => expect(alive()).toHaveLength(1))
    expect(saveButton().disabled).toBe(true)
    await alive()[0].succeed()
    await waitFor(() => expect(saveButton().disabled).toBe(false))
  })

  it('the hook alone stops loading when the simulated unmount cancels an operation', async () => {
    const Providers = ({ children }: { children: ReactNode }) => setup(false)(children)
    const { result } = renderHook(
      () => {
        const planner = useRoutePlanner()
        const started = useRef(false)
        useEffect(() => {
          if (started.current) return
          started.current = true
          void planner.importGpx(new File(['<gpx/>'], 'a.gpx'), 'replace')
        })
        return planner
      },
      // Not a wrapper: React only repeats the effects of a StrictMode at the root of what it mounts
      { wrapper: Providers, reactStrictMode: true }
    )
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0].signal.aborted).toBe(true)
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(result.current.error).toBeNull()
  })
})

describe('a proposal without StrictMode', () => {
  it('is sent once, whatever changes during and after the import', async () => {
    const { update } = renderField()
    expect(sent).toHaveLength(1)
    // A new object for the same request, and another team: `runImport` changes identity
    update({ importRequest: { ...REQUEST }, teamSlug: 'club' })
    expect(sent).toHaveLength(1)
    expect(sent[0].signal.aborted).toBe(false)
    await sent[0].succeed()
    expect(lastPoints()).toHaveLength(3)
    expect(onImportHandled.mock.calls).toEqual([[1]])
    update({ importRequest: { ...REQUEST }, teamSlug: 'autre' })
    expect(sent).toHaveLength(1)
    expect(onImportHandled).toHaveBeenCalledTimes(1)
  })

  it('refused by the server, the host is told once and nothing is sent again', async () => {
    const { update } = renderField()
    await sent[0].fail()
    expect(onImportHandled.mock.calls).toEqual([[1]])
    expect(onBusyChange).toHaveBeenLastCalledWith(false)
    update({ importRequest: { ...REQUEST }, teamSlug: 'club' })
    expect(sent).toHaveLength(1)
  })

  it.each(['undo', 'gravel'])(
    'abandoned by a gesture (%s), the host is told and nothing is sent again',
    async (gesture) => {
      renderField()
      const button = await screen.findByRole('button', { name: gesture })
      await act(async () => fireEvent.click(button))
      expect(sent[0].signal.aborted).toBe(true)
      expect(onImportHandled.mock.calls).toEqual([[1]])
      expect(sent).toHaveLength(1)
    }
  )

  it('unmounted during the import, the host is not told: the request survives', async () => {
    const { unmount } = renderField()
    await act(async () => unmount())
    expect(sent[0].signal.aborted).toBe(true)
    expect(onImportHandled).not.toHaveBeenCalled()
  })
})

describe('a proposal over a route that has points', () => {
  it('cancelling the question tells the host', async () => {
    renderField({ initialTrack: SAVED_TRACK })
    await screen.findByRole('dialog')
    expect(onImportHandled).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'actions.cancelAction' }))
    expect(onImportHandled.mock.calls).toEqual([[1]])
    expect(sent).toHaveLength(0)
  })

  it('confirming it tells the host once the import is over', async () => {
    renderField({ initialTrack: SAVED_TRACK })
    await screen.findByRole('dialog')
    fireEvent.click(screen.getByRole('button', { name: 'planner.import.replace' }))
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(onImportHandled).not.toHaveBeenCalled()
    await sent[0].succeed()
    expect(lastPoints()).toHaveLength(3)
    expect(onImportHandled.mock.calls).toEqual([[1]])
  })
})

describe('a second proposal before the first one is loaded (WEB-400)', () => {
  const OTHER_LINE = [...LINE, [5.03, 45.01]]
  const OTHER: GpxImportResponse = {
    ...RESPONSE,
    tracks: [
      {
        line: encode2(OTHER_LINE),
        ele: encode1([100, 110, 120, 130]),
        climb: encode1([0, 10, 20, 30]),
        dist: 3600,
        ascend: 30,
      },
    ],
  }
  const SECOND = { seq: 2, polyline: encode2(OTHER_LINE), name: 'Autre proposition' }

  async function chooseBoth() {
    const view = renderField()
    await waitFor(() => expect(sent).toHaveLength(1))
    view.update({ importRequest: SECOND })
    await waitFor(() => expect(sent).toHaveLength(2))
    return view
  }

  it('abandons the first and loads the second', async () => {
    await chooseBoth()
    expect(sent[0].signal.aborted).toBe(true)
    expect(onImportHandled).not.toHaveBeenCalled()
    expect(onBusyChange).toHaveBeenLastCalledWith(true)
    await sent[1].succeed(OTHER)
    expect(lastPoints()).toHaveLength(4)
    expect(onImportHandled.mock.calls).toEqual([[2]])
    expect(onBusyChange).toHaveBeenLastCalledWith(false)
  })

  it.each(['after', 'before'])(
    'ignores the answer of the first, arrived %s the second',
    async (order) => {
      deaf.on = true
      await chooseBoth()
      if (order === 'before') await sent[0].succeed()
      expect(onPointsChange.mock.calls.every(([points]) => points.length === 0)).toBe(true)
      await sent[1].succeed(OTHER)
      if (order === 'after') await sent[0].succeed()
      expect(lastPoints()).toHaveLength(4)
      expect(onImportHandled.mock.calls).toEqual([[2]])
    }
  )

  it('over a route that has points, confirming the second replaces the calculation in flight', async () => {
    const view = renderField({ initialTrack: SAVED_TRACK })
    const confirm = () =>
      fireEvent.click(screen.getByRole('button', { name: 'planner.import.replace' }))
    await screen.findByRole('dialog')
    confirm()
    await waitFor(() => expect(sent).toHaveLength(1))
    view.update({ importRequest: SECOND })
    await screen.findByRole('dialog')
    expect(sent[0].signal.aborted).toBe(false)
    confirm()
    await waitFor(() => expect(sent).toHaveLength(2))
    expect(sent[0].signal.aborted).toBe(true)
    await sent[1].succeed(OTHER)
    expect(lastPoints()).toHaveLength(4)
    expect(onImportHandled.mock.calls).toEqual([[2]])
  })
})

describe('the route editor, leaving the map and coming back', () => {
  it('during the import, the proposal is sent again', async () => {
    renderEditor()
    expect(sent).toHaveLength(1)
    leaveForGpx()
    expect(sent[0].signal.aborted).toBe(true)
    showPlanner()
    await waitFor(() => expect(sent).toHaveLength(2))
    await sent[1].succeed()
    await waitFor(() => expect(saveButton().disabled).toBe(false))
  })

  it('after the import, nothing is loaded again', async () => {
    renderEditor()
    await sent[0].succeed()
    leaveForGpx()
    showPlanner()
    await screen.findByRole('button', { name: 'undo' })
    expect(sent).toHaveLength(1)
  })
})
