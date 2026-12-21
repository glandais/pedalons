import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { RouteUsageDto } from '@/api/dto'

const getRouteUsages = vi.hoisted(() => vi.fn())
const deleteMutate = vi.hoisted(() => vi.fn())
vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
const notify = vi.hoisted(() => vi.fn())
vi.mock('@mantine/notifications', () => ({ notifications: { show: notify } }))
vi.mock('@/lib/routeCacheInvalidation', () => ({ invalidateRouteQueries: vi.fn() }))
vi.mock('@/api/endpoints/routes/routes', () => ({
  getGetRouteUsagesQueryOptions: (team: string, slug: string) => ({
    queryKey: ['usages', team, slug],
    queryFn: () => getRouteUsages(team, slug),
  }),
  useDeleteRoute: () => ({ mutateAsync: deleteMutate, isPending: false }),
}))

import { useSheetRouteRelease } from './useSheetRouteRelease'
import type { SheetRouteCreation } from './useSheetRouteCreation'

const usage = (type: 'RIDE' | 'TRIP', slug: string) => ({ type, slug }) as RouteUsageDto

function makeCreation(created: Record<string, boolean> = { mine: true }) {
  return {
    isCreatedHere: (slug: string) => slug in created,
    canDelete: (slug: string) => !!created[slug],
    nameOf: (slug: string) => `Parcours ${slug}`,
    answered: vi.fn(),
  } as unknown as SheetRouteCreation & { answered: ReturnType<typeof vi.fn> }
}

/** What the server holds when « saved » is pressed: the routes the saved ride still names. */
let savedSlugs: (string | undefined)[] = []

function Harness({
  slugs,
  creation,
}: {
  slugs: (string | undefined)[]
  creation: SheetRouteCreation
}) {
  const { dialog, confirmSaved } = useSheetRouteRelease({
    teamSlug: 'club',
    groupSlugs: slugs,
    currentRideSlug: 'cette-sortie',
    creation,
  })
  return (
    <>
      <button onClick={() => void confirmSaved(savedSlugs)}>saved</button>
      {dialog}
    </>
  )
}

/** The removal has been saved: the questions it waited for are asked. */
const saved = (...slugs: (string | undefined)[]) => {
  savedSlugs = slugs
  act(() => screen.getByText('saved').click())
}

function renderWith(initial: (string | undefined)[], creation: SheetRouteCreation) {
  const client = new QueryClient()
  const tree = (slugs: (string | undefined)[]) => (
    <MantineProvider>
      <QueryClientProvider client={client}>
        <Harness slugs={slugs} creation={creation} />
      </QueryClientProvider>
    </MantineProvider>
  )
  const view = render(tree(initial))
  return { change: (slugs: (string | undefined)[]) => view.rerender(tree(slugs)) }
}

beforeEach(() => {
  getRouteUsages.mockReset()
  deleteMutate.mockReset()
  notify.mockReset()
  savedSlugs = []
  deleteMutate.mockResolvedValue(undefined)
})
afterEach(cleanup)

