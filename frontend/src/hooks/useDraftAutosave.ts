import { useCallback, useEffect, useRef, useState } from 'react'
import { ErrorCode } from '@/api/dto'
import type { IncompatibleRouteDto, Status } from '@/api/dto'
import { apiErrorCode, isNetworkError } from '@/lib/apiError'

/** What a sheet saved as it goes sends: a ride's request or a trip's. */
export interface DraftRequest {
  status: Status
  expectedVersion?: number
  alignVisibility?: boolean
  createdRouteSlugs?: string[]
}

/** What the server answers with: its address and the version the next save expects. */
export interface DraftEntity {
  id: string
  slug: string
  version: number
}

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
  /** Waiting for an answer to a question (the routes to open to its visibility). */
  | { kind: 'paused' }
  /** The server refused the save: stopped until the next change, no retry in a loop. */
  | { kind: 'error'; code?: ErrorCode; network?: boolean }
  /** Someone else saved it (or a scheduled publication ran): nothing more is sent. */
  | { kind: 'conflict' }

export interface SaveContext {
  /** The entity's address; absent until it is created. */
  slug?: string
  /** True for the saves nobody asked for: their failure is told by the footer, not a toast. */
  silent: boolean
}

export interface DraftAutosaveOptions<Req extends DraftRequest, Entity extends DraftEntity> {
  /** The form's values, as of this render. */
  values: Req
  /**
   * The form's values right now, read when a request goes out: a save that lands puts the
   * children's ids back in the form, and the render that shows them comes later than the next request.
   */
  getValues?: () => Req
  /** What decides whether the form changed since the last save: not the ids a save hands back. */
  signature: (values: Req) => string
  /** The request as it is sent, when it is not the form's values as they are. */
  prepare?: (values: Req) => Req
  /** The refusal of a save over someone else's. */
  conflictCode: ErrorCode
  /** The form accepts them. */
  valid: boolean
  /** Continuous saving: false for a published one, saved once when asked. */
  auto: boolean
  /** The entity as the page read it; absent on creation. Its version is read live to spot another save. */
  entity?: { slug: string; version: number }
  /** The pause after the last change, in milliseconds. */
  delayMs?: number
  /** One call: a POST without `ctx.slug`, a PUT with it. The request already carries `expectedVersion`. */
  save: (request: Req, ctx: SaveContext) => Promise<Entity>
  /** After each save, with what was sent: the ids of the children it created go back into the form. */
  onSaved?: (ride: Entity, sent: Req, aligned?: IncompatibleRouteDto[]) => void
  /** The entity was just created and nothing waits to be saved: the address may change. */
  onCreated?: (ride: Entity) => void
  /**
   * A refusal a dialog answers (`useVisibilityAlignment`): true when taken, the save then waits for
   * `replay` (the answer) or `dismiss` (the dialog closed with none). The replay is one request of
   * the save under way, the only one that raises the routes.
   */
  onRefused?: (
    error: unknown,
    replay: (routes: IncompatibleRouteDto[]) => void,
    dismiss: () => void
  ) => boolean
}

export interface DraftAutosave<Req, Entity> {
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
   * with the entity, or undefined when it failed (the state says why).
   */
  saveNow: (patch?: Partial<Req>) => Promise<Entity | undefined>
  /** Resolves once no request is in flight. */
  whenIdle: () => Promise<void>
  /** Something is not saved, read now rather than at the last render. */
  unsaved: () => boolean
  /** « Réessayer » after a refusal or a failed network: the last state is sent again. */
  retry: () => void
  /** The entity is gone (deleted): nothing more is sent, not even what waits. */
  halt: () => void
}

/** The beat after leaving a field before what it changed is saved. */
const LEAVE_FIELD_DELAY_MS = 400

/**
 * The saving of a sheet — a ride's (docs/LEDGER_*.md WEB-253), a trip's (WEB-363): in `auto` mode, it is saved a moment
 * after the last change, one request at a time and the last state wins; one that does not exist
 * yet is created by the first save, and only when the name field is left or « Publier » is pressed
 * (never by the pause: the address is drawn from the name, and a half-typed one would stay).
 * Nothing is sent that the form refuses, and a refusal of the server is not retried until something
 * changes (or « Réessayer »). Leaving the sheet with a valid change waiting sends it.
 */
