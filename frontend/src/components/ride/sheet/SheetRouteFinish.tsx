import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, Button, Group, Skeleton, Stack, Text } from '@mantine/core'
import { IconFlag, IconInfoCircle } from '@tabler/icons-react'
import { ErrorCode } from '@/api/dto'
import { useUnits } from '@/hooks/useUnits'
import { apiErrorCode } from '@/lib/apiError'
import { captureAnchor, focusAndReveal } from '@/lib/reveal'
import {
  isOtherSeedUseful,
  isRetryableRetouchError,
  retouchErrorTone,
  routeRetouchErrorMessage,
} from '@/lib/routeRetouch'
import { ROUTE_GAP_THRESHOLD_M, type RouteGap } from '@/lib/rideRouteGap'
import type { RouteTarget } from '../form/rideFormTypes'
import type { RouteGestures } from '../../route/choice/useRouteGestures'

/** The refusals of a realignment name no distance asked or bound: the texts' figures stay empty. */
const noFigures = { distance: '', current: '', min: '', percent: '' }

interface SheetRouteFinishProps {
  slug: string
  target: RouteTarget
  /** The block's first group: the test ids' index. */
  first: number
  routes: RouteGestures
  /** The route's gap from the ride's start (the finish is told by its own line). */
  gap: RouteGap | undefined
}

/**
 * Where a route ends against the ride's finish, and what can be done when it ends elsewhere
 * (docs/LEDGER_*.md WEB-251). The verdict is read off the route's own end and blocks nothing; the
 * realignment is a proposal per route, asked on a click, shown before → after, accepted as a new
 * route or kept as it is. A realignment that is not offered shows nothing.
 */
