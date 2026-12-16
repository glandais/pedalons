import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { IconArrowLeft } from '@tabler/icons-react'
import { Badge, Box, Button, Group, SimpleGrid, Stack, Text, Title } from '@mantine/core'
import { TrackSurfaceState, type TrackDto } from '@/api/dto'
import { RouteSurfaceSummary } from '@/components/route/RouteSurfaceSummary'
import { useUnits } from '@/hooks/useUnits'
import { BADGE_VARIANTS, CLIMB_CATEGORY_COLORS } from '@/lib/badgeColors.generated'
import {
  climbPoints,
  climbSections,
  elevationAt,
  steepRamps,
  type ClimbRef,
} from '@/lib/climbSections'
import { pointGrades } from '@/lib/routeDifficulty'
import { surfaceShares } from '@/lib/trackSurface'
import { ClimbProfile } from './ClimbProfile'

interface ClimbDetailProps {
  climb: ClimbRef
  tracks: TrackDto[]
  /** « ← Montées »: back to the list. */
  onBack: () => void
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <Box>
      <Text size="xs" c="dimmed">
        {label}
      </Text>
      <Text size="md" fw={600}>
        {value}
      </Text>
    </Box>
  )
}

/**
 * The detail of one climb of a route (ledger WEB-339): its profile alone, coloured by section with the
 * grade written, the steep stretches, the figures, and what it is made of. The category is the
 * API's: never recomputed here.
 */
export function ClimbDetail({ climb: ref, tracks, onBack }: ClimbDetailProps) {
  const { t } = useTranslation()
  const { distance, elevation, grade, shortDistance, wholeGrade, formatDistance, config } =
    useUnits()
  const { climb, trackIndex, number } = ref
  const S = climb.startDistance
  const E = climb.endDistance
  const track = tracks[trackIndex]

  const points = useMemo(() => (track ? climbPoints(track, S, E) : []), [track, S, E])
  const sections = useMemo(() => climbSections(climb), [climb])
  const grades = useMemo(() => pointGrades(tracks), [tracks])
  const ramps = useMemo(() => {
    const d = (track?.line.coordinates ?? []).map((c) => c[3])
    return steepRamps(d, grades[trackIndex] ?? [], sections, S, E)
  }, [track, grades, trackIndex, sections, S, E])
  const range = useMemo(() => ({ trackIndex, from: S, to: E }), [trackIndex, S, E])

  const footZ = elevationAt(points, S)
  const topZ = elevationAt(points, E)
  const dash = '—'
  // What the climb's own track says: its surface, « en cours » while it is computed, else nothing
  const surfaceReady = useMemo(() => surfaceShares(tracks, range).length > 0, [tracks, range])
  const surfacePending = !surfaceReady && track?.surfaceState === TrackSurfaceState.PENDING

  return (
    <Stack gap="md" data-testid="climb-detail">
      <Group gap="xs" wrap="nowrap" align="center">
        <Button
          variant="subtle"
          color="gray"
          size="compact-sm"
          leftSection={<IconArrowLeft size={16} />}
          aria-label={t('routes.climbDetail.backLabel')}
          onClick={onBack}
          data-testid="climb-back"
        >
          {t('routes.climbDetail.back')}
        </Button>
      </Group>

      <Box>
        <Group gap="xs" wrap="wrap">
          {climb.category && (
            <Badge
              color={CLIMB_CATEGORY_COLORS[climb.category]}
              variant={BADGE_VARIANTS.ClimbCategory}
              size="sm"
            >
              {t(
                `routes.climbCategory.${climb.category satisfies 'HC' | 'CAT1' | 'CAT2' | 'CAT3' | 'CAT4'}`
              )}
            </Badge>
          )}
          <Title order={2} size="h4">
            {climb.name ?? t('routes.detail.climbs.unnamed', { number })}
          </Title>
        </Group>
        <Text size="sm" c="dimmed">
          {t('routes.detail.climbs.distance', {
            start: formatDistance(S),
            end: formatDistance(E),
            unit: config.distanceUnit,
          })}
        </Text>
      </Box>

      <Box>
        <Title order={3} size="h5" mb="xs">
          {t('routes.climbDetail.profile')}
        </Title>
        <ClimbProfile points={points} sections={sections} ramps={ramps} S={S} E={E} />
        <Text size="xs" c="dimmed" mt={4}>
          {t('routes.climbDetail.profileHint')}
        </Text>
      </Box>

      {ramps.length > 0 && (
        <Box>
          <Title order={3} size="h5" mb="xs">
            {t('routes.climbDetail.ramps')}
          </Title>
          <Stack gap={2} component="ul" m={0} p={0} style={{ listStyle: 'none' }}>
            {ramps.map((r) => (
              <Text key={r.start} component="li" size="sm" data-testid="climb-ramp-line">
                {t('routes.climbDetail.ramp', {
                  grade: t('routes.climbDetail.sectionGrade', { grade: wholeGrade(r.maxGrade) }),
                  length: shortDistance(r.end - r.start),
                  at: distance(r.at),
                })}
              </Text>
            ))}
          </Stack>
        </Box>
      )}

      <SimpleGrid cols={{ base: 2, sm: 3 }} spacing="sm" data-testid="climb-figures">
        <Figure label={t('routes.climbDetail.length')} value={distance(E - S)} />
        <Figure label={t('routes.detail.climbs.gain')} value={elevation(climb.elevationGain)} />
        <Figure
          label={t('routes.detail.climbs.avgGradient')}
          value={grade(climb.averageGradient)}
        />
        <Figure label={t('routes.detail.climbs.maxGradient')} value={grade(climb.maxGradient)} />
        <Figure
          label={t('routes.climbDetail.foot')}
          value={footZ === undefined ? dash : elevation(footZ)}
        />
        <Figure
          label={t('routes.climbDetail.top')}
          value={topZ === undefined ? dash : elevation(topZ)}
        />
      </SimpleGrid>

      {(surfaceReady || surfacePending) && (
        <Box>
          <Title order={3} size="h5" mb="xs">
            {t('routes.climbDetail.surface')}
          </Title>
          {surfaceReady ? (
            <RouteSurfaceSummary tracks={tracks} range={range} />
          ) : (
            <Text size="xs" c="dimmed" data-testid="route-surface-pending">
              {t('routes.surface.pending')}
            </Text>
          )}
        </Box>
      )}
    </Stack>
  )
}
