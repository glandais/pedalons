import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Alert,
  Button,
  Chip,
  CloseButton,
  Group,
  Paper,
  Skeleton,
  Stack,
  Text,
} from '@mantine/core'
import { IconInfoCircle, IconRefresh } from '@tabler/icons-react'
import type { RetouchedRouteDto, RouteRetouchOfferDto, RouteRetouchResponse } from '@/api/dto'
import { useUnits } from '@/hooks/useUnits'
import {
  isOtherSeedUseful,
  isRetryableRetouchError,
  retouchBounds,
  retouchErrorTone,
  routeRetouchErrorMessage,
  routeRetouchRequest,
} from '@/lib/routeRetouch'
import type { RouteMenuSource } from '../form/rideFormTypes'
import { RouteDeriveModal } from '../../routeRetouch/RouteDeriveModal'
import { useRouteRetouch } from '../../routeRetouch/useRouteRetouch'
import { variantDistancesKm, variantSharedM } from './sheetRoutes'
import type { SheetRouteCore } from './useSheetRouteActions'

interface SheetVariantAnswerProps {
  index: number
  source: RouteMenuSource
  offer: RouteRetouchOfferDto
  routes: SheetRouteCore
  /** The title above the chips; « Une variante plus courte du parcours de … » by default. */
  title?: string
  /** Shown as a cross « Fermer » when the answer can be put away (a block's variant, WEB-260). */
  onClose?: () => void
  /** What the test ids start with; `sheet-answer-<index>` by default. */
  testIdPrefix?: string
}

/**
 * « Une variante plus courte du parcours de … », in place of a group without a route: a chip per
 * distance, one request when a chip is chosen (never at mounting, the retouch shares a rate limit
 * with the generator), the proposal shown before → after, and « Utiliser cette variante » that
 * creates the route at once. Nothing the engine does is automatic (docs/LEDGER_*.md WEB-250).
 */
