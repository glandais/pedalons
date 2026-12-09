import { useTranslation } from 'react-i18next'
import { Button, Stack, Text } from '@mantine/core'
import { IconFlag } from '@tabler/icons-react'
import {
  RouteRetouchOperation,
  RouteRetouchUnavailable,
  type RouteRetouchOfferDto,
} from '@/api/dto'
import type { TranslationKey } from '@/lib/i18nUtils'
import { useRouteRetouchOffer } from '../routeRetouch/useRouteRetouchOffer'

interface RealignEndButtonProps {
  teamSlug: string
  routeSlug: string
  /** The offer allows moving the finish: the host opens the retouch on the ride's finish. */
  onRealign: (offer: RouteRetouchOfferDto) => void
  testId: string
}

const UNAVAILABLE_KEYS = {
  NOT_ALLOWED: 'rides.realign.notAllowed',
  ENGINE_UNAVAILABLE: 'rides.realign.engineUnavailable',
  NOT_READY: 'rides.realign.notReady',
  UNSUPPORTED: 'rides.realign.unsupported',
} as const satisfies Record<RouteRetouchUnavailable, TranslationKey>

/** Why the finish cannot be moved now; undefined when it can. */
function blockedReason(offer: RouteRetouchOfferDto | undefined): TranslationKey | undefined {
  if (!offer) return 'rides.realign.unknown'
  if (!offer.available) {
    return UNAVAILABLE_KEYS[offer.unavailableReason ?? RouteRetouchUnavailable.UNSUPPORTED]
  }
  if (!offer.operations.includes(RouteRetouchOperation.MOVE_END)) return 'rides.realign.noMoveEnd'
  return undefined
}

/**
 * « Recaler l'arrivée » under the gap notice of a route ending away from the ride's finish: the
 * retouch's « Déplacer l'arrivée » onto the ride's place. Greyed with the reason when the retouch
 * cannot do it — never hidden, so the organiser knows why (docs/LEDGER_*.md WEB-242).
 */
export function RealignEndButton({
  teamSlug,
  routeSlug,
  onRealign,
  testId,
}: RealignEndButtonProps) {
  const { t } = useTranslation()
  const { data: offer, isLoading } = useRouteRetouchOffer(teamSlug, routeSlug, true)
  const blocked = isLoading ? undefined : blockedReason(offer)

  return (
    <Stack gap={4} align="flex-start">
      <Button
        size="compact-sm"
        variant="default"
        leftSection={<IconFlag size={14} />}
        loading={isLoading}
        disabled={!!blocked}
        onClick={() => offer && onRealign(offer)}
        // The long label wraps on a phone instead of pushing the notice out of its frame
        maw="100%"
        h="auto"
        mih={{ base: 44, sm: 26 }}
        py={4}
        styles={{ label: { whiteSpace: 'normal', lineHeight: 1.3 } }}
        data-testid={testId}
      >
        {t('rides.realign.action')}
      </Button>
      {blocked && (
        <Text size="xs" data-testid={`${testId}-reason`}>
          {t(blocked)}
        </Text>
      )}
    </Stack>
  )
}
