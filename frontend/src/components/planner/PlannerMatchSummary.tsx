import { useTranslation } from 'react-i18next'
import { ActionIcon, Group, Paper, Stack, Text } from '@mantine/core'
import { IconX } from '@tabler/icons-react'
import type { RouteMatchFlagKind } from '@/api/dto'
import { useMapPalette } from '@/lib/mapPalette'
import type { MatchOutcome } from '@/lib/plannerMatch'
import { TraceSwatch } from '../map/TraceSwatch'
import { MATCH_FLAG_KINDS, MATCH_FLAG_LABEL_KEYS, matchFlagStyle } from './matchFlagStyle'

interface PlannerMatchSummaryProps {
  outcome: MatchOutcome
  onDismiss: () => void
}

/**
 * What a reversal fitted on the network says once it is done (docs/LEDGER_*.md WEB-350): one line
 * per kind of stretch flagged, with its count, what it means and the swatch it has on the map, then
 * what was kept as the reversed geometry. The map keeps the flagged stretches drawn after the
 * summary is closed, until the next edit of the track.
 */
export function PlannerMatchSummary({ outcome, onDismiss }: PlannerMatchSummaryProps) {
  const { t } = useTranslation()
  const palette = useMapPalette()
  const counts = new Map<RouteMatchFlagKind, number>()
  for (const flag of outcome.flags) counts.set(flag.kind, (counts.get(flag.kind) ?? 0) + 1)
  return (
    <Paper
      withBorder
      shadow="md"
      p="xs"
      radius="md"
      role="status"
      data-testid="planner-match-summary"
      maw={460}
      style={{ pointerEvents: 'auto' }}
    >
      <Group gap="xs" align="flex-start" wrap="nowrap" justify="space-between">
        <Stack gap={4} style={{ minWidth: 0 }}>
          <Text size="sm" fw={600}>
            {t('planner.match.summary.title')}
          </Text>
          {outcome.flags.length === 0 && (
            <Text size="sm" c="dimmed">
              {t('planner.match.summary.clean')}
            </Text>
          )}
          {MATCH_FLAG_KINDS.filter((kind) => counts.has(kind)).map((kind) => {
            const { color, dashed } = matchFlagStyle(palette, kind)
            return (
              <Group key={kind} gap="xs" wrap="nowrap" align="center" data-flag-kind={kind}>
                <TraceSwatch color={color} dashed={dashed} variant="bar" size={20} thickness={5} />
                <Text size="sm">{t(MATCH_FLAG_LABEL_KEYS[kind], { count: counts.get(kind) })}</Text>
              </Group>
            )
          })}
          {outcome.kept > 0 && (
            <Text size="sm" c="yellow.9" data-testid="planner-match-kept">
              {t('planner.match.summary.kept', { count: outcome.kept })}
            </Text>
          )}
        </Stack>
        <ActionIcon
          variant="subtle"
          color="gray"
          size="sm"
          aria-label={t('planner.match.dismiss')}
          onClick={onDismiss}
        >
          <IconX size={14} />
        </ActionIcon>
      </Group>
    </Paper>
  )
}
