import { useTranslation } from 'react-i18next'
import { Button } from '@mantine/core'
import type { RideGroupDto } from '@/api/dto'
import type { GroupAction } from '@/pages/ride/rideGroupData'
import { groupTitle } from '@/utils/groupTitle'

/**
 * The filled control beside a group's name, as `groupAction` decides (the server's rules at join):
 * « Rejoindre », or « Complet » disabled in its place — also to a reader registered in another group
 * (docs/LEDGER_*.md WEB-167, R6). Never « Quitter »: the reader's own group says « J'y vais » and
 * takes its red « Quitter le groupe » link at the foot (`LeaveGroupLink`).
 */
export function GroupJoinActions({
  action,
  group,
  membership,
  size,
  fullWidth,
  canSwitch = false,
}: {
  action: GroupAction
  group: RideGroupDto
  membership: {
    join: (groupId: string) => void
    switchTo?: (groupId: string) => void
    isPending: boolean
  }
  size?: 'xs' | 'sm'
  /** The stuck bar of a phone (WEB-310): the button takes its width. */
  fullWidth?: boolean
  /**
   * A member registered in another group may move to this one (`canSwitchTo`): « Changer pour »,
   * as on the ride's group card (API-171, WEB-188).
   */
  canSwitch?: boolean
}) {
  const { t } = useTranslation()
  // A long « Changer pour {groupe} » wraps instead of being cut: a Button's label is `nowrap` and clipped
  const wrapping = {
    root: { height: 'auto', paddingBlock: 6 },
    label: { whiteSpace: 'normal' as const, textAlign: 'center' as const },
  }
  if (canSwitch && membership.switchTo) {
    const switchTo = membership.switchTo
    return (
      <Button
        size={size}
        fullWidth={fullWidth}
        styles={wrapping}
        onClick={() => switchTo(group.id)}
        disabled={membership.isPending}
      >
        {t('rides.detail.groups.switchTo', { group: groupTitle(group.name, t) })}
      </Button>
    )
  }
  if (action === 'join') {
    return (
      <Button
        size={size}
        fullWidth={fullWidth}
        styles={wrapping}
        onClick={() => membership.join(group.id)}
        disabled={membership.isPending}
      >
        {t('rides.detail.groups.join')}
      </Button>
    )
  }
  if (action === 'full') {
    return (
      <Button size={size} variant="default" disabled data-testid="group-full">
        {t('rides.detail.groups.full')}
      </Button>
    )
  }
  return null
}
