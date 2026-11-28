import { Fragment, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Group, Paper, SimpleGrid, Stack, Text } from '@mantine/core'
import { IconAlertTriangle } from '@tabler/icons-react'
import { useRouteVerdictTiles, type RouteVerdictsProps } from './useRouteVerdictTiles'
import classes from './RouteWeather.module.css'

/**
 * The four answers a rider looks for before the details: how warm, wet or dry, which wind, and
 * whether the group is back before dark. Each is computed from the leg (`windPhases.ts`); a tile
 * without data is left out, the daylight one included when the meeting point has no sunset.
 */
export function RouteVerdicts(props: RouteVerdictsProps) {
  const { t } = useTranslation()
  const tiles = useRouteVerdictTiles(props)
  if (tiles.length === 0) return null
  return (
    <SimpleGrid
      cols={{ base: 2, md: 4 }}
      spacing={{ base: 'xs', sm: 'md' }}
      role="list"
      aria-label={t('rides.weather.route.verdicts.label')}
    >
      {tiles.map(({ key, ...tile }) => (
        <VerdictTile key={key} {...tile} />
      ))}
    </SimpleGrid>
  )
}

function VerdictTile({
  icon,
  label,
  answer,
  sentence,
  warn = false,
  guessed = false,
}: {
  icon: ReactNode
  label: string
  answer: string
  /** Sentences, joined by a space; empty ones dropped. */
  sentence: ReactNode[]
  /** Something to watch: a warning sign before the answer, whose words say why. The answer
   * itself keeps the text colour — the warning yellow is 1.8:1 on white. */
  warn?: boolean
  /** The sentence carries passages that may differ between the server and the browser. */
  guessed?: boolean
}) {
  return (
    <Paper withBorder radius="md" p={{ base: 'sm', sm: 'md' }} role="listitem">
      <Stack gap={6}>
        {/* Not dimmed: at 12px it would fall under 4.5:1 in both schemes (docs/LEDGER_*.md WEB-2) */}
        <Group gap={6} wrap="nowrap">
          {icon}
          <Text size="xs" fw={700} tt="uppercase">
            {label}
          </Text>
        </Group>
        <Group gap={6} wrap="nowrap" align="flex-start">
          {warn && <IconAlertTriangle size={20} aria-hidden className={classes.warnIcon} />}
          <Text fz={{ base: 'md', sm: 'xl' }} fw={700} lh={1.2}>
            {answer}
          </Text>
        </Group>
        <Text size="sm" suppressHydrationWarning={guessed}>
          {sentence.filter(Boolean).map((part, i) => (
            <Fragment key={i}>
              {i > 0 && ' '}
              {part}
            </Fragment>
          ))}
        </Text>
      </Stack>
    </Paper>
  )
}
