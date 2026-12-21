import { useTranslation } from 'react-i18next'
import { IconChevronRight } from '@tabler/icons-react'
import { Box, Group, Text, UnstyledButton } from '@mantine/core'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { useUnits } from '@/hooks/useUnits'
import type { ClimbRef } from '@/lib/climbSections'
import { withKeptScroll } from '@/lib/reveal'
import { ClimbCategoryBadge } from './ClimbCategoryBadge'
import classes from './ClimbLinkList.module.css'
import { useClimbLabel } from '@/hooks/useClimbLabel'

interface ClimbLinkListProps {
  /** `climbRefs(route.tracks)`: the numbering the child's page and its URL use. */
  refs: readonly ClimbRef[]
  /** The address of the child (group, stage) opened on that climb (`?montee=N`). */
  to: (number: number) => string
  /** The group or stage the link opens, for the tests' data attributes. */
  childId: string
}

/**
 * A route's climbs as links, in route order: a column of a ride's « Tous », a card of a trip's
 * (ledger WEB-340). A push, never a replace — « Tous » is no child's address — so Back returns to it.
 * `climbOrigin: 'list'` has the detail take the focus on arrival and « ← Montées » return to the list.
 */
export function ClimbLinkList({ refs, to, childId }: ClimbLinkListProps) {
  const { t } = useTranslation()
  const climbLabel = useClimbLabel()
  const { distance, elevation, grade } = useUnits()
  return (
    <Box component="ol" className={classes.list}>
      {refs.map(({ climb, number, offset }) => (
        <li key={number}>
          <UnstyledButton
            component={PrefetchLink}
            to={to(number)}
            state={withKeptScroll({ climbOrigin: 'list' })}
            className={classes.link}
            data-testid="child-climb-link"
            data-climb={number}
            data-child={childId}
          >
            <Box style={{ flex: 1, minWidth: 0 }}>
              <Group gap="xs" wrap="nowrap">
                {climb.category && <ClimbCategoryBadge category={climb.category} short />}
                <Text size="sm" fw={600}>
                  {climbLabel(climb, number)}
                </Text>
              </Group>
              <Text size="sm" c="dimmed">
                {t('publication.climbs.at', {
                  km: distance(climb.startDistance + offset),
                  length: distance(climb.endDistance - climb.startDistance),
                  gain: elevation(climb.elevationGain),
                  grade: grade(climb.averageGradient),
                })}
              </Text>
            </Box>
            <IconChevronRight size={16} aria-hidden style={{ flexShrink: 0 }} />
          </UnstyledButton>
        </li>
      ))}
    </Box>
  )
}
