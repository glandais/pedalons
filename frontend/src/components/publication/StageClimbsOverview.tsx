import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Group, Paper, SimpleGrid, Text, Title } from '@mantine/core'
import type { RouteDetailDto, TripStageDto } from '@/api/dto'
import { TraceSwatch } from '@/components/map/TraceSwatch'
import { ClimbLinkList } from '@/components/route/climbs/ClimbLinkList'
import { withClimb } from '@/hooks/filters/climbFilters'
import { useUnits } from '@/hooks/useUnits'
import { climbRefs } from '@/lib/climbSections'
import type { TrackStroke } from '@/lib/routeColors'
import {
  stageClimbProfile,
  tripClimbSummary,
  type StageProfileInput,
} from '@/lib/stageClimbProfile'
import { StageClimbsProfile } from './StageClimbsProfile'

interface StageClimbsOverviewProps {
  stages: readonly TripStageDto[]
  routesBySlug: ReadonlyMap<string, RouteDetailDto>
  /** A stage's address, `?color=` kept. */
  stageTo: (stage: TripStageDto) => string
  /** The colour of the stage's trace on the map, as the bar and the cards draw it. */
  trackStrokeOf: (stageId: string) => TrackStroke | undefined
  trackIndexOf: (stageId: string) => number | undefined
}

/**
 * « Cols et montées du voyage » on a trip's « Tous » (ledger WEB-340): the summary, the stages end to
 * end with their climbs marked, then one card per stage with its climbs. A climb opens its stage on
 * it. Nothing when no stage has a climb.
 */
export function StageClimbsOverview({
  stages,
  routesBySlug,
  stageTo,
  trackStrokeOf,
  trackIndexOf,
}: StageClimbsOverviewProps) {
  const { t } = useTranslation()
  const { distance, elevation } = useUnits()
  const inputs = useMemo<StageProfileInput[]>(
    () =>
      stages.map((s) => ({
        id: s.id,
        slug: s.slug,
        route: s.route?.slug ? routesBySlug.get(s.route.slug) : undefined,
      })),
    [stages, routesBySlug]
  )
  const summary = useMemo(() => tripClimbSummary(inputs), [inputs])
  const profile = useMemo(() => stageClimbProfile(inputs), [inputs])
  if (summary.climbs === 0) return null

  const titleOf = (id: string) => {
    const index = stages.findIndex((s) => s.id === id)
    return t('trips.stage.option', { index: index + 1, name: stages[index]?.name })
  }
  const summaryText = [
    t('publication.climbs.count', { count: summary.climbs }),
    summary.named > 0 && t('publication.climbs.named', { count: summary.named }),
    t('publication.climbs.gain', { gain: elevation(summary.gain) }),
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <Paper
      withBorder
      p="lg"
      component="section"
      aria-labelledby="trip-climbs-title"
      data-testid="trip-climbs-overview"
    >
      <Group justify="space-between" align="baseline" wrap="wrap" gap="xs" mb="sm">
        <Title order={2} size="h4" id="trip-climbs-title">
          {t('publication.climbs.tripTitle')}
        </Title>
        <Text size="sm" c="dimmed" data-testid="trip-climbs-summary">
          {summaryText}
        </Text>
      </Group>
      {profile.stages.length > 0 && (
        <Paper withBorder p="xs" mb="md">
          <StageClimbsProfile
            profile={profile}
            stageTitle={titleOf}
            trackIndexOf={trackIndexOf}
            climbTo={(slug, n) => {
              const stage = stages.find((s) => s.slug === slug)
              return stage ? withClimb(stageTo(stage), n) : '#'
            }}
          />
        </Paper>
      )}
      <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="md">
        {stages.map((stage) => {
          const route = stage.route?.slug ? routesBySlug.get(stage.route.slug) : undefined
          const refs = climbRefs(route?.tracks)
          const stroke = trackStrokeOf(stage.id)
          const titleId = `trip-climbs-${stage.id}`
          return (
            <Paper
              key={stage.id}
              withBorder
              p="md"
              component="article"
              aria-labelledby={titleId}
              data-testid="trip-climbs-stage"
              data-stage={stage.slug}
            >
              <Group gap={8} wrap="nowrap">
                {stroke && (
                  <TraceSwatch
                    variant="bar"
                    size={18}
                    color={stroke.color}
                    dashed={stroke.dashed}
                  />
                )}
                <Title order={3} size="h5" id={titleId}>
                  {titleOf(stage.id)}
                </Title>
              </Group>
              {route && (
                <Text size="sm" c="dimmed">
                  {distance(route.distance)} · {elevation(route.elevationGain)} ·{' '}
                  {t('publication.climbs.count', { count: refs.length })}
                </Text>
              )}
              {!stage.route?.slug ? (
                <Text size="sm" c="dimmed" mt="xs">
                  {t('publication.climbs.noRoute')}
                </Text>
              ) : route && refs.length === 0 ? (
                <Text size="sm" c="dimmed" mt="xs">
                  {t('publication.climbs.none')}
                </Text>
              ) : (
                refs.length > 0 && (
                  <ClimbLinkList
                    refs={refs}
                    childId={stage.id}
                    to={(n) => withClimb(stageTo(stage), n)}
                  />
                )
              )}
            </Paper>
          )
        })}
      </SimpleGrid>
    </Paper>
  )
}
