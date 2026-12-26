import { useTranslation } from 'react-i18next'
import { Button, Group } from '@mantine/core'
import { paths } from '@/config/paths'
import { PrefetchLink } from '../common/PrefetchLink'
import { StickyActions } from '../common/StickyActions'

interface TeamSettingsActionsProps {
  teamSlug: string
  pending: boolean
  disabled?: boolean
}

/** « Annuler » (back to the index, the leave guard asking if needed) and « Enregistrer ». */
export function TeamSettingsActions({ teamSlug, pending, disabled }: TeamSettingsActionsProps) {
  const { t } = useTranslation()
  return (
    <StickyActions in="page">
      <Group justify="flex-end">
        <Button variant="default" component={PrefetchLink} to={paths.teamSettings(teamSlug)}>
          {t('actions.cancelAction')}
        </Button>
        <Button type="submit" disabled={pending || disabled} loading={pending}>
          {pending ? t('status.saving') : t('actions.save')}
        </Button>
      </Group>
    </StickyActions>
  )
}
