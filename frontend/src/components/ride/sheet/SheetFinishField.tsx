import type { UseFormReturnType } from '@mantine/form'
import { useTranslation } from 'react-i18next'
import { Button, Chip, Group, Stack, Text } from '@mantine/core'
import { IconFlag } from '@tabler/icons-react'
import type { PlaceDetailDto, RideRequest } from '@/api/dto'
import type { SheetRouteActions } from './useSheetRouteActions'

const BACK = 'back'

interface SheetFinishFieldProps {
  form: UseFormReturnType<RideRequest>
  /** The team's latest finishes, at most three. */
  recent: PlaceDetailDto[]
  routes: SheetRouteActions
}

/**
 * Under the finish place: « Retour au départ » and the team's latest finishes as shortcuts, and
 * « Recaler les N parcours » when several routes end elsewhere (docs/LEDGER_*.md WEB-251). The shortcuts
 * only set the ride's finish place: no route is touched, no request is sent.
 */
export function SheetFinishField({ form, recent, routes }: SheetFinishFieldProps) {
  const { t } = useTranslation()
  const { realign, creation } = routes
  const endPlaceId = form.values.endPlaceId
  const loop = !endPlaceId || endPlaceId === form.values.startPlaceId
  const count = realign.eligible.length
  const cost = creation.cost
  const remaining = cost.kind === 'counted' ? cost.remaining : undefined

  return (
    <Stack gap="xs">
      <Chip.Group
        multiple={false}
        value={loop ? BACK : (endPlaceId ?? '')}
        onChange={(value) =>
          form.setFieldValue('endPlaceId', !value || value === BACK ? undefined : value)
        }
      >
        <Group
          gap="xs"
          role="group"
          aria-label={t('rides.sheet.finish.recent')}
          data-testid="sheet-finish-shortcuts"
        >
          <Chip value={BACK} size="xs" data-testid="sheet-finish-back">
            {t('rides.sheet.finish.backToStart')}
          </Chip>
          {recent.map((place) => (
            <Chip
              key={place.id}
              value={place.id}
              size="xs"
              data-testid={`sheet-finish-recent-${place.id}`}
            >
              {place.name}
            </Chip>
          ))}
        </Group>
      </Chip.Group>

      {count >= 2 && (
        <Stack gap={4} align="flex-start" data-testid="sheet-finish-all">
          <Text size="xs" c="dimmed">
            {cost.kind === 'counted'
              ? t('rides.sheet.finish.realignAllCost', {
                  number: count,
                  limit: cost.limit,
                  remaining: cost.remaining,
                })
              : t('rides.sheet.finish.realignAllCostFree', { number: count })}
            {remaining !== undefined && count > remaining && (
              <> {t('rides.sheet.finish.realignAllShort', { remaining })}</>
            )}
          </Text>
          <Button
            size="compact-sm"
            variant="default"
            leftSection={<IconFlag size={14} />}
            data-testid="sheet-finish-all-ask"
            onClick={() => realign.ask(realign.eligible)}
          >
            {t('rides.sheet.finish.realignAll', { number: count })}
          </Button>
        </Stack>
      )}
      {realign.progress.count >= 2 && (
        <Text
          size="xs"
          c="dimmed"
          role="status"
          aria-live="polite"
          data-testid="sheet-finish-progress"
        >
          {t('rides.sheet.finish.progress', {
            done: realign.progress.done,
            total: realign.progress.count,
          })}
        </Text>
      )}
    </Stack>
  )
}