export function SheetRouteFinish({ slug, target, first, routes, gap }: SheetRouteFinishProps) {
  const { t } = useTranslation()
  const { distance, elevation } = useUnits()
  const { context, creation, realign } = routes
  const verdict = routes.finishVerdictOf(slug)
  const state = realign.stateOf(slug)
  const id = `sheet-route-${first}`
  const place = verdict?.loop ? context.startName : context.endName
  const byTestId = (suffix: string) => document.querySelector(`[data-testid="${id}-${suffix}"]`)
  /** What the buttons asked for unmounts them: the finish line stays where it is on the screen. */
  const holdFinishLine = (then: () => void) => {
    const anchor = captureAnchor(byTestId('finish'))
    return () => {
      anchor.restore(byTestId('finish'))
      then()
    }
  }
  const askingRef = useRef<HTMLDivElement>(null)
  // The proposal arrived while the focus was on the status (or lost with the button): on its button
  const wasAsking = useRef(false)
  useEffect(() => {
    const asking = state.kind === 'queued' || state.kind === 'asking'
    if (state.kind === 'proposal' && wasAsking.current) {
      const active = document.activeElement
      if (!active || active === document.body) {
        focusAndReveal(byTestId('finish-accept') as HTMLElement | null, byTestId('finish-proposal'))
      }
    }
    wasAsking.current = asking
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the kind of state matters
  }, [state.kind])

  let line: string | undefined
  if (verdict && place) {
    const d = distance(verdict.distanceM)
    if (verdict.kind === 'arrives') {
      line = t(verdict.loop ? 'rides.sheet.finish.arrivesLoop' : 'rides.sheet.finish.arrives', {
        place,
      })
    } else if (verdict.near) {
      line = t(verdict.loop ? 'rides.sheet.finish.awayLoopNear' : 'rides.sheet.finish.awayNear', {
        near: verdict.near.name,
        distance: d,
      })
    } else {
      line = t(verdict.loop ? 'rides.sheet.finish.awayLoop' : 'rides.sheet.finish.away', {
        distance: d,
        place,
      })
    }
  }

  const spent = creation.cost.kind === 'spent'
  const busy = routes.busy
  const keep = (
    <Button
      size="compact-sm"
      variant="default"
      data-testid={`${id}-finish-keep`}
      onClick={() => {
        const after = holdFinishLine(() =>
          focusAndReveal((byTestId('realign') ?? byTestId('change')) as HTMLElement | null)
        )
        realign.keep(slug)
        setTimeout(after, 0)
      }}
    >
      {t('rides.sheet.finish.keep')}
    </Button>
  )

  return (
    <Stack gap={4}>
      {gap?.start !== undefined && (
        <Text size="xs" c="orange" data-testid={`${id}-gap`}>
          {t(
            context.host === 'stage'
              ? 'trips.sheet.stage.routeStartsAway'
              : 'rides.routeGap.short.start',
            { distance: distance(gap.start) }
          )}
        </Text>
      )}
      {line && (
        <Group gap={4} wrap="nowrap" align="flex-start" c="dimmed" data-testid={`${id}-finish`}>
          <IconFlag size={14} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden />
          <Text size="xs" c="dimmed">
            {line}
          </Text>
        </Group>
      )}
      {!verdict && context.unplaced.start && (
        <Text size="xs" c="dimmed" data-testid={`${id}-finish-unplaced`}>
          {t('rides.sheet.finish.unplacedStart', { place: context.unplaced.start })}
        </Text>
      )}
      {verdict?.kind === 'away' && spent && (
        <Text size="xs" c="dimmed" data-testid={`${id}-finish-spent`}>
          {t('rides.sheet.finish.spent')}
        </Text>
      )}
      {verdict?.kind === 'away' && (state.kind === 'unoffered' || state.kind === 'kept') && (
        <Text size="xs" c="dimmed">
          {t(
            context.host === 'stage' ? 'trips.sheet.route.awayHint' : 'rides.sheet.finish.awayHint'
          )}
        </Text>
      )}

      {state.kind === 'notReady' && (
        <Text size="xs" c="dimmed" data-testid={`${id}-finish-not-ready`}>
          {t('rides.sheet.finish.notReady')}
        </Text>
      )}

      {state.kind === 'offered' && (
        <Stack gap={4} align="flex-start">
          <Button
            size="compact-sm"
            variant="default"
            leftSection={<IconFlag size={14} />}
            data-testid={`${id}-realign`}
            onClick={() => {
              const after = holdFinishLine(() =>
                focusAndReveal(askingRef.current, byTestId('finish'))
              )
              realign.ask([slug])
              setTimeout(after, 0)
            }}
          >
            {t('rides.sheet.finish.realign')}
          </Button>
          <Text size="xs" c="dimmed" data-testid={`${id}-realign-cost`}>
            {creation.cost.kind === 'counted'
              ? t('rides.sheet.finish.realignCost', {
                  limit: creation.cost.limit,
                  remaining: creation.cost.remaining,
                })
              : t('rides.sheet.finish.realignCostFree')}
          </Text>
        </Stack>
      )}

      {(state.kind === 'queued' || state.kind === 'asking') && (
        <Stack
          gap="xs"
          role="status"
          aria-live="polite"
          tabIndex={-1}
          ref={askingRef}
          style={{ outline: 'none' }}
          data-testid={`${id}-finish-asking`}
        >
          <Text size="xs" c="dimmed">
            {state.kind === 'queued'
              ? t('rides.sheet.finish.queued')
              : t('rides.sheet.finish.asking', { place: context.endName ?? context.startName })}
          </Text>
          <Skeleton h={40} />
        </Stack>
      )}

      {state.kind === 'proposal' && (
        <Stack gap={4} data-testid={`${id}-finish-proposal`}>
          <Text size="sm" fw={500}>
            {t('rides.sheet.finish.proposal', {
              from: distance(state.answer.originalDistanceM),
              to: distance(state.candidate.distanceM),
            })}
          </Text>
          {state.answer.originalAscentM !== undefined && state.candidate.ascentM !== undefined && (
            <Text size="xs" c="dimmed">
              {t('rides.sheet.answer.proposalClimb', {
                from: elevation(state.answer.originalAscentM),
                to: elevation(state.candidate.ascentM),
              })}
            </Text>
          )}
          {state.candidate.endSnapM !== undefined &&
            state.candidate.endSnapM > ROUTE_GAP_THRESHOLD_M && (
              <Text size="xs" c="dimmed">
                {t('rides.sheet.finish.proposalSnap', {
                  distance: distance(state.candidate.endSnapM),
                })}
              </Text>
            )}
          {state.answer.candidates.length > 1 && (
            <Text size="xs" c="dimmed">
              {t('rides.sheet.finish.proposalCount', { count: state.answer.candidates.length })}
            </Text>
          )}
          <Group gap="xs">
            <Button
              size="compact-sm"
              disabled={busy}
              id={`${id}-finish-accept`}
              data-testid={`${id}-finish-accept`}
              onClick={() => routes.openRealign(target, slug, state.offer)}
            >
              {t('rides.sheet.finish.seeAndAccept')}
            </Button>
            {keep}
          </Group>
        </Stack>
      )}

      {state.kind === 'refused' && (
        <Alert
          // A limit is information, not a fault of the route that received it
          color={
            state.notAsked ||
            retouchErrorTone(state.error) === 'info' ||
            apiErrorCode(state.error) === ErrorCode.ROUTE_GENERATOR_RATE_LIMITED
              ? 'blue'
              : 'red'
          }
          variant="light"
          icon={<IconInfoCircle />}
          data-testid={`${id}-finish-refusal`}
        >
          <Stack gap="xs" align="flex-start">
            <Text size="sm">
              {state.notAsked
                ? state.retryAfterSeconds !== undefined
                  ? t('rides.sheet.finish.notAskedWait', {
                      count: Math.max(1, Math.ceil(state.retryAfterSeconds / 60)),
                    })
                  : t('rides.sheet.finish.notAsked')
                : routeRetouchErrorMessage(state.error, t, noFigures)}
            </Text>
            <Group gap="xs">
              {keep}
              {!spent && (
                <Button
                  size="compact-sm"
                  variant="default"
                  disabled={busy}
                  data-testid={`${id}-finish-byhand`}
                  onClick={() => routes.openFinishByHand(target, slug)}
                >
                  {t('rides.sheet.finish.byHand')}
                </Button>
              )}
              {!spent && creation.cost.kind === 'counted' && (
                <Text size="xs" c="dimmed" data-testid={`${id}-finish-byhand-cost`}>
                  {t('rides.sheet.answer.cost', {
                    limit: creation.cost.limit,
                    remaining: creation.cost.remaining,
                  })}
                </Text>
              )}
              <Button
                size="compact-sm"
                variant="default"
                disabled={busy}
                data-testid={`${id}-finish-change`}
                onClick={() => routes.openPanel(target, 'changeBlock')}
              >
                {t('rides.sheet.block.change')}
              </Button>
              {!state.notAsked && isOtherSeedUseful(state.error) && (
                <Button
                  size="compact-sm"
                  variant="subtle"
                  data-testid={`${id}-finish-more`}
                  onClick={() => realign.more(slug)}
                >
                  {t('routeRetouch.more')}
                </Button>
              )}
              {(state.notAsked ||
                isRetryableRetouchError(state.error) ||
                apiErrorCode(state.error) === ErrorCode.ROUTE_GENERATOR_RATE_LIMITED) && (
                <Button
                  size="compact-sm"
                  variant="subtle"
                  data-testid={`${id}-finish-retry`}
                  onClick={() => realign.retry(slug)}
                >
                  {t('routeGenerator.retry')}
                </Button>
              )}
            </Group>
          </Stack>
        </Alert>
      )}
    </Stack>
  )
}
