import { useTranslation } from 'react-i18next'
import { Alert, Button, Group, Stack, Text } from '@mantine/core'
import { IconAlertTriangle } from '@tabler/icons-react'
import { useRendezvousFormat } from '@/hooks/useRendezvousFormat'
import type { StageDateFinding } from '@/pages/trip/tripDates'
import { wallTimeToInstant, type WallTime } from '@/utils/wallTime'

interface StageDateNoticeProps {
  finding: StageDateFinding | undefined
  /** The stage's number, from 1. */
  number: number
  /** « Remettre les étapes dans l'ordre des dates », under a stage that leaves too early. */
  onSort: () => void
}

/**
 * What a stage's date says next to the previous one's (docs/LEDGER_*.md WEB-361): a warning when it
 * leaves before it, a plain line for a shared day or days without a stage. Never blocking: two
 * stages in a day and a rest day are ordinary trips.
 */
export function StageDateNotice({ finding, number, onSort }: StageDateNoticeProps) {
  const { t } = useTranslation()
  if (!finding) return null

  if (finding.kind === 'before-previous') {
    return (
      <Alert
        color="yellow"
        variant="light"
        icon={<IconAlertTriangle size={16} aria-hidden />}
        data-testid="stage-date-notice"
      >
        <Stack gap="xs" align="flex-start">
          <Text size="sm">{t('trips.dates.beforePrevious', { number, previous: number - 1 })}</Text>
          <Button size="xs" variant="default" onClick={onSort}>
            {t('trips.dates.sort')}
          </Button>
        </Stack>
      </Alert>
    )
  }
  return (
    <Text size="sm" c="dimmed" data-testid="stage-date-notice">
      {finding.kind === 'same-day'
        ? t('trips.dates.sameDay', { previous: number - 1 })
        : t('trips.dates.gap', { count: finding.days })}
    </Text>
  )
}

interface DepartureNoticeProps {
  stageCount: number
  /** Days the stages were just moved by; 0: no move to report. */
  shiftedDays: number
  onUndo: () => void
  /** The departure the stages give, when the recorded one is another (C4). */
  stagesDeparture: WallTime | undefined
  onLeaveWithStages: () => void
  zone: string
}

/**
 * Under « Départ du voyage »: what changing it has just done to the stages, with « Annuler », or
 * that the recorded departure is not the first stage's. One at a time: touching a date settles the
 * second.
 */
export function DepartureNotice({
  stageCount,
  shiftedDays,
  onUndo,
  stagesDeparture,
  onLeaveWithStages,
  zone,
}: DepartureNoticeProps) {
  const { t } = useTranslation()
  const { formatDepartureDay } = useRendezvousFormat(zone)
  return (
    <>
      {stagesDeparture && (
        <Alert
          color="yellow"
          variant="light"
          icon={<IconAlertTriangle size={16} aria-hidden />}
          data-testid="departure-differs"
        >
          <Stack gap="xs" align="flex-start">
            <Text size="sm">{t('trips.dates.departureDiffers')}</Text>
            <Button size="xs" variant="default" onClick={onLeaveWithStages}>
              {t('trips.dates.leaveWithStages', {
                day: formatDepartureDay(wallTimeToInstant(stagesDeparture, zone)),
              })}
            </Button>
          </Stack>
        </Alert>
      )}
      {/* Always mounted: a live region announces what changes inside it, not its own arrival. */}
      <div role="status" data-testid="departure-shift">
        {shiftedDays > 0 && (
          <Group gap="xs">
            <Text size="sm" c="dimmed">
              {t('trips.dates.shifted', {
                count: stageCount,
                days: t('trips.dates.dayCount', { count: shiftedDays }),
              })}
            </Text>
            <Button size="compact-sm" variant="subtle" onClick={onUndo}>
              {t('actions.cancelAction')}
            </Button>
          </Group>
        )}
      </div>
    </>
  )
}
