import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Box, Center, Divider, Group, Paper, SimpleGrid, Stack, Text, Title } from '@mantine/core'
import { IconCircleDot, IconMap, IconMinus, IconPlus, IconSelector } from '@tabler/icons-react'
import { useUnits } from '@/hooks/useUnits'
import { MapToneProvider, multiTrackStroke, useMapPalette } from '@/lib/mapPalette'
import { useResolvedColorScheme } from '@/hooks/useResolvedColorScheme'
import { TraceSwatch } from '@/components/map/TraceSwatch'
import { RouteGeneratorType } from '@/api/dto'
import { GENERATOR_MAX_KM, GENERATOR_MIN_KM } from '@/lib/generatorLimits'
import { DemoButton } from './DemoButton'
import { FakeSegments, FakeSlider } from './FakeControls'
import { DemoMap } from './DemoMap'
import { DEMO_PROPOSALS } from './demoMapData'
import type { DemoRoute } from './demoMapTypes'
import { DEMO_GENERATOR } from './demoScenario'

/** The compass cells in the real picker's order, the centre one being the « any direction » dot. */
const COMPASS = ['NW', 'N', 'NE', 'W', null, 'E', 'SW', 'S', 'SE'] as const

/** A labelled setting, as on the real panel. */
function Setting({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Stack gap={4}>
      <Text size="sm" fw={500}>
        {label}
      </Text>
      {children}
    </Stack>
  )
}

/** The real `GeneratedRouteCard`, drawn: the trace's colour, the figures, the way into the editor. */
function ProposalCard({
  proposal,
  index,
  selected,
}: {
  proposal: DemoRoute
  index: number
  selected: boolean
}) {
  const { t } = useTranslation()
  const { distance, elevation, percent } = useUnits()
  const { color, dashed } = multiTrackStroke(useMapPalette(), index)
  // As the real card: unpaved is worth saying where it is a choice, and from 1 % on a road ride.
  const showUnpaved =
    proposal.unpavedShare >= 0.01 || DEMO_GENERATOR.type !== RouteGeneratorType.ROAD

  return (
    <Paper
      withBorder
      radius="md"
      p="sm"
      style={
        selected
          ? { borderColor: 'var(--mantine-primary-color-filled)', borderWidth: 2 }
          : undefined
      }
    >
      <Stack gap={4}>
        <Group justify="space-between" wrap="nowrap" gap="xs">
          <Group gap="xs" wrap="nowrap">
            <TraceSwatch variant="bar" size={20} color={color} dashed={dashed} />
            <Text fw={600}>{t('routeGenerator.card.title', { index: index + 1 })}</Text>
          </Group>
          <Text fw={600}>{distance(proposal.distanceM)}</Text>
        </Group>
        <Text size="sm">
          {t('routeGenerator.card.ascent', { ascent: elevation(proposal.ascentM) })}
        </Text>
        <Text size="sm" c="dimmed">
          {t('routeGenerator.card.teamShare', { share: percent(proposal.teamShare * 100) })}
        </Text>
        {showUnpaved && (
          <Text size="sm" c="dimmed">
            {t('routeGenerator.card.unpaved', { share: percent(proposal.unpavedShare * 100) })}
          </Text>
        )}
        <Group justify="flex-end" mt={4}>
          <DemoButton variant="light" size="compact-md">
            {t('routeGenerator.card.open')}
          </DemoButton>
        </Group>
      </Stack>
    </Paper>
  )
}

/**
 * The route generator in miniature, drawn inertly after the real panel: the settings (boxes, never
 * inputs), the two proposal cards and the map with both loops. Fictional demo content; the figures
 * go through `useUnits` like the real cards.
 */
export function GeneratorVisual() {
  const tone = useResolvedColorScheme()
  return (
    <MapToneProvider tone={tone}>
      <GeneratorPanel />
    </MapToneProvider>
  )
}

