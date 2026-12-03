import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { ErrorCode } from '@/api/dto'
import type { RideDto, RideRequest } from '@/api/dto'
import { ApiClientError } from '@/lib/apiError'
import { useRideAutosave, type RideAutosaveOptions } from './useRideAutosave'

const request = (name: string, extra: Partial<RideRequest> = {}) =>
  ({
    name,
    status: 'DRAFT',
    groups: [{ name: 'Groupe 1' }],
    ...extra,
  }) as unknown as RideRequest

const ride = (version: number, slug = 'sortie'): RideDto =>
  ({
    id: 'r1',
    slug,
    version,
    groups: [{ id: 'g1' }],
  }) as unknown as RideDto

const conflict = () => new ApiClientError(409, { code: ErrorCode.RIDE_VERSION_CONFLICT } as never)

/** A promise settled by hand, to hold a save in flight. */
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function setup(over: Partial<RideAutosaveOptions> = {}, initial: RideRequest = request('Sortie')) {
  const save = vi.fn(async (_r: RideRequest, _c: unknown) => ride(2))
  const hook = renderHook(
    (props: Partial<RideAutosaveOptions> & { values: RideRequest }) =>
      useRideAutosave({ valid: true, auto: true, save, ...over, ...props }),
    { initialProps: { values: initial } as Partial<RideAutosaveOptions> & { values: RideRequest } }
  )
  return { ...hook, save }
}