export function useDraftAutosave<Req extends DraftRequest, Entity extends DraftEntity>(
  options: DraftAutosaveOptions<Req, Entity>
): DraftAutosave<Req, Entity> {
  const { delayMs = 2000 } = options
  const sig = options.signature(options.values)
  const latest = useRef(options)
  latest.current = options
  /** The form as it stands: the freshest values there are, and their signature. */
  const current = () => {
    const values = latest.current.getValues?.() ?? latest.current.values
    return { values, sig: latest.current.signature(values) }
  }

  const [state, setState] = useState<AutosaveState>({ kind: 'idle' })
  const lastSig = useRef(sig)
  const failedSig = useRef<string | null>(null)
  const slug = useRef(options.entity?.slug)
  const version = useRef(options.entity?.version)
  const busy = useRef<Promise<unknown> | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const created = useRef(false)
  const stopped = useRef(false)
  /** Another save won: what is typed here is still not saved, whatever `stopped` says. */
  const conflicted = useRef(false)
  const paused = useRef(false)
  /** The name field was left (or « Publier » pressed) before the ride existed: it is made as soon as the form accepts it. */
  const creationWanted = useRef(false)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      clearTimeout(timer.current)
      // Left by a link the person confirmed (or another form): a valid change of a draft that
      // exists still waits for its pause, and would be lost with the sheet
      const { auto, valid } = latest.current
      const now = current().sig
      if (
        auto &&
        valid &&
        slug.current &&
        !busy.current &&
        !stopped.current &&
        !paused.current &&
        now !== lastSig.current &&
        now !== failedSig.current
      ) {
        void settle(undefined, undefined, true)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `settle` and `current` only read refs
  }, [])
  const show = (next: AutosaveState) => {
    if (mounted.current) setState(next)
  }

  /** One request. Never throws: the state says how it went. */
  const send = async (
    patch: Partial<Req> | undefined,
    aligned: IncompatibleRouteDto[] | undefined,
    silent: boolean
  ): Promise<Entity | undefined> => {
    const { save, onSaved, onRefused } = latest.current
    const { values, sig: sentSig } = current()
    const request: Req = {
      ...(latest.current.prepare?.(values) ?? values),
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
      // Changed meanwhile into something the form refuses: « Enregistré à » would be a lie
      const refused = latest.current.auto && !latest.current.valid && current().sig !== sentSig
      show(refused ? { kind: 'invalid' } : { kind: 'saved', at: new Date() })
      return ride
    } catch (error) {
      if (apiErrorCode(error) === latest.current.conflictCode) {
        stopped.current = true
        conflicted.current = true
        show({ kind: 'conflict' })
      } else {
        failedSig.current = sentSig
        const code = apiErrorCode(error)
        const network = isNetworkError(error)
        // A question for the person (the routes to open): the request holds until it is answered,
        // and ends with the replay's result, or with nothing when the dialog is closed.
        return new Promise<Entity | undefined>((resolve) => {
          let dismissed = false
          paused.current = true
          const taken = onRefused?.(
            error,
            // The replay stays in the run under way, so `busy` names it until its last request:
            // a second `settle` set `busy` back to null too early and let two requests go out
            // with the same version (docs/LEDGER_*.md WEB-268). Only the replay raises the
            // routes; what changed meanwhile goes with the run's own `aligned`, and is asked about.
            (routes) => {
              paused.current = false
              void send(patch, routes, silent).then(resolve)
            },
            () => {
              dismissed = true
              paused.current = false
              show({ kind: 'error', code, network })
              resolve(undefined)
            }
          )
          if (!taken) {
            paused.current = false
            show({ kind: 'error', code, network })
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
    patch: Partial<Req> | undefined,
    aligned: IncompatibleRouteDto[] | undefined,
    silent: boolean
  ): Promise<Entity | undefined> => {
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
    if (!auto || now === lastSig.current) return
    if (!slug.current) creationWanted.current = true
    // A name left with something the form refuses: the foot says what, nothing is created
    if (!valid) {
      show({ kind: 'invalid' })
      return
    }
    if (now === failedSig.current) return
    void settle(undefined, undefined, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `settle` only reads refs
  }, [])

  const retry = useCallback(() => {
    failedSig.current = null
    flush()
  }, [flush])

  const halt = useCallback(() => {
    stopped.current = true
    clearTimeout(timer.current)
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
    // Not created yet: only leaving the name field or « Publier » creates it, the pause does not
    if (!slug.current) {
      // The name was left while another field was refused, and the form accepts it now
      if (creationWanted.current && options.valid && !busy.current && !paused.current) {
        flush()
        return
      }
      setState((previous) =>
        previous.kind === 'invalid' && options.valid ? { kind: 'idle' } : previous
      )
      return
    }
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

  // The address changed under the sheet (the ride was renamed): saves go to the new one, with the
  // version the rename answered
  const serverSlug = options.entity?.slug
  useEffect(() => {
    if (!serverSlug || serverSlug === slug.current) return
    slug.current = serverSlug
    if (latest.current.entity) version.current = latest.current.entity.version
  }, [serverSlug])

  // Another save, spotted by the version the page reads again (the SSE signal invalidates it)
  const serverVersion = options.entity?.version
  useEffect(() => {
    if (busy.current || version.current === undefined || serverVersion === undefined) return
    if (serverVersion > version.current) {
      stopped.current = true
      conflicted.current = true
      clearTimeout(timer.current)
      setState({ kind: 'conflict' })
    }
  }, [serverVersion])

  const saveNow = useCallback(async (patch?: Partial<Req>) => {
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
    () =>
      !!busy.current ||
      ((!stopped.current || conflicted.current) && current().sig !== lastSig.current),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `current` only reads refs
    []
  )

  const dirty =
    state.kind === 'saving' ||
    state.kind === 'pending' ||
    state.kind === 'invalid' ||
    state.kind === 'error' ||
    state.kind === 'paused' ||
    sig !== lastSig.current

  return { state, dirty, flush, flushSoon, saveNow, whenIdle, unsaved, retry, halt }
}