function GeneratorPanel() {
  const { t } = useTranslation()
  const { distance } = useUnits()

  return (
    <Paper
      aria-hidden
      withBorder
      radius="xl"
      shadow="md"
      style={{ overflow: 'hidden', display: 'flex', flexWrap: 'wrap' }}
    >
      <Stack gap="md" p="md" style={{ flex: '1 1 300px', minWidth: 0 }}>
        <Title order={3} size="h4">
          {t('routeGenerator.title')}
        </Title>
        <Setting label={t('routeGenerator.start.label')}>
          <Group
            justify="space-between"
            wrap="nowrap"
            px="sm"
            h={34}
            bg="var(--mantine-color-default)"
            style={{
              border: '1px solid var(--mantine-color-default-border)',
              borderRadius: 'var(--mantine-radius-md)',
            }}
          >
            <Text size="sm" truncate>
              {t('features.demo.generator.startValue')}
            </Text>
            <IconSelector size={16} color="var(--mantine-color-dimmed)" />
          </Group>
          <Group gap="xs">
            <DemoButton variant="subtle" size="compact-sm">
              {t('routeGenerator.start.pick')}
            </DemoButton>
          </Group>
        </Setting>
        {/* Not on a phone: the drawing stays short there (docs/LEDGER_*.md WEB-381). */}
        <Box visibleFrom="sm">
          <Setting label={t('routeGenerator.end.label')}>
            <FakeSegments
              items={[t('routeGenerator.end.loop'), t('routeGenerator.end.elsewhere')]}
              active={0}
            />
          </Setting>
        </Box>
        <Box visibleFrom="sm">
          <Setting label={t('routeGenerator.bearing.label')}>
            <SimpleGrid cols={3} spacing={4} maw={180}>
              {COMPASS.map((point, i) =>
                point ? (
                  <DemoButton key={point} variant="default" size="compact-sm">
                    {t(`rides.weather.compass.${point}`)}
                  </DemoButton>
                ) : (
                  <DemoButton key={i} variant="filled" size="compact-sm">
                    <IconCircleDot size={14} />
                  </DemoButton>
                )
              )}
            </SimpleGrid>
          </Setting>
        </Box>
        <Stack gap={4}>
          <Group justify="space-between" wrap="nowrap" gap="xs">
            <Text size="sm" fw={500}>
              {t('routeGenerator.distance.label')}
            </Text>
            <Text size="sm">{distance(DEMO_GENERATOR.distanceKm * 1000)}</Text>
          </Group>
          <FakeSlider
            percent={Math.round(
              ((DEMO_GENERATOR.distanceKm - GENERATOR_MIN_KM) /
                (GENERATOR_MAX_KM - GENERATOR_MIN_KM)) *
                100
            )}
          />
        </Stack>
        <Setting label={t('routeGenerator.discovery.label')}>
          <FakeSlider percent={25} marks={5} />
          <Group justify="space-between" mt={8} wrap="nowrap" gap="xs">
            <Text size="xs" c="dimmed">
              {t('routeGenerator.discovery.low')}
            </Text>
            <Text size="xs" c="dimmed">
              {t('routeGenerator.discovery.high')}
            </Text>
          </Group>
        </Setting>
        <Box visibleFrom="sm">
          <Setting label={t('routeGenerator.type.label')}>
            <FakeSegments
              items={[
                t('routes.surfaceType.ROAD'),
                t('routes.surfaceType.GRAVEL'),
                t('routes.surfaceType.MTB'),
              ]}
              active={0}
            />
          </Setting>
        </Box>
        <DemoButton size="md" fullWidth>
          {t('routeGenerator.generate')}
        </DemoButton>
        <Stack gap="sm" mt={4}>
          {DEMO_PROPOSALS.slice(0, 2).map((proposal, index) => (
            <Box key={index} visibleFrom={index > 0 ? 'sm' : undefined}>
              <ProposalCard proposal={proposal} index={index} selected={index === 0} />
            </Box>
          ))}
        </Stack>
      </Stack>
      <Stack
        gap={0}
        bg="var(--mantine-color-default-hover)"
        style={{
          flex: '999 1 480px',
          minWidth: 0,
          borderLeft: '1px solid var(--mantine-color-default-border)',
        }}
      >
        <Box pos="relative" mih={380} style={{ flex: '1 1 auto' }}>
          <DemoMap scene="generator" />
          <Group
            px="sm"
            w={210}
            h={32}
            pos="absolute"
            left={12}
            top={12}
            bg="var(--mantine-color-body)"
            style={{
              zIndex: 1,
              border: '1px solid var(--mantine-color-default-border)',
              borderRadius: 'var(--mantine-radius-md)',
            }}
          >
            <Text size="xs" c="dimmed">
              {t('map.search.placeholder')}
            </Text>
          </Group>
          <Paper
            withBorder
            radius="md"
            pos="absolute"
            left={12}
            top={56}
            w={28}
            style={{ zIndex: 1 }}
          >
            <Center h={28}>
              <IconPlus size={14} />
            </Center>
            <Divider />
            <Center h={28}>
              <IconMinus size={14} />
            </Center>
          </Paper>
          <Paper
            withBorder
            radius="md"
            pos="absolute"
            right={12}
            top={12}
            w={32}
            h={32}
            style={{ zIndex: 1 }}
          >
            <Center h="100%">
              <IconMap size={16} />
            </Center>
          </Paper>
        </Box>
      </Stack>
    </Paper>
  )
}
