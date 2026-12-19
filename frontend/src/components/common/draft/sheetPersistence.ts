import type { IncompatibleRouteDto, Status } from '@/api/dto'
import type { SaveContext } from '@/hooks/useDraftAutosave'
import type { LeaveQuestions } from '@/hooks/useLeaveGuard'

/** What the page tells a sheet about its saving: the sheet runs the timing, the page the requests. */
export interface SheetPersistence<Req, Entity> {
  /** `draft`: saved as it goes, published at « Publier ». `edit`: one already out, saved once. */
  mode: 'draft' | 'edit'
  /** The entity when it exists (its version is read live: another save shows up there). */
  entity?: { id: string; slug: string; version: number; status: Status }
  /** A POST without `ctx.slug`, a PUT with it, the page's mutation and its invalidations. */
  save: (request: Req, ctx: SaveContext) => Promise<Entity>
  /** After every save, with the routes a visibility replay raised. */
  onSaved?: (entity: Entity, sent: Req, aligned?: IncompatibleRouteDto[]) => void
  /** A draft was just created and is up to date: the address becomes its own. */
  onCreated?: (entity: Entity) => void
  /** « Publier » or « Publier les modifications » went through. */
  onPublished: (entity: Entity) => void
  /**
   * « Supprimer le brouillon »: deletes it, nothing else — rejects when it could not. The
   * routes made for it are asked about after (`onDeleted`), a route deleted before it would leave
   * it naming nothing if the deletion failed.
   */
  onDeleteDraft: () => void | Promise<void>
  /** The draft is deleted and the questions about its routes are answered: the page leaves. */
  onDeleted?: () => void
  /** « Recharger » after a save by someone else. */
  onReload: () => void
  /** Leaving would lose something: the page's guard reads it. */
  onDirtyChange?: (dirty: boolean) => void
  /**
   * The questions the sheet asks when the page is left before its draft exists — « Garder ce
   * parcours ? » for the routes made here (docs/LEDGER_*.md WEB-260): told once, for the page's
   * guard (`useLeaveGuard`'s `beforeLeave`).
   */
  onLeaveQuestions?: (questions: LeaveQuestions) => void
  /** The refusals a dialog answers (the routes to open to its visibility). */
  onRefused?: (
    error: unknown,
    replay: (routes: IncompatibleRouteDto[]) => void,
    dismiss: () => void
  ) => boolean
}
