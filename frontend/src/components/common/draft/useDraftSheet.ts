import { useEffect, useRef, useState } from 'react'
import { Status } from '@/api/dto'
import {
  useDraftAutosave,
  type DraftAutosave,
  type DraftAutosaveOptions,
  type DraftEntity,
  type DraftRequest,
} from '@/hooks/useDraftAutosave'
import type { SheetPersistence } from './sheetPersistence'

/** What the sheet knows of the routes made in it, and the questions it asks about them. */
export interface DraftSheetRoutes<Req, Entity> {
  /** The routes made here that `request` names and the server has not marked yet. */
  unsent: (request: Req) => string[]
  /** The save that carried them landed. */
  settle: (slugs: readonly string[]) => void
  /** The routes the saved entity names. */
  savedBy: (entity: Entity) => readonly (string | undefined)[]
  /** The removal of a route is saved: its question may be asked. */
  confirmSaved: (saved: readonly (string | undefined)[]) => Promise<void>
  whenAnswered: () => Promise<void>
  askAbout: (slugs: (string | undefined)[]) => Promise<void>
  /** The question asked when leaving, when it is not `askAbout`'s. */
  askLeft?: (slugs: (string | undefined)[]) => Promise<void>
  /** Every route the form names, read live: those a deleted draft lets go. */
  named: () => (string | undefined)[]
  /**
   * The routes to ask about when the page is left; `exists`: the draft is on the server, and the
   * routes it names are its own.
   */
  leftBehind: (exists: boolean) => (string | undefined)[]
  /** A removed route is being checked, or waits for its question. */
  waiting: (exists: boolean) => boolean
}

interface DraftSheetOptions<Req extends DraftRequest, Entity extends DraftEntity> extends Pick<
  DraftAutosaveOptions<Req, Entity>,
  'values' | 'getValues' | 'valid' | 'signature' | 'prepare' | 'conflictCode'
> {
  persistence: SheetPersistence<Req, Entity>
  routes: DraftSheetRoutes<Req, Entity>
  /** A save landed: the ids of the children it created go back in the form. */
  onStored: (entity: Entity, sent: Req) => void
  onClose: () => void
}

export interface DraftSheet<Req, Entity> {
  autosave: DraftAutosave<Req, Entity>
  publishing: boolean
  deleting: boolean
  confirmingDelete: boolean
  setConfirmingDelete: (open: boolean) => void
  /** « Publier » or « Publier les modifications ». */
  publish: () => Promise<void>
  deleteDraft: () => Promise<void>
  /** « Fermer »: a draft saves what waits first, and says what is still not saved to the page's guard. */
  close: () => Promise<void>
  /** Wraps the page's rename: what waits goes first, or its version would be stale. */
  renaming: (
    rename: ((slug: string) => Promise<void>) | undefined
  ) => ((slug: string) => Promise<void>) | undefined
}

/**
 * The life of a sheet saved as it goes, whatever it edits (docs/LEDGER_*.md WEB-253, WEB-363): the
 * saving and what follows each save, « Publier », « Supprimer le brouillon », closing, and the
 * questions about the routes made in it, asked once what they depend on is stored. The page gives
 * the requests (`SheetPersistence`), the sheet its fields and its routes.
 */
