import type { Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { IconChevronRight } from '@tabler/icons-react'
import { Badge, Box, Group, Stack, Text, Title, UnstyledButton } from '@mantine/core'
import { useUnits } from '@/hooks/useUnits'
import { BADGE_VARIANTS, CLIMB_CATEGORY_COLORS } from '@/lib/badgeColors.generated'
import type { ClimbRef } from '@/lib/climbSections'

interface ClimbListProps {
  refs: readonly ClimbRef[]
  /** The climb whose detail is open, 1-based. */
  open: number | null
  onOpen: (number: number) => void
  /** The section, for the page to bring into view when the detail closes. */
  sectionRef?: Ref<HTMLDivElement>
  /** Room the page's sticky bar takes, so the section is not scrolled under it. */
  scrollMarginTop?: string
}

/**
 * The climbs of a route, compact, on its page. Each row opens the climb's detail (ledger WEB-339):
 * a button, so the keyboard and assistive technology reach it.
 */
export function ClimbList({ refs, open, onOpen, sectionRef, scrollMarginTop }: ClimbListProps) {
  const { t } = useTranslation()
  const { elevation, formatDistance, config, grade } = useUnits()
  if (refs.length === 0) return null

  return (
    <Box ref={sectionRef} data-testid="route-climbs" style={{ scrollMarginTop }}>
      <Title order={2} size="h4" mb="sm">
        {t('routes.detail.climbs.title')} ({refs.length})
      </Title>
      <Stack gap="xs">
        {refs.map(({ climb, number }) => (
          <UnstyledButton
            key={number}
            data-testid="route-climb-row"
            data-climb={number}
            aria-current={number === open ? 'true' : undefined}
            onClick={() => onOpen(number)}
            py="xs"
            px="xs"
            style={{
              display: 'block',
              width: '100%',
              textAlign: 'left',
              borderBottom: '1px solid var(--mantine-color-default-border)',
              borderRadius: 'var(--mantine-radius-sm)',
              backgroundColor: number === open ? 'var(--mantine-color-default-hover)' : undefined,
            }}
          >
            <Group justify="space-between" wrap="nowrap" gap="xs">
              <Group justify="space-between" wrap="wrap" gap="xs" style={{ flex: 1 }}>
                <Group gap="xs">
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
                  <Text size="sm" fw={500}>
                    {/* docs/LEDGER_*.md API-10: the waypoint at the top, else « Montée N ». */}
                    {climb.name ?? t('routes.detail.climbs.unnamed', { number })}
                  </Text>
                  <Text size="sm" c="dimmed">
                    {t('routes.detail.climbs.distance', {
                      start: formatDistance(climb.startDistance),
                      end: formatDistance(climb.endDistance),
                      unit: config.distanceUnit,
                    })}
                  </Text>
                </Group>
                <Group>
                  <Text size="sm">
                    <Text span c="dimmed">
                      {t('routes.detail.climbs.gain')}:
                    </Text>{' '}
                    <Text span fw={500}>
                      {elevation(climb.elevationGain)}
                    </Text>
                  </Text>
                  <Text size="sm">
                    <Text span c="dimmed">
                      {t('routes.detail.climbs.avgGradient')}:
                    </Text>{' '}
                    <Text span fw={500}>
                      {grade(climb.averageGradient)}
                    </Text>
                  </Text>
                  <Text size="sm">
                    <Text span c="dimmed">
                      {t('routes.detail.climbs.maxGradient')}:
                    </Text>{' '}
                    <Text span fw={500}>
                      {grade(climb.maxGradient)}
                    </Text>
                  </Text>
                </Group>
              </Group>
              <IconChevronRight size={18} aria-hidden style={{ flexShrink: 0 }} />
            </Group>
          </UnstyledButton>
        ))}
      </Stack>
    </Box>
  )
}
