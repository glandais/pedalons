import { useTranslation } from 'react-i18next'
import { ActionIcon, Tooltip } from '@mantine/core'
import { IconExternalLink, IconPencil } from '@tabler/icons-react'
import { paths } from '@/config/paths'

interface RouteQuickActionsProps {
  teamSlug: string
  routeSlug: string
  /** The backend's answer for this route; without it, no « Modifier ». */
  canEdit: boolean
  onEdit: () => void
  testId: string
}

/**
 * Beside a route chosen in a form (a ride's, a group's): open its page in a new tab, so the form
 * stays as it is, and edit it in a dialog over the form (docs/LEDGER_*.md WEB-238).
 */
export function RouteQuickActions({
  teamSlug,
  routeSlug,
  canEdit,
  onEdit,
  testId,
}: RouteQuickActionsProps) {
  const { t } = useTranslation()
  const view = t('rides.routeActions.view')
  const edit = t('rides.routeActions.edit')
  return (
    <>
      <Tooltip label={view}>
        <ActionIcon
          component="a"
          href={paths.route(teamSlug, routeSlug)}
          target="_blank"
          rel="noopener noreferrer"
          variant="subtle"
          color="gray"
          aria-label={view}
          data-testid={`${testId}-view`}
        >
          <IconExternalLink size={16} />
        </ActionIcon>
      </Tooltip>
      {canEdit && (
        <Tooltip label={edit}>
          <ActionIcon
            variant="subtle"
            color="gray"
            aria-label={edit}
            data-testid={`${testId}-edit`}
            onClick={onEdit}
          >
            <IconPencil size={16} />
          </ActionIcon>
        </Tooltip>
      )}
    </>
  )
}