describe('useSheetRouteRelease (WEB-250)', () => {
  it('asks when a route made here and used nowhere else leaves, and deletes on request', async () => {
    getRouteUsages.mockResolvedValue({ usages: [usage('RIDE', 'cette-sortie')] })
    const creation = makeCreation()
    const { change } = renderWith(['mine', 'mine'], creation)
    act(() => change([undefined, undefined]))
    await waitFor(() => expect(getRouteUsages).toHaveBeenCalledTimes(1))
    // The removal is not saved yet: the route is still the ride's, nothing is asked
    await new Promise((r) => setTimeout(r, 20))
    expect(screen.queryByText('Garder ce parcours ?')).toBeNull()
    saved(undefined)
    expect(await screen.findByText('Garder ce parcours ?')).toBeTruthy()
    expect(getRouteUsages).toHaveBeenCalledTimes(1)
    expect(getRouteUsages).toHaveBeenCalledWith('club', 'mine')
    act(() => screen.getByRole('button', { name: 'Le supprimer' }).click())
    await waitFor(() =>
      expect(deleteMutate).toHaveBeenCalledWith({ teamSlug: 'club', routeSlug: 'mine' })
    )
    await waitFor(() => expect(creation.answered).toHaveBeenCalledWith('mine'))
  })

  it('says how many rides or trips the reader cannot see also use the route, and still deletes (API-250)', async () => {
    getRouteUsages.mockResolvedValue({ usages: [], hiddenCount: 2 })
    const creation = makeCreation()
    const { change } = renderWith(['mine'], creation)
    act(() => change([undefined]))
    await waitFor(() => expect(getRouteUsages).toHaveBeenCalled())
    saved(undefined)
    await screen.findByText('Garder ce parcours ?')
    expect(screen.getByTestId('route-hidden-usages').textContent).toContain(
      '2 sorties ou voyages que vous ne voyez pas utilisent aussi ce parcours'
    )
    act(() => screen.getByRole('button', { name: 'Le supprimer' }).click())
    await waitFor(() => expect(deleteMutate).toHaveBeenCalled())
  })

  it('says nothing when no hidden usage is counted', async () => {
    getRouteUsages.mockResolvedValue({ usages: [], hiddenCount: 0 })
    const { change } = renderWith(['mine'], makeCreation())
    act(() => change([undefined]))
    await waitFor(() => expect(getRouteUsages).toHaveBeenCalled())
    saved(undefined)
    await screen.findByText('Garder ce parcours ?')
    expect(screen.queryByTestId('route-hidden-usages')).toBeNull()
  })

  it('keeps the route in the library without deleting or asking again', async () => {
    getRouteUsages.mockResolvedValue({ usages: [] })
    const creation = makeCreation()
    const { change } = renderWith(['mine'], creation)
    act(() => change(['other']))
    await waitFor(() => expect(getRouteUsages).toHaveBeenCalled())
    saved('other')
    await screen.findByText('Garder ce parcours ?')
    act(() => screen.getByRole('button', { name: 'Garder ce parcours dans la banque' }).click())
    await waitFor(() => expect(creation.answered).toHaveBeenCalledWith('mine'))
    expect(deleteMutate).not.toHaveBeenCalled()
    await waitFor(() => expect(screen.queryByText('Garder ce parcours ?')).toBeNull())
  })

  it('ignores Escape and the backdrop while the deletion runs, and keeps the next question', async () => {
    getRouteUsages.mockResolvedValue({ usages: [] })
    const creation = makeCreation({ a: true, b: true })
    const { change } = renderWith(['a', 'b'], creation)
    act(() => change([undefined, undefined]))
    await waitFor(() => expect(getRouteUsages).toHaveBeenCalledTimes(2))
    saved(undefined)
    await screen.findByText('Garder ce parcours ?')
    let finish: () => void = () => {}
    deleteMutate.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)))
    act(() => screen.getByRole('button', { name: 'Le supprimer' }).click())
    await waitFor(() => expect(deleteMutate).toHaveBeenCalledTimes(1))
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(screen.getByText('Garder ce parcours ?')).toBeTruthy()
    expect(creation.answered).not.toHaveBeenCalled()
    await act(async () => finish())
    expect(creation.answered).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Garder ce parcours ?')).toBeTruthy()
  })

  it.each([
    ['another ride took it since', 'used', "une autre sortie ou un voyage s'en sert"],
    ['its usages cannot be read', 'unreadable', 'impossible de vérifier'],
  ])('keeps the route when, before deleting, %s (API-246)', async (_case, now, words) => {
    getRouteUsages.mockResolvedValueOnce({ usages: [usage('RIDE', 'cette-sortie')] })
    const creation = makeCreation()
    const { change } = renderWith(['mine'], creation)
    act(() => change([undefined]))
    await waitFor(() => expect(getRouteUsages).toHaveBeenCalledTimes(1))
    saved(undefined)
    await screen.findByText('Garder ce parcours ?')
    if (now === 'used') getRouteUsages.mockResolvedValue({ usages: [usage('RIDE', 'autre')] })
    else getRouteUsages.mockRejectedValue(new Error('network'))
    act(() => screen.getByRole('button', { name: 'Le supprimer' }).click())
    await waitFor(() => expect(creation.answered).toHaveBeenCalledWith('mine'))
    expect(getRouteUsages).toHaveBeenCalledTimes(2)
    expect(deleteMutate).not.toHaveBeenCalled()
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining(words) })
    )
    await waitFor(() => expect(screen.queryByText('Garder ce parcours ?')).toBeNull())
  })

  it('asks nothing when another ride or a stage uses the route', async () => {
    getRouteUsages.mockResolvedValue({ usages: [usage('RIDE', 'autre-sortie')] })
    const { change } = renderWith(['mine'], makeCreation())
    act(() => change([undefined]))
    await waitFor(() => expect(getRouteUsages).toHaveBeenCalled())
    await new Promise((r) => setTimeout(r, 20))
    expect(screen.queryByText('Garder ce parcours ?')).toBeNull()
  })

  it('does not even look at a route of the library', async () => {
    const { change } = renderWith(['bank'], makeCreation())
    act(() => change([undefined]))
    await new Promise((r) => setTimeout(r, 20))
    expect(getRouteUsages).not.toHaveBeenCalled()
    expect(screen.queryByText('Garder ce parcours ?')).toBeNull()
  })

  it('asks nothing when the saved ride still names the route (a save from before the removal)', async () => {
    getRouteUsages.mockResolvedValue({ usages: [] })
    const { change } = renderWith(['mine'], makeCreation())
    act(() => change([undefined]))
    await waitFor(() => expect(getRouteUsages).toHaveBeenCalled())
    saved('mine')
    await new Promise((r) => setTimeout(r, 20))
    expect(screen.queryByText('Garder ce parcours ?')).toBeNull()
    // Saved without it afterwards: now it is asked
    saved(undefined)
    expect(await screen.findByText('Garder ce parcours ?')).toBeTruthy()
  })

  it('asks nothing when the removal is undone (« Annuler les modifications ») before it is saved', async () => {
    getRouteUsages.mockResolvedValue({ usages: [] })
    const { change } = renderWith(['mine'], makeCreation())
    act(() => change([undefined]))
    await waitFor(() => expect(getRouteUsages).toHaveBeenCalled())
    await new Promise((r) => setTimeout(r, 20))
    act(() => change(['mine']))
    saved('mine')
    await new Promise((r) => setTimeout(r, 20))
    expect(screen.queryByText('Garder ce parcours ?')).toBeNull()
  })

  it('asks nothing when the route came back into the form meanwhile', async () => {
    let answer: (v: unknown) => void = () => {}
    getRouteUsages.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const { change } = renderWith(['mine'], makeCreation())
    act(() => change([undefined]))
    await waitFor(() => expect(getRouteUsages).toHaveBeenCalled())
    act(() => change(['mine']))
    await act(async () => answer({ usages: [] }))
    expect(screen.queryByText('Garder ce parcours ?')).toBeNull()
  })

  it('asks nothing for a route its creator could not delete', async () => {
    const { change } = renderWith(['mine'], makeCreation({ mine: false }))
    act(() => change([undefined]))
    await new Promise((r) => setTimeout(r, 20))
    expect(getRouteUsages).not.toHaveBeenCalled()
  })
})

