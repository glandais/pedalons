import type { ReactNode } from 'react'
import { Box, Group, Paper, Stack, Text, Title } from '@mantine/core'
import { TraceSwatch } from '@/components/map/TraceSwatch'
import type { TrackStroke } from '@/lib/routeColors'

export interface ChildPanelProps {
  /** Its title, an h2: a group's `groupTitle`, a stage's name. */
  title: string
  /** Above the title, in small capitals: a solo ride's « Groupe », a stage's « Étape 2 sur 3 ». */
  eyebrow?: string
  /** The stroke of its trace on the page's map; none: no swatch. */
  stroke?: TrackStroke
  /** The swatch's test id: `group-track-color` (the ride's e2e read it). */
  strokeTestId?: string
  /** After the title: a group's practice and « Vous participez », a stage's « J'y vais ». */
  badges?: ReactNode
  /** On the right of the head, first: the child's « GPS » (docs/LEDGER_*.md WEB-286). */
  gps?: ReactNode
  /** On the right, after `gps`: a group's join actions. The right-hand group is drawn only with one of the two. */
  actions?: ReactNode
  /** Framed in the primary colour: the reader's group. */
  emphasized?: boolean
  testId: string
  /** Under the head, in the same `Stack gap="sm"`: places, leader, notes, errors. */
  children?: ReactNode
}

/**
 * The head of the child a publication's page has chosen in its bar, and what hangs under it
 * (docs/LEDGER_*.md WEB-329, WEB-328): a ride's group (WEB-310, WEB-79) or a trip's stage. Cut out of
 * `RideGroupPanel` node for node, so the ride's DOM did not change: eyebrow, trace swatch, title and
 * badges on the left; « GPS » and the actions on the right, which wrap only when there is a « GPS »;
 * then the children in the same stack.
 *
 * A Paper but not a `<section>`, like a group card: the e2e `groupCard()` finds it the same way.
 */
export function ChildPanel({
  title,
  eyebrow,
  stroke,
  strokeTestId,
  badges,
  gps,
  actions,
  emphasized,
  testId,
  children,
}: ChildPanelProps) {
  return (
    <Paper
      withBorder
      p="md"
      data-testid={testId}
      style={
        emphasized
          ? {
              borderColor: 'var(--mantine-primary-color-filled)',
              boxShadow: '0 0 0 1px var(--mantine-primary-color-filled)',
            }
          : undefined
      }
    >
      <Stack gap="sm">
        <Group justify="space-between" wrap={gps ? 'wrap' : 'nowrap'} align="flex-start" gap="sm">
          <Stack gap={0} style={{ minWidth: 0 }}>
            {eyebrow && (
              <Text size="xs" tt="uppercase" fw={600} c="dimmed">
                {eyebrow}
              </Text>
            )}
            <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
              {stroke && (
                <Box component="span" data-testid={strokeTestId} style={{ display: 'inline-flex' }}>
                  <TraceSwatch
                    variant="bar"
                    size={20}
                    color={stroke.color}
                    dashed={stroke.dashed}
                  />
                </Box>
              )}
              <Title order={2} size="h4" style={{ minWidth: 0 }} lineClamp={1}>
                {title}
              </Title>
              {badges}
            </Group>
          </Stack>
          {(gps || actions) && (
            <Group gap="xs" wrap="wrap" style={{ minWidth: 0, maxWidth: '100%' }}>
              {gps}
              {actions}
            </Group>
          )}
        </Group>

        {children}
      </Stack>
    </Paper>
  )
}
