import { useCallback, useEffect, useRef, useState } from 'react'
import { ErrorCode } from '@/api/dto'
import type { IncompatibleRouteDto, RideDto, RideRequest } from '@/api/dto'
import { apiErrorCode } from '@/lib/apiError'
import { autosaveSignature, namedGroups } from './rideAutosave'

/** Where the saving of the sheet stands: what the footer says. */
export type AutosaveState =
  /** Nothing changed since the sheet opened. */
  | { kind: 'idle' }
  /** A change waits for the pause that follows the last keystroke. */
  | { kind: 'pending' }
  /** A change the form refuses (a name too short, a date in the past): nothing is sent. */
  | { kind: 'invalid' }
  | { kind: 'saving' }
  | { kind: 'saved'; at: Date }
  /** Waiting for an answer to a question (the routes to open to the ride's visibility). */
  | { kind: 'paused' }
  /** The server refused the save: stopped until the next change, no retry in a loop. */
  | { kind: 'error'; code?: ErrorCode }
  /** Someone else saved the ride (or a scheduled publication ran): nothing more is sent. */
  | { kind: 'conflict' }

export interface SaveContext {
  /** The ride's address; absent until it is created. */
  slug?: string
  /** True for the saves nobody asked for: their failure is told by the footer, not a toast. */
  silent: boolean
}

export interface RideAutosaveOptions {
  /** The form's values, as of this render. */
  values: RideRequest
  /**
   * The form's values right now, read when a request goes out: a save that lands puts the groups'
   * ids back in the form, and the render that shows them comes later than the next request.
   */
  getValues?: () => RideRequest
  /** The form accepts them. */
  valid: boolean
  /** Continuous saving: false for a published ride, saved once when asked. */
  auto: boolean
  /** The ride as the page read it; absent on creation. Its version is read live to spot another save. */
  ride?: { slug: string; version: number }
  /** The pause after the last change, in milliseconds. */
  delayMs?: number
  /** One call: a POST without `ctx.slug`, a PUT with it. The request already carries `expectedVersion`. */
  save: (request: RideRequest, ctx: SaveContext) => Promise<RideDto>
  /** After each save, with what was sent: the ids of the groups it created go back into the form. */
  onSaved?: (ride: RideDto, sent: RideRequest, aligned?: IncompatibleRouteDto[]) => void
  /** The ride was just created and nothing waits to be saved: the address may change. */
  onCreated?: (ride: RideDto) => void
  /**
   * A refusal a dialog answers (`useVisibilityAlignment`): true when taken, the save then waits for
   * `replay` (the answer) or `dismiss` (the dialog closed with none).
   */
  onRefused?: (
    error: unknown,
    replay: (routes: IncompatibleRouteDto[]) => void,
    dismiss: () => void
  ) => boolean
}

export interface RideAutosave {
  state: AutosaveState
  /** The form differs from what the server holds, or a save is under way. */
  dirty: boolean
  /** Saves what waits, now (leaving the name field). */
  flush: () => void
  /**
   * `flush` after a beat (leaving a field): a click on « Publier » that caused the leaving takes
   * over by itself, and the page is not replaced between its press and its release.
   */
  flushSoon: () => void
  /**
   * One save, now, whatever the form says changed — « Publier » — after the one in flight. Resolves
   * with the ride, or undefined when it failed (the state says why).
   */
  saveNow: (patch?: Partial<RideRequest>) => Promise<RideDto | undefined>
  /** Resolves once no request is in flight. */
  whenIdle: () => Promise<void>
  /** Something is not saved, read now rather than at the last render. */
  unsaved: () => boolean
}

/** The beat after leaving a field before what it changed is saved. */
const LEAVE_FIELD_DELAY_MS = 400

/**
 * The ride sheet's saving (docs/LEDGER_*.md WEB-253): in `auto` mode, the ride is saved a moment
 * after the last change, one request at a time and the last state wins; a ride that does not exist
 * yet is created by the first save. Nothing is sent that the form refuses, and a refusal of the
 * server is not retried until something changes.
 */