const tick = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('useRideAutosave', () => {
  it('sends nothing while the form is as it opened, and nothing before the pause', async () => {
    const { result, rerender, save } = setup()
    await tick(5000)
    expect(save).not.toHaveBeenCalled()
    expect(result.current.state.kind).toBe('idle')
    rerender({ values: request('Sortie 2') })
    await tick(1900)
    expect(save).not.toHaveBeenCalled()
    expect(result.current.state.kind).toBe('pending')
    await tick(200)
    expect(save).toHaveBeenCalledTimes(1)
    expect(result.current.state.kind).toBe('saved')
  })

  it('creates the ride at the first save, then updates it with the version it got', async () => {
    const { rerender, save } = setup()
    rerender({ values: request('Sortie 2') })
    await tick(2100)
    expect(save.mock.calls[0][1]).toMatchObject({ slug: undefined, silent: true })
    expect(save.mock.calls[0][0].expectedVersion).toBeUndefined()
    rerender({ values: request('Sortie 3') })
    await tick(2100)
    expect(save).toHaveBeenCalledTimes(2)
    expect(save.mock.calls[1][1]).toMatchObject({ slug: 'sortie' })
    expect(save.mock.calls[1][0].expectedVersion).toBe(2)
  })

  it('announces the creation once, when nothing else waits, and never twice', async () => {
    const onCreated = vi.fn()
    const { rerender } = setup({ onCreated })
    rerender({ values: request('Sortie 2') })
    await tick(2100)
    expect(onCreated).toHaveBeenCalledTimes(1)
    rerender({ values: request('Sortie 3') })
    await tick(2100)
    expect(onCreated).toHaveBeenCalledTimes(1)
  })

  it('keeps one request in flight and sends the last state once it lands', async () => {
    const first = deferred<RideDto>()
    const save = vi
      .fn<(r: RideRequest, c: unknown) => Promise<RideDto>>()
      .mockReturnValueOnce(first.promise)
      .mockResolvedValue(ride(3))
    const onCreated = vi.fn()
    const { rerender } = setup({ save, onCreated })
    rerender({ values: request('A1') })
    await tick(2100)
    expect(save).toHaveBeenCalledTimes(1)
    // Typing goes on while the first save is under way, past several pauses
    rerender({ values: request('A2') })
    await tick(2100)
    rerender({ values: request('A3') })
    await tick(2100)
    expect(save).toHaveBeenCalledTimes(1)
    await act(async () => first.resolve(ride(2)))
    await tick(0)
    expect(save).toHaveBeenCalledTimes(2)
    expect(save.mock.calls[1][0].name).toBe('A3')
    expect(save.mock.calls[1][0].expectedVersion).toBe(2)
    // The address changes only once the ride is up to date
    expect(onCreated).toHaveBeenCalledTimes(1)
    await tick(5000)
    expect(save).toHaveBeenCalledTimes(2)
  })

  it('hands every save to onSaved with what was sent, for the ids of the groups', async () => {
    const onSaved = vi.fn()
    const { rerender } = setup({ onSaved })
    rerender({ values: request('Sortie 2', { groups: [{ name: 'A' }, { name: ' ' }] }) })
    await tick(2100)
    const [saved, sent] = onSaved.mock.calls[0]
    expect(saved.version).toBe(2)
    // The empty name did not go
    expect(sent.groups).toEqual([{ name: 'A' }])
  })

  it('does not send what the form refuses, and sends it when it accepts', async () => {
    const { result, rerender, save } = setup({ valid: false })
    rerender({ values: request('S'), valid: false })
    await tick(5000)
    expect(save).not.toHaveBeenCalled()
    expect(result.current.state.kind).toBe('invalid')
    rerender({ values: request('Sortie 4'), valid: true })
    await tick(2100)
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('stops on a 409 and says so, without trying again', async () => {
    const save = vi.fn().mockRejectedValue(conflict())
    const { result, rerender } = setup({ save, ride: { slug: 'sortie', version: 2 } })
    rerender({ values: request('Sortie 2') })
    await tick(2100)
    expect(result.current.state.kind).toBe('conflict')
    rerender({ values: request('Sortie 3') })
    await tick(10_000)
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('stops on another refusal until the form changes, then tries again', async () => {
    const save = vi
      .fn<(r: RideRequest, c: unknown) => Promise<RideDto>>()
      .mockRejectedValueOnce(new ApiClientError(400, { code: ErrorCode.TAG_INVALID } as never))
      .mockResolvedValue(ride(3))
    const { result, rerender } = setup({ save, ride: { slug: 'sortie', version: 2 } })
    rerender({ values: request('Sortie 2') })
    await tick(2100)
    expect(result.current.state).toEqual({ kind: 'error', code: ErrorCode.TAG_INVALID })
    // No loop: nothing more goes while the form is as refused
    await tick(20_000)
    expect(save).toHaveBeenCalledTimes(1)
    rerender({ values: request('Sortie 3') })
    await tick(2100)
    expect(save).toHaveBeenCalledTimes(2)
    expect(result.current.state.kind).toBe('saved')
  })

  it('waits for the answer to the visibility question, then replays raising the routes', async () => {
    const refusal = new ApiClientError(409, { code: ErrorCode.INCOMPATIBLE_VISIBILITY } as never)
    const save = vi
      .fn<(r: RideRequest, c: unknown) => Promise<RideDto>>()
      .mockRejectedValueOnce(refusal)
      .mockResolvedValue(ride(3))
    let replay: (routes: never[]) => void = () => {}
    const onRefused = vi.fn((_error: unknown, r: (routes: never[]) => void) => {
      replay = r
      return true
    })
    const onSaved = vi.fn()
    const { result, rerender } = setup({
      save,
      onRefused: onRefused as never,
      onSaved,
      ride: { slug: 'sortie', version: 2 },
    })
    rerender({ values: request('Sortie 2') })
    await tick(2100)
    expect(result.current.state.kind).toBe('paused')
    // More typing while the question is open sends nothing
    rerender({ values: request('Sortie 3') })
    await tick(10_000)
    expect(save).toHaveBeenCalledTimes(1)
    await act(async () => replay([{ slug: 'r' }] as never))
    expect(save).toHaveBeenCalledTimes(2)
    expect(save.mock.calls[1][0].alignVisibility).toBe(true)
    expect(onSaved.mock.calls[0][2]).toEqual([{ slug: 'r' }])
  })

  it('spots another save by the version the page reads again', async () => {
    const { result, rerender } = setup({ ride: { slug: 'sortie', version: 2 } })
    rerender({ values: request('Sortie'), ride: { slug: 'sortie', version: 2 } })
    expect(result.current.state.kind).toBe('idle')
    rerender({ values: request('Sortie'), ride: { slug: 'sortie', version: 3 } })
    expect(result.current.state.kind).toBe('conflict')
  })

  it('flushes at once when the name field is left', async () => {
    const { result, rerender, save } = setup()
    rerender({ values: request('Sortie 2') })
    await tick(500)
    act(() => result.current.flush())
    await tick(0)
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('saves a beat after the name field is left, unless « Publier » takes over', async () => {
    const { result, rerender, save } = setup()
    rerender({ values: request('Sortie 2') })
    await tick(500)
    act(() => result.current.flushSoon())
    await tick(100)
    expect(save).toHaveBeenCalledTimes(0)
    await tick(500)
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('saves on demand whatever the form says, after the one in flight, with the patch', async () => {
    const { result, save } = setup({ auto: false, ride: { slug: 'sortie', version: 2 } })
    let published: RideDto | undefined
    await act(async () => {
      published = await result.current.saveNow({ status: 'PUBLISHED' as never })
    })
    expect(published?.version).toBe(2)
    expect(save.mock.calls[0][0]).toMatchObject({ status: 'PUBLISHED', expectedVersion: 2 })
    expect(save.mock.calls[0][1]).toMatchObject({ silent: false })
  })

  it('does not save by itself when the ride is saved on demand', async () => {
    const { result, rerender, save } = setup({ auto: false, ride: { slug: 'sortie', version: 2 } })
    rerender({ values: request('Sortie 2'), auto: false, ride: { slug: 'sortie', version: 2 } })
    await tick(10_000)
    expect(save).not.toHaveBeenCalled()
    expect(result.current.dirty).toBe(true)
  })
})

describe('useRideAutosave, requests that overlap a change', () => {
  it('reads the form when the request goes out, not at the last render', async () => {
    let live = request('A1')
    const { rerender, save } = setup({ getValues: () => live })
    live = request('A2')
    rerender({ values: request('A1b') })
    await tick(2100)
    expect(save.mock.calls[0][0].name).toBe('A2')
  })

  it('hands onCreated the answer of the last save, not the creation', async () => {
    const first = deferred<RideDto>()
    const save = vi
      .fn<(r: RideRequest, c: unknown) => Promise<RideDto>>()
      .mockReturnValueOnce(first.promise)
      .mockResolvedValue(ride(3))
    const onCreated = vi.fn()
    const { rerender } = setup({ save, onCreated })
    rerender({ values: request('A1') })
    await tick(2100)
    rerender({ values: request('A2') })
    await act(async () => first.resolve(ride(2)))
    await tick(0)
    expect(onCreated).toHaveBeenCalledTimes(1)
    expect(onCreated.mock.calls[0][0].version).toBe(3)
  })

  it('lifts the pause when the question is closed with no answer', async () => {
    const refusal = new ApiClientError(409, { code: ErrorCode.INCOMPATIBLE_VISIBILITY } as never)
    const save = vi
      .fn<(r: RideRequest, c: unknown) => Promise<RideDto>>()
      .mockRejectedValueOnce(refusal)
      .mockResolvedValue(ride(3))
    let dismiss: () => void = () => {}
    const onRefused = vi.fn((_e: unknown, _r: unknown, d: () => void) => {
      dismiss = d
      return true
    })
    const { result, rerender } = setup({
      save,
      onRefused: onRefused as never,
      ride: { slug: 'sortie', version: 2 },
    })
    rerender({ values: request('Sortie 2') })
    await tick(2100)
    expect(result.current.state.kind).toBe('paused')
    act(() => dismiss())
    await tick(0)
    expect(result.current.state.kind).toBe('error')
    rerender({ values: request('Sortie 3') })
    await tick(2100)
    expect(save).toHaveBeenCalledTimes(2)
  })

  it('ends a bare refusal (no list to ask about) in error, not in a pause', async () => {
    const refusal = new ApiClientError(409, { code: ErrorCode.INCOMPATIBLE_VISIBILITY } as never)
    const save = vi
      .fn<(r: RideRequest, c: unknown) => Promise<RideDto>>()
      .mockRejectedValueOnce(refusal)
      .mockResolvedValue(ride(3))
    const onRefused = vi.fn((_e: unknown, _r: unknown, d: () => void) => {
      d()
      return true
    })
    const { result, rerender } = setup({
      save,
      onRefused: onRefused as never,
      ride: { slug: 'sortie', version: 2 },
    })
    rerender({ values: request('Sortie 2') })
    await tick(2100)
    expect(result.current.state.kind).toBe('error')
    rerender({ values: request('Sortie 3') })
    await tick(2100)
    expect(save).toHaveBeenCalledTimes(2)
  })

  it('has saveNow wait for the answer to the question, and end with the replay', async () => {
    const refusal = new ApiClientError(409, { code: ErrorCode.INCOMPATIBLE_VISIBILITY } as never)
    const save = vi
      .fn<(r: RideRequest, c: unknown) => Promise<RideDto>>()
      .mockRejectedValueOnce(refusal)
      .mockResolvedValue(ride(3))
    let replay: (routes: never[]) => void = () => {}
    const onRefused = vi.fn((_e: unknown, r: (routes: never[]) => void) => {
      replay = r
      return true
    })
    const { result } = setup({
      save,
      onRefused: onRefused as never,
      ride: { slug: 'sortie', version: 2 },
    })
    let outcome: RideDto | undefined
    let done = false
    act(() => {
      void result.current.saveNow({ status: 'PUBLISHED' as never }).then((r) => {
        outcome = r
        done = true
      })
    })
    await tick(0)
    expect(done).toBe(false)
    await act(async () => replay([{ slug: 'r' }] as never))
    await tick(0)
    expect(done).toBe(true)
    expect(outcome?.version).toBe(3)
    expect(save.mock.calls[1][0]).toMatchObject({ status: 'PUBLISHED', alignVisibility: true })
  })

  it('ends saveNow with nothing when the question is closed', async () => {
    const refusal = new ApiClientError(409, { code: ErrorCode.INCOMPATIBLE_VISIBILITY } as never)
    const save = vi.fn().mockRejectedValue(refusal)
    let dismiss: () => void = () => {}
    const onRefused = vi.fn((_e: unknown, _r: unknown, d: () => void) => {
      dismiss = d
      return true
    })
    const { result } = setup({
      save,
      onRefused: onRefused as never,
      ride: { slug: 'sortie', version: 2 },
    })
    let outcome: RideDto | undefined | 'pending' = 'pending'
    act(() => {
      void result.current.saveNow({ status: 'PUBLISHED' as never }).then((r) => (outcome = r))
    })
    await tick(0)
    act(() => dismiss())
    await tick(0)
    expect(outcome).toBeUndefined()
  })

  it('keeps the publication when typing goes on during it, and saves nothing after', async () => {
    const first = deferred<RideDto>()
    const save = vi
      .fn<(r: RideRequest, c: unknown) => Promise<RideDto>>()
      .mockReturnValueOnce(first.promise)
      .mockResolvedValue(ride(4))
    const { result, rerender } = setup({ save, ride: { slug: 'sortie', version: 2 } })
    act(() => {
      void result.current.saveNow({ status: 'PUBLISHED' as never })
    })
    await tick(0)
    rerender({ values: request('Sortie 2') })
    await act(async () => first.resolve(ride(3)))
    await tick(0)
    expect(save).toHaveBeenCalledTimes(2)
    expect(save.mock.calls[1][0]).toMatchObject({ name: 'Sortie 2', status: 'PUBLISHED' })
    rerender({ values: request('Sortie 3') })
    await tick(10_000)
    expect(save).toHaveBeenCalledTimes(2)
  })
})