export function SheetVariantAnswer({
  index,
  source,
  offer,
  routes,
  title,
  onClose,
  testIdPrefix,
}: SheetVariantAnswerProps) {
  const { t } = useTranslation()
  const prefix = testIdPrefix ?? `sheet-answer-${index}`
  const { distance, elevation, percent, unitSystem } = useUnits()
  const { creation, context } = routes
  const target = useMemo(() => ({ indices: [index] }), [index])
  const km = variantDistancesKm(offer, unitSystem)
  const info = routes.routeInfo(source.routeSlug)

  const [chosen, setChosen] = useState<number | undefined>()
  const [seed, setSeed] = useState(0)
  const [deriveOpen, setDeriveOpen] = useState(false)
  // The share kept of the proposal opened on the map, told by the dialog just before it hands it over
  const shared = useRef<number | undefined>(undefined)

  const request =
    chosen === undefined
      ? undefined
      : routeRetouchRequest({ mode: 'resize', targetKm: chosen }, seed)
  const retouch = useRouteRetouch(context.teamSlug, source.routeSlug, request, info.mark)
  const answer = retouch.data
  const candidate = answer?.candidates[0]
  const bounds = retouchBounds(offer)
  // « Autre distance » stays a shorter variant, as the answer's title says: the slider stops short
  // of the route's own length
  const shorterOnly: RouteRetouchOfferDto = (() => {
    if (!bounds) return offer
    const cap = bounds.currentKm - bounds.minChangeKm
    return cap >= bounds.minKm ? { ...offer, maxDistanceKm: Math.min(bounds.maxKm, cap) } : offer
  })()

  const make = (polyline: string, sharedM: number) =>
    creation.fromPolyline(target, polyline, creation.surfaceFor(target, info.surfaceType), {
      lineage: { parentSlug: source.routeSlug, sharedM },
    })
  const makeFromCandidate = (a: RouteRetouchResponse, c: RetouchedRouteDto) =>
    make(c.polyline, variantSharedM(a, c))

  const chooseKm = (value: number | undefined) => {
    setChosen(value)
    setSeed(0)
  }
  const error = retouch.error
  const cost = creation.cost

  return (
    <Paper withBorder p="sm" radius="md" data-testid={`${prefix}-variant-${source.key}`}>
      <Stack gap="xs">
        <Group justify="space-between" wrap="nowrap" align="flex-start">
          <Text fw={600} size="sm">
            {title ?? t('rides.sheet.answer.variantTitle', { name: source.label })}
          </Text>
          {onClose && (
            <CloseButton
              size="sm"
              aria-label={t('actions.close')}
              data-testid={`${prefix}-variant-close`}
              onClick={onClose}
            />
          )}
        </Group>
        <Text size="xs" c="dimmed">
          {t('rides.sheet.answer.variantHint')}
        </Text>
        <Chip.Group
          aria-label={t('rides.sheet.answer.variantDistances')}
          multiple={false}
          value={chosen === undefined ? '' : String(chosen)}
          onChange={(value) => chooseKm(value ? Number(value) : undefined)}
        >
          <Group gap="xs" role="group" aria-label={t('rides.sheet.answer.variantDistances')}>
            {km.map((value) => (
              <Chip
                key={value}
                value={String(value)}
                data-testid={`${prefix}-variant-${source.key}-${value}`}
              >
                {distance(value * 1000)}
              </Chip>
            ))}
          </Group>
        </Chip.Group>
        <Button
          variant="subtle"
          size="compact-sm"
          disabled={routes.busy}
          style={{ alignSelf: 'flex-start' }}
          data-testid={`${prefix}-variant-${source.key}-other`}
          onClick={() => setDeriveOpen(true)}
        >
          {t('rides.sheet.answer.variantOther')}
        </Button>

        {chosen !== undefined && retouch.isFetching && !answer && (
          <Stack gap="xs" role="status" aria-live="polite">
            <Text size="xs" c="dimmed">
              {t('rides.sheet.answer.variantAsking', { distance: distance(chosen * 1000) })}
            </Text>
            <Skeleton h={56} />
          </Stack>
        )}

        {error && (
          <Alert
            color={retouchErrorTone(error) === 'info' ? 'blue' : 'red'}
            variant="light"
            icon={<IconInfoCircle />}
            data-testid={`${prefix}-variant-refusal`}
          >
            <Stack gap="xs" align="flex-start">
              <Text size="sm">
                {routeRetouchErrorMessage(error, t, {
                  distance: distance((chosen ?? 0) * 1000),
                  current: distance(bounds ? bounds.currentKm * 1000 : 0),
                  min: distance((bounds?.minChangeKm ?? 0) * 1000),
                  percent: percent((bounds?.maxChangeShare ?? 0) * 100),
                })}
              </Text>
              <Group gap="xs">
                {isOtherSeedUseful(error) && (
                  <Button
                    size="compact-sm"
                    variant="default"
                    leftSection={<IconRefresh size={14} />}
                    loading={retouch.isFetching}
                    onClick={() => setSeed((n) => n + 1)}
                  >
                    {t('routeRetouch.more')}
                  </Button>
                )}
                {isRetryableRetouchError(error) && (
                  <Button
                    size="compact-sm"
                    variant="default"
                    leftSection={<IconRefresh size={14} />}
                    onClick={() => void retouch.refetch()}
                  >
                    {t('routeGenerator.retry')}
                  </Button>
                )}
                <Button
                  size="compact-sm"
                  variant="default"
                  onClick={() => routes.openPanel(target, 'add')}
                >
                  {t('rides.sheet.answer.other')}
                </Button>
              </Group>
            </Stack>
          </Alert>
        )}

        {answer && candidate && !error && (
          <Stack gap="xs" data-testid={`${prefix}-variant-proposal`}>
            <Text size="sm" fw={500}>
              {t('rides.sheet.answer.proposal', {
                from: distance(answer.originalDistanceM),
                to: distance(candidate.distanceM),
              })}
            </Text>
            {answer.originalAscentM !== undefined && candidate.ascentM !== undefined && (
              <Text size="xs" c="dimmed">
                {t('rides.sheet.answer.proposalClimb', {
                  from: elevation(answer.originalAscentM),
                  to: elevation(candidate.ascentM),
                })}
              </Text>
            )}
            <Text size="xs" c="dimmed">
              {t('rides.sheet.answer.proposalShared', {
                distance: distance(variantSharedM(answer, candidate)),
              })}
            </Text>
            <Group gap="xs">
              <Button
                size="xs"
                disabled={retouch.isPlaceholder || routes.busy}
                loading={routes.busy}
                data-testid={`${prefix}-variant-use`}
                onClick={() => {
                  // The route arrives later and the answers of the groups above change with it:
                  // the block stays where it is on the screen
                  const line = document.querySelector(`[data-testid="sheet-group-${index}"]`)
                  const anchorTop = line?.getBoundingClientRect().top
                  const key = routes.keyOf(index)
                  // Browser anchoring moves scrollY by itself while the route is made: only the
                  // person's own wheel, touch or keys count as « scrolled meanwhile »
                  let moved = false
                  const events = ['wheel', 'touchmove', 'keydown'] as const
                  const onMove = () => {
                    moved = true
                  }
                  for (const type of events)
                    window.addEventListener(type, onMove, { passive: true })
                  void makeFromCandidate(answer, candidate).then((created) => {
                    for (const type of events) window.removeEventListener(type, onMove)
                    // Nothing arrived, or the person scrolled while it was made: leave the page alone
                    if (created !== undefined && anchorTop !== undefined && !moved) {
                      routes.reveal.request({
                        key,
                        part: 'line',
                        include: [],
                        anchorTop,
                        hold: true,
                      })
                    }
                  })
                }}
              >
                {t('rides.sheet.answer.useVariant')}
              </Button>
              <Button
                size="xs"
                variant="default"
                disabled={routes.busy}
                data-testid={`${prefix}-variant-map`}
                onClick={() => setDeriveOpen(true)}
              >
                {t('rides.sheet.answer.seeOnMap')}
              </Button>
              <Button
                size="xs"
                variant="subtle"
                leftSection={<IconRefresh size={14} />}
                loading={retouch.isFetching}
                onClick={() => setSeed((n) => n + 1)}
              >
                {t('routeRetouch.more')}
              </Button>
            </Group>
          </Stack>
        )}

        {cost.kind === 'counted' && (
          <Text size="xs" c="dimmed">
            {t('rides.sheet.answer.cost', { limit: cost.limit, remaining: cost.remaining })}
          </Text>
        )}
      </Stack>

      {deriveOpen && (
        <RouteDeriveModal
          opened
          onClose={() => setDeriveOpen(false)}
          team={routes.team}
          routeSlug={source.routeSlug}
          offer={shorterOnly}
          initialTargetKm={chosen}
          openLabel={t('rides.sheet.answer.useProposal')}
          openHelp={routes.proposalHelp}
          initialSeed={seed}
          onChoose={(c, a) => {
            shared.current = variantSharedM(a, c)
          }}
          onOpen={(handoff) => {
            setDeriveOpen(false)
            void make(handoff.polyline, shared.current ?? 0)
          }}
        />
      )}
    </Paper>
  )
}
