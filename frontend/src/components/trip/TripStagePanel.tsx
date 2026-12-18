import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Box, Paper, Stack, Text } from '@mantine/core'
import type { TripStageDto } from '@/api/dto'
import { DepartureBlock } from '@/components/common/DepartureBlock'
import { PlaceNotesInfo } from '@/components/common/PlaceNotesInfo'
import { ChildPanel } from '@/components/publication/ChildPanel'
import { InstructionsBlock } from '@/components/publication/InstructionsBlock'
import { PlacesLine } from '@/components/publication/PlacesLine'
import { StatsCard } from '@/components/publication/StatsCard'

interface TripStagePanelProps {
  teamSlug: string
  stage: TripStageDto
  /** « Étape 2 sur 3 », or « Étape » for a trip's only one. */
  eyebrow: string
  /** Beside the name; absent at the bare address of a trip of one stage, whose header has it. */
  gps?: ReactNode
  /** The estimated arrival of the stage's leg, when the forecast gives one. */
  arrival: string | undefined
  /** No route yet on a stage still to come (`stageRouteToCome`): « Parcours à venir ». */
  routeToCome: boolean
}

/**
 * A stage in full in the trip page's column: its head and places, its figures, its instructions
 * (docs/LEDGER_*.md WEB-329). The stage chosen in the bar, and the only stage of a trip at the
 * trip's bare address, as a solo ride shows its group (WEB-346). No « J'y vais » here: one joins the
 * trip, its header says it.
 */
export function TripStagePanel({
  teamSlug,
  stage,
  eyebrow,
  gps,
  arrival,
  routeToCome,
}: TripStagePanelProps) {
  const { t } = useTranslation()
  const notesOf = (place: TripStageDto['startPlace']) =>
    place && (
      <PlaceNotesInfo
        teamSlug={teamSlug}
        placeId={place.id}
        placeName={place.name}
        enabled={stage.permissions.canEdit}
      />
    )

  return (
    <Box data-testid="trip-stage-view">
      <Stack gap="md">
        <ChildPanel testId="stage-panel" title={stage.name} eyebrow={eyebrow} gps={gps}>
          <DepartureBlock
            date={stage.dateTime}
            zone={stage.timezone}
            place={stage.startPlace}
            placeAction={notesOf(stage.startPlace)}
          />
          <PlacesLine end={stage.endPlace} endAction={notesOf(stage.endPlace)} />
        </ChildPanel>
        <StatsCard
          timezone={stage.timezone}
          averageSpeed={stage.averageSpeed}
          distance={stage.route?.distance}
          elevationGain={stage.route?.elevationGain}
          arrival={arrival}
          testId="stage-stats"
        />
        {routeToCome && (
          <Paper withBorder p="md" data-testid="stage-route-to-come">
            <Text size="sm" c="dimmed">
              {t('rides.detail.groups.routeToCome')}
            </Text>
          </Paper>
        )}
        <InstructionsBlock media={stage.media} testId="stage-instructions" />
      </Stack>
    </Box>
  )
}
