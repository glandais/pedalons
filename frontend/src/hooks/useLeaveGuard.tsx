import { useCallback, useEffect, useRef, useState } from 'react'
import { useBlocker, useLocation, type BlockerFunction } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'

/**
 * Asks before leaving a form whose work would be lost (docs/LEDGER_*.md WEB-213): a navigation
 * inside the site (Annuler, a breadcrumb, a link, the browser's back button) opens a confirmation,
 * a reload or a closed tab the browser's own one.
 *
 * `isDirty` is read when the navigation happens, never while rendering: an editor answers it from
 * its form and its planner at that moment. A navigation to the same path and query is not leaving
 * — the planner's fullscreen editor pushes and pops such an entry (`useHistoryOverlay`).
 *
 * `release()` lets the next navigation through without asking: call it right before the
 * navigation that follows a save, or one that keeps the form (a slug change).
 *
 * `passes` names navigations that keep the form, whoever starts them (the ride page's replaced
 * address while « Après la sortie » is being written).
 *
 * `beforeLeave` holds questions the page asks once leaving is decided (docs/LEDGER_*.md WEB-260: the
 * ride sheet's « Garder ce parcours ? » before its draft exists): a navigation is held when the page
 * has unsaved work *or* questions are `pending()`; after « Quitter » — or at once when only the
 * questions held it — `run()` is awaited, then the navigation goes on. A reload or a closed tab
 * only gets the browser's own box: no page may show anything there.
 *
 * Needs a data router (`createBrowserRouter`): use it in a page, never in a component a test mounts
 * without one.
 */
export function useLeaveGuard(
  isDirty: () => boolean,
  options?: { beforeLeave?: LeaveQuestions; passes?: BlockerFunction }
) {
  const { t } = useTranslation()
  const dirtyProbe = useRef(isDirty)
  useEffect(() => {
    dirtyProbe.current = isDirty
  }, [isDirty])
  const beforeLeave = useRef(options?.beforeLeave)
  const passes = useRef(options?.passes)
  useEffect(() => {
    beforeLeave.current = options?.beforeLeave
    passes.current = options?.passes
  })
  // Why the last navigation was held: unsaved work asks « Quitter ? » first, questions alone do not
  const [heldByDirty, setHeldByDirty] = useState(false)
  const [running, setRunning] = useState(false)
  const runningRef = useRef(false)
  const released = useRef(false)
  // The page this guard stands on. Once left, its blocker lingers until the commit's passive
  // cleanups run — under load, long enough for a back press from the next page, which it blocked
  // and reverted with no dialog to show: the press was lost (e2e/route-generator.e2e.ts).
  const location = useLocation()
  const ownPage = useRef(location.pathname + location.search)
  useEffect(() => {
    ownPage.current = location.pathname + location.search
  }, [location.pathname, location.search])

  const shouldBlock = useCallback<BlockerFunction>((args) => {
    const { currentLocation, nextLocation } = args
    if (passes.current?.(args)) return false
    if (currentLocation.pathname + currentLocation.search !== ownPage.current) return false
    if (released.current) {
      released.current = false
      return false
    }
    const leaving =
      currentLocation.pathname !== nextLocation.pathname ||
      currentLocation.search !== nextLocation.search
    if (!leaving) return false
    const dirty = dirtyProbe.current()
    const pending = beforeLeave.current?.pending() ?? false
    setHeldByDirty(dirty)
    return dirty || pending
  }, [])
  const blocker = useBlocker(shouldBlock)
  const blockerRef = useRef(blocker)
  useEffect(() => {
    blockerRef.current = blocker
  })

  /** Leaving is decided: the page's questions, then the navigation, whatever they answered. */
  const leave = useCallback(async () => {
    if (runningRef.current) return
    const questions = beforeLeave.current
    if (!questions?.pending()) {
      blockerRef.current.proceed?.()
      return
    }
    runningRef.current = true
    setRunning(true)
    try {
      await questions.run()
    } catch {
      // A question that failed is not a reason to stay
    } finally {
      runningRef.current = false
      setRunning(false)
      blockerRef.current.proceed?.()
    }
  }, [])

  // Held by the questions alone: nothing to confirm, they are asked at once
  const blocked = blocker.state === 'blocked'
  useEffect(() => {
    if (blocked && !heldByDirty) void leave()
  }, [blocked, heldByDirty, leave])

  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (released.current || !dirtyProbe.current()) return
      event.preventDefault()
      // Older browsers read the return value; its text is never shown.
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [])

  const release = useCallback(() => {
    released.current = true
  }, [])

  const dialog = (
    <ConfirmDialog
      testId="leave-guard"
      isOpen={blocked && heldByDirty && !running}
      onClose={() => blocker.reset?.()}
      onConfirm={() => void leave()}
      title={t('leaveGuard.title')}
      message={t('leaveGuard.message')}
      confirmText={t('leaveGuard.leave')}
      cancelText={t('leaveGuard.stay')}
      variant="warning"
    />
  )

  return { dialog, release, blocked }
}

/** Questions a page asks once leaving is decided (`useLeaveGuard`'s `beforeLeave`). */
export interface LeaveQuestions {
  /** Read when a navigation happens: whether there is anything to ask. */
  pending: () => boolean
  /** Asks them; the navigation goes on once this settles. */
  run: () => Promise<void>
}
