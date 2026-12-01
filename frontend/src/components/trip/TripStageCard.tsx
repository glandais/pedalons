import { Badge, Box, Group, Text } from '@mantine/core'
import { IconRoute2 } from '@tabler/icons-react'
import type { RideWeatherSummaryDto, TripStageDto } from '@/api/dto'
import { RideWeatherSummaryLine } from '@/components/weather'
import { GpsMenuButton } from '@/components/route/GpsMenuButton'
import { ChildCard, ChildFacts } from '@/components/publication/ChildCard'
import { DepartureLine } from '../common/DepartureLine'
import { EntityLogo } from '../common/EntityLogo'
import { paths } from '@/config/paths'
import { TraceSwatch } from '@/components/map/TraceSwatch'
import type { TrackStroke } from '@/lib/routeColors'
import { stageIsOver } from '@/utils/publicationEnd'

interface TripStageCardProps {
  stage: TripStageDto
  index: number
  teamSlug: string
  tripSlug: string
  onHover?: (stageId: string | null) => void
  isHighlighted?: boolean
  /** The stage's weather line, from `GET …/trips/{tripSlug}/weather` (docs/LEDGER_*.md API-76). */
  weather?: RideWeatherSummaryDto
  /**
   * The reader takes part in the trip, and it is not cancelled: the stage's « GPS » button, until
   * the stage is over (docs/LEDGER_*.md WEB-167, R7). Anyone else exports from the route's page.
   */
  riding?: boolean
  /**
   * The stroke of the stage's trace on the trip's map (`routeIndexById` over the map's items, the
   * ride page's rule, then `multiTrackStroke`), recalled by a short bar after its name as in the app (KIT §8 « la couleur
   * est sur chaque carte d'étape », docs/LEDGER_*.md WEB-167 R10); absent when it rides no route.
   */
  trackStroke?: TrackStroke
}

/** « Autun → Château-Chinon », or the one place it has; undefined with neither. */
function stageRouteLabel(stage: Pick<TripStageDto, 'startPlace' | 'endPlace'>) {
  const names = [stage.startPlace?.name, stage.endPlace?.name]
    .map((name) => name?.trim())
    .filter(Boolean)
  return names.length > 0 ? names.join(' → ') : undefined
}

/**
 * A stage in its trip's list: the shared `ChildCard` (docs/LEDGER_*.md WEB-155) — its number or
 * logo, its name linking to its page over the whole card, its departure and its places under it,
 * pace, distance and climb, its weather line, and — to a reader who rides it — its route's « GPS »
 * button. Its description is its page's, not the card's.
 */
export function TripStageCard({
  stage,
  index,
  teamSlug,
  tripSlug,
  onHover,
  isHighlighted = false,
  weather,
  riding = false,
  trackStroke,
}: TripStageCardProps) {
  const route = stageRouteLabel(stage)
  return (
    <ChildCard
      href={paths.stage(teamSlug, tripSlug, stage.slug)}
      name={stage.name}
      marker={
        stage.media.assets.logo ? (
          <EntityLogo logo={stage.media.assets.logo} alt={stage.name} size="md" />
        ) : (
          <Badge size="lg" variant="light" color="primary" circle style={{ flexShrink: 0 }}>
            {index + 1}
          </Badge>
        )
      }
      nameTrailing={
        trackStroke && (
          <Box
            component="span"
            data-testid="stage-track-color"
            ml={6}
            style={{ display: 'inline-flex', flexShrink: 0 }}
          >
            <TraceSwatch
              variant="bar"
              size={14}
              thickness={4}
              color={trackStroke.color}
              dashed={trackStroke.dashed}
            />
          </Box>
        )
      }
      highlighted={isHighlighted}
      onHover={(hovering) => onHover?.(hovering ? stage.id : null)}
      meta={
        <ChildFacts
          averageSpeed={stage.averageSpeed}
          distance={stage.route?.distance}
          elevationGain={stage.route?.elevationGain}
        />
      }
      weather={weather && <RideWeatherSummaryLine summary={weather} timezone={stage.timezone} />}
      routeActions={
        riding &&
        stage.route &&
        !stageIsOver(stage) && (
          <GpsMenuButton
            teamSlug={teamSlug}
            routeSlug={stage.route.slug}
            route={stage.route}
            subtitle={stage.name}
          />
        )
      }
    >
      {/* The name has the whole line; the date comes under it, « sam. 12 avr. · 09:00 » in 700,
          then « Autun → Château-Chinon » — once: not when the name already says it word for word
          (docs/LEDGER_*.md WEB-167, R11). */}
      <Box mt={4}>
        <DepartureLine date={stage.dateTime} zone={stage.timezone} size="sm" withDay />
      </Box>
      {route && route !== stage.name.trim() && (
        <Group mt={4} gap={4} wrap="nowrap" data-testid="stage-places">
          <IconRoute2 size={16} aria-hidden style={{ flexShrink: 0 }} />
          <Text size="sm" c="dimmed" style={{ minWidth: 0 }}>
            {route}
          </Text>
        </Group>
      )}
    </ChildCard>
  )
}
