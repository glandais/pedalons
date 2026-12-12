import { useTranslation } from 'react-i18next'
import { Button, Stack, Text } from '@mantine/core'
import { RouteRetouchOperation, RouteRetouchUnavailable } from '@/api/dto'
import { useUnits } from '@/hooks/useUnits'
import { useDeriveOffers } from '../routeMenu/useDeriveOffers'
import { SheetVariantAnswer } from './SheetVariantAnswer'
import { variantDistancesKm } from './sheetRoutes'
import type { SheetRouteCore } from './useSheetRouteActions'

interface SheetRouteAnswersProps {
  /** The group without a route. */
  index: number
  routes: SheetRouteCore
}

/**
 * Under « Quel parcours pour ce groupe ? », three answers in place, in this order: the same route as
 * another group (one click each), a shorter variant of a route of the ride, another route (the
 * panel). An answer the engine does not offer is not shown (docs/LEDGER_*.md WEB-250, plan §4.7).
 */
export function SheetRouteAnswers({ index, routes }: SheetRouteAnswersProps) {
  const { t } = useTranslation()
  const { distance, unitSystem } = useUnits()
  const target = { indices: [index] }
  const same = routes.sameAsFor(target)
  const sources = routes.variantSourcesFor(target)
  const spent = routes.creation.cost.kind === 'spent'
  const { offers } = useDeriveOffers(
    routes.context.teamSlug,
    sources.map((s) => s.routeSlug),
    sources.length > 0 && !spent,
    true
  )

  const variants = spent
    ? []
    : sources.flatMap((source) => {
        const offer = offers.get(source.routeSlug)
        if (!offer) return []
        if (!offer.available) {
          return offer.unavailableReason === RouteRetouchUnavailable.NOT_READY
            ? [{ source, offer, ready: false }]
            : []
        }
        return offer.operations.includes(RouteRetouchOperation.RESIZE) &&
          variantDistancesKm(offer, unitSystem).length > 0
          ? [{ source, offer, ready: true }]
          : []
      })

  return (
    <Stack gap="sm" data-testid={`sheet-answers-${index}`}>
      {same.map((source) => (
        <Button
          key={source.key}
          variant="default"
          fullWidth
          justify="flex-start"
          // A long group name wraps instead of being cut at the button's edge, on a phone (WEB-260)
          h="auto"
          mih={36}
          py={6}
          styles={{ label: { whiteSpace: 'normal', textAlign: 'start', lineHeight: 1.3 } }}
          disabled={routes.busy}
          data-testid={`sheet-answer-${index}-same-${source.key}`}
          onClick={() => {
            // The group joins a block of its own route: its edit button, wherever the block ends up
            const key = routes.keyOf(index)
            routes.setTargetRoute(target, source.routeSlug)
            routes.reveal.request({ key, part: 'edit', focus: true })
          }}
        >
          {source.distanceM != null
            ? t('rides.sheet.answer.sameAs', {
                name: source.label,
                distance: distance(source.distanceM),
              })
            : t('rides.sheet.answer.sameAsNoDistance', { name: source.label })}
        </Button>
      ))}
      {variants.map(({ source, offer, ready }) =>
        ready ? (
          <SheetVariantAnswer
            key={source.key}
            index={index}
            source={source}
            offer={offer}
            routes={routes}
          />
        ) : (
          <Text
            key={source.key}
            size="sm"
            c="dimmed"
            data-testid={`sheet-answer-${index}-not-ready`}
          >
            {t('rides.sheet.answer.variantNotReady', { name: source.label })}
          </Text>
        )
      )}
      <Button
        variant="light"
        fullWidth
        disabled={routes.busy}
        data-testid={`sheet-answer-${index}-other`}
        onClick={() => routes.openPanel(target, 'add')}
      >
        {t('rides.sheet.answer.other')}
      </Button>
    </Stack>
  )
}