describe('useSheetRouteRelease.askAbout (WEB-253)', () => {
  function AskHarness({
    creation,
    onAnswered,
  }: {
    creation: SheetRouteCreation
    onAnswered: () => void
  }) {
    const { dialog, askAbout } = useSheetRouteRelease({
      teamSlug: 'club',
      groupSlugs: ['mine', 'shared'],
      currentRideSlug: 'cette-sortie',
      creation,
    })
    return (
      <>
        <button onClick={() => void askAbout(['mine', 'shared', undefined]).then(onAnswered)}>
          ask
        </button>
        {dialog}
      </>
    )
  }

  beforeEach(() => {
    getRouteUsages.mockReset()
    deleteMutate.mockReset()
  })
  afterEach(cleanup)

  function renderAsk(creation: SheetRouteCreation, onAnswered = vi.fn()) {
    render(
      <MantineProvider>
        <QueryClientProvider client={new QueryClient()}>
          <AskHarness creation={creation} onAnswered={onAnswered} />
        </QueryClientProvider>
      </MantineProvider>
    )
    return onAnswered
  }

  it('asks nothing, and answers at once, when no route was made for the ride', async () => {
    const onAnswered = renderAsk(makeCreation({}))
    fireEvent.click(screen.getByText('ask'))
    await waitFor(() => expect(onAnswered).toHaveBeenCalled())
    expect(getRouteUsages).not.toHaveBeenCalled()
  })

  it('asks for a route made for the ride that serves nowhere else, and waits for the answer', async () => {
    getRouteUsages.mockResolvedValue({ usages: [usage('RIDE', 'cette-sortie')] })
    const creation = makeCreation({ mine: true, shared: false })
    const onAnswered = renderAsk(creation)
    fireEvent.click(screen.getByText('ask'))
    expect(await screen.findByText('Garder ce parcours ?')).toBeTruthy()
    expect(onAnswered).not.toHaveBeenCalled()
    // Only the route the reader could delete was looked up
    expect(getRouteUsages).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByText('Garder ce parcours dans la banque'))
    await waitFor(() => expect(onAnswered).toHaveBeenCalled())
    expect(creation.answered).toHaveBeenCalledWith('mine')
  })

  it('asks nothing for a route another ride or trip uses', async () => {
    getRouteUsages.mockResolvedValue({ usages: [usage('TRIP', 'un-voyage')] })
    const onAnswered = renderAsk(makeCreation({ mine: true }))
    fireEvent.click(screen.getByText('ask'))
    await waitFor(() => expect(onAnswered).toHaveBeenCalled())
    expect(screen.queryByText('Garder ce parcours ?')).toBeNull()
  })
})