export function useRideAutosave(options: RideAutosaveOptions): RideAutosave {
  const { delayMs = 2000 } = options
  const sig = autosaveSignature(options.values)
  const latest = useRef(options)
  latest.current = options
  /** The form as it stands: the freshest values there are, and their signature. */
  const current = () => {
    const values = latest.current.getValues?.() ?? latest.current.values
    return { values, sig: autosaveSignature(values) }
  }

  const [state, setState] = useState<AutosaveState>({ kind: 'idle' })
  const lastSig = useRef(sig)
  const failedSig = useRef<string | null>(null)
  const slug = useRef(options.ride?.slug)
  const version = useRef(options.ride?.version)
  const busy = useRef<Promise<unknown> | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const created = useRef(false)
  const stopped = useRef(false)
  const paused = useRef(false)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      clearTimeout(timer.current)
    }
  }, [])
  const show = (next: AutosaveState) => {
    if (mounted.current) setState(next)
  }

  /** One request. Never throws: the state says how it went. */
  const send = async (
    patch: Partial<RideRequest> | undefined,
    aligned: IncompatibleRouteDto[] | undefined,
    silent: boolean
  ): Promise<RideDto | undefined> => {
    const { save, onSaved, onRefused } = latest.current
    const { values, sig: sentSig } = current()
    const request: RideRequest = {
      ...values,
      groups: namedGroups(values.groups),
      ...patch,
      expectedVersion: slug.current ? version.current : undefined,
      alignVisibility: aligned ? true : undefined,
    }
    const wasCreation = !slug.current
    show({ kind: 'saving' })
    try {
      const ride = await save(request, { slug: slug.current, silent })
      slug.current = ride.slug
      version.current = ride.version
      lastSig.current = sentSig
      failedSig.current = null
      if (wasCreation) created.current = true
      onSaved?.(ride, request, aligned)
      show({ kind: 'saved', at: new Date() })
      return ride
    } catch (error) {
      if (apiErrorCode(error) === ErrorCode.RIDE_VERSION_CONFLICT) {
        stopped.current = true
        show({ kind: 'conflict' })
      } else {
        failedSig.current = sentSig
        const code = apiErrorCode(error)
        // A question for the person (the routes to open): the request holds until it is answered,
        // and ends with the replay's result, or with nothing when the dialog is closed.
        return new Promise<RideDto | undefined>((resolve) => {
          let dismissed = false
          paused.current = true
          const taken = onRefused?.(
            error,
            (routes) => void settle(patch, routes, silent).then(resolve),
            () => {
              dismissed = true
              paused.current = false
              show({ kind: 'error', code })
              resolve(undefined)
            }
          )
          if (!taken) {
            paused.current = false
            show({ kind: 'error', code })
            resolve(undefined)
          } else if (!dismissed) {
            show({ kind: 'paused' })
          }
        })
      }
      return undefined
    }
  }

  /**
   * `send`, then whatever changed meanwhile, until nothing is left: one request in flight. What
   * changed goes with the same patch (« Publier »): the ride is never put back to a draft by its
   * own publication.
   */
  const settle = (
    patch: Partial<RideRequest> | undefined,
    aligned: IncompatibleRouteDto[] | undefined,
    silent: boolean
  ): Promise<RideDto | undefined> => {
    paused.current = false
    // « Publier » leaves for the ride's page itself: the creation announces nothing then
    const announce = silent
    const run = (async () => {
      let ride = await send(patch, aligned, silent)
      let last = ride
      while (
        ride &&
        latest.current.auto &&
        latest.current.valid &&
        !stopped.current &&
        current().sig !== lastSig.current
      ) {
        ride = await send(patch, aligned, true)
        last = ride ?? last
      }
      // A publication stands even if what followed it failed; nothing is saved after it
      if (last && patch) stopped.current = true
      if (ride && created.current && current().sig === lastSig.current) {
        created.current = false
        // The last answer, not the creation's: its version is the one the next save expects
        if (announce) latest.current.onCreated?.(ride)
      }
      return patch ? last : ride
    })()
    busy.current = run
    void run.finally(() => {
      if (busy.current === run) busy.current = null
    })
    return run
  }

  const flush = useCallback(() => {
    clearTimeout(timer.current)
    if (busy.current || stopped.current || paused.current) return
    const { auto, valid } = latest.current
    const { sig: now } = current()
    if (!auto || !valid || now === lastSig.current) return
    if (now === failedSig.current) return
    void settle(undefined, undefined, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `settle` only reads refs
  }, [])

  const flushSoon = useCallback(() => {
    clearTimeout(timer.current)
    timer.current = setTimeout(flush, LEAVE_FIELD_DELAY_MS)
  }, [flush])

  // A change: wait for the pause, then save
  useEffect(() => {
    if (stopped.current) return
    if (sig === lastSig.current) {
      if (!busy.current && !paused.current) {
        setState((previous) =>
          previous.kind === 'pending' || previous.kind === 'invalid' || previous.kind === 'error'
            ? { kind: 'idle' }
            : previous
        )
      }
      return
    }
    if (!options.auto) return
    if (!options.valid) {
      if (!busy.current) setState({ kind: 'invalid' })
      return
    }
    if (sig === failedSig.current || paused.current) return
    if (!busy.current) setState({ kind: 'pending' })
    timer.current = setTimeout(flush, delayMs)
    return () => clearTimeout(timer.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the signature stands for the values
  }, [sig, options.valid, options.auto, delayMs])

  // Another save, spotted by the version the page reads again (the SSE signal invalidates it)
  const serverVersion = options.ride?.version
  useEffect(() => {
    if (busy.current || version.current === undefined || serverVersion === undefined) return
    if (serverVersion > version.current) {
      stopped.current = true
      clearTimeout(timer.current)
      setState({ kind: 'conflict' })
    }
  }, [serverVersion])

  const saveNow = useCallback(async (patch?: Partial<RideRequest>) => {
    clearTimeout(timer.current)
    if (busy.current) await busy.current.catch(() => undefined)
    if (stopped.current) return undefined
    return settle(patch, undefined, false)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `settle` only reads refs
  }, [])

  const whenIdle = useCallback(async () => {
    while (busy.current) await busy.current.catch(() => undefined)
  }, [])
  const unsaved = useCallback(
    () => !!busy.current || (!stopped.current && current().sig !== lastSig.current),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `current` only reads refs
    []
  )

  const dirty =
    state.kind === 'saving' ||
    state.kind === 'pending' ||
    state.kind === 'invalid' ||
    state.kind === 'error' ||
    state.kind === 'paused' ||
    (state.kind !== 'conflict' && sig !== lastSig.current)

  return { state, dirty, flush, flushSoon, saveNow, whenIdle, unsaved }
}