export function useDraftSheet<Req extends DraftRequest, Entity extends DraftEntity>({
  persistence: sheet,
  routes,
  onStored,
  onClose,
  ...saving
}: DraftSheetOptions<Req, Entity>): DraftSheet<Req, Entity> {
  /** The questions about the routes the last save released (« Garder ce parcours ? »). */
  const asking = useRef<Promise<void>>(Promise.resolve())
  const mounted = useRef(true)
  // The draft exists: its routes are its own, leaving asks nothing about them
  const created = useRef(!!sheet.entity)
  if (sheet.entity) created.current = true
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const autosave = useDraftAutosave<Req, Entity>({
    ...saving,
    auto: sheet.mode === 'draft',
    entity: sheet.entity,
    // The routes made here and named by what is sent go with the save: the server marks them as
    // made for it (`createdRouteSlugs`), and `settle` only once it answered
    save: async (request, ctx) => {
      const slugs = routes.unsent(request)
      const entity = await sheet.save(
        slugs.length > 0 ? { ...request, createdRouteSlugs: slugs } : request,
        ctx
      )
      routes.settle(slugs)
      return entity
    },
    onSaved: (entity, sent, aligned) => {
      onStored(entity, sent)
      // The removal of a route is saved: only now may « Le supprimer » delete it
      asking.current = routes.confirmSaved(routes.savedBy(entity))
      sheet.onSaved?.(entity, sent, aligned)
    },
    onCreated: (entity) => {
      created.current = true
      // Left meanwhile (another form, another page): the address is no longer this sheet's to change
      if (mounted.current) sheet.onCreated?.(entity)
    },
    onRefused: sheet.onRefused,
  })

  const onDirtyChange = sheet.onDirtyChange
  useEffect(() => {
    onDirtyChange?.(autosave.dirty)
  }, [autosave.dirty, onDirtyChange])
  // Gone (another page): nothing of this sheet is left to lose
  const dirtyListener = useRef(onDirtyChange)
  dirtyListener.current = onDirtyChange
  useEffect(() => () => dirtyListener.current?.(false), [])

  // Left before the draft exists (docs/LEDGER_*.md WEB-260): no draft deletion will ever ask about
  // the routes made here, so the page's guard asks « Garder ce parcours ? » once leaving is decided
  const leaving = useRef(routes)
  leaving.current = routes
  const onLeaveQuestions = sheet.onLeaveQuestions
  useEffect(() => {
    onLeaveQuestions?.({
      pending: () =>
        leaving.current.waiting(created.current) ||
        leaving.current.leftBehind(created.current).length > 0,
      run: async () => {
        // Leaving: no draft may be created under the questions (it would name the routes asked about)
        autosave.halt()
        await autosave.whenIdle()
        const here = leaving.current
        if (!here.waiting(created.current) && here.leftBehind(created.current).length === 0) return
        await (here.askLeft ?? here.askAbout)(here.leftBehind(created.current))
      },
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- told once; everything is read live
  }, [onLeaveQuestions])

  const close = async () => {
    if (sheet.mode === 'draft') {
      autosave.flush()
      await autosave.whenIdle()
      onDirtyChange?.(autosave.unsaved())
    }
    onClose()
  }

  const [publishing, setPublishing] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const publish = async () => {
    setPublishing(true)
    const entity = await autosave.saveNow(
      sheet.mode === 'draft' ? ({ status: Status.PUBLISHED } as Partial<Req>) : undefined
    )
    // The page leaves with the publication, and would take the questions with it
    if (entity) {
      await asking.current
      await routes.whenAnswered()
    }
    setPublishing(false)
    if (entity) sheet.onPublished(entity)
  }
  const deleteDraft = async () => {
    if (!sheet.entity) return
    // Out of the way of the questions about the routes
    setConfirmingDelete(false)
    setDeleting(true)
    try {
      // The draft first: a route deleted while it still names it would break the draft that stays
      // if the deletion fails (docs/LEDGER_*.md WEB-264)
      try {
        await sheet.onDeleteDraft()
      } catch {
        // Refused or failed (announced): the draft and its routes stay as they are
        return
      }
      autosave.halt()
      await routes.askAbout(routes.named())
      sheet.onDeleted?.()
    } finally {
      setDeleting(false)
    }
  }

  const renaming = (rename: ((slug: string) => Promise<void>) | undefined) =>
    rename
      ? async (slug: string) => {
          if (sheet.mode === 'draft') {
            autosave.flush()
            await autosave.whenIdle()
          }
          await rename(slug)
        }
      : undefined

  return {
    autosave,
    publishing,
    deleting,
    confirmingDelete,
    setConfirmingDelete,
    publish,
    deleteDraft,
    close,
    renaming,
  }
}
