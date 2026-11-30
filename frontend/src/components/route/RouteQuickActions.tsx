import { useTranslation } from 'react-i18next'
import { ActionIcon, Tooltip } from '@mantine/core'
import { IconExternalLink, IconPencil, IconX } from '@tabler/icons-react'
import { paths } from '@/config/paths'

interface RouteQuickActionsProps {
  teamSlug: string
  routeSlug: string
  /** The backend's answer for this route; without it, no « Modifier ». */
  canEdit: boolean
  onEdit: () => void
  /** Takes the route off the form (the ride's, or a group's back to the ride's). */
  onRemove: () => void
  /** What removing does, as the button's name: « Retirer le parcours », « Rouler celui de la sortie ». */
  removeLabel: string
  testId: string
}

/**
 * On the card of a route chosen in a form (a ride's, a group's): open its page in a new tab, so the
 * form stays as it is, edit it in a dialog over the form (docs/LEDGER_*.md WEB-238), take it off the
 * form. The main « Changer de parcours » stays outside the card (docs/LEDGER_*.md WEB-240).
 */
export function RouteQuickActions({
  teamSlug,
  routeSlug,
  canEdit,
  onEdit,
  onRemove,
  removeLabel,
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
      <Tooltip label={removeLabel}>
        <ActionIcon
          variant="subtle"
          color="red"
          aria-label={removeLabel}
          data-testid={`${testId}-remove`}
          onClick={onRemove}
        >
          <IconX size={16} />
        </ActionIcon>
      </Tooltip>
    </>
  )
}