describe('useSheetRouteRelease, a draft deleted with a route already removed (WEB-264)', () => {
  it('asks about the routes removed and never saved too', async () => {
    getRouteUsages.mockResolvedValue({ usages: [] })
    let ask: (slugs: (string | undefined)[]) => Promise<void> = async () => {}
    const onAnswered = vi.fn()
    function Probe({ slugs }: { slugs: (string | undefined)[] }) {
      const { dialog, askAbout } = useSheetRouteRelease({
        teamSlug: 'club',
        groupSlugs: slugs,
        currentRideSlug: 'cette-sortie',
        creation: makeCreation({ gone: true, kept: true }),
      })
      ask = askAbout
      return <>{dialog}</>
    }
    const client = new QueryClient()
    const tree = (slugs: (string | undefined)[]) => (
      <MantineProvider>
        <QueryClientProvider client={client}>
          <Probe slugs={slugs} />
        </QueryClientProvider>
      </MantineProvider>
    )
    const view = render(tree(['gone', 'kept']))
    act(() => view.rerender(tree(['kept'])))
    await waitFor(() => expect(getRouteUsages).toHaveBeenCalledWith('club', 'gone'))
    await act(async () => {
      void ask(['kept']).then(onAnswered)
    })
    expect(await screen.findByText('Garder ce parcours ?')).toBeTruthy()
    fireEvent.click(screen.getByText('Garder ce parcours dans la banque'))
    expect(await screen.findByText('Garder ce parcours ?')).toBeTruthy()
    fireEvent.click(screen.getByText('Garder ce parcours dans la banque'))
    await waitFor(() => expect(onAnswered).toHaveBeenCalled())
  })
})
