import { useTranslation } from 'react-i18next'
import { Anchor, Button, Group, Modal, Stack, Text } from '@mantine/core'
import type { PlannerQuotaDetails } from '@/api/dto'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { paths } from '@/config/paths'
import { plannerQuotaSentences, type PlannerQuotaCopyInput } from '@/lib/plannerQuota'

interface PlannerQuotaMessageProps extends PlannerQuotaCopyInput {
  /** Help text of a disabled entry point: small and dimmed. The dialog's text is plain. */
  help?: boolean
}

/**
 * Why drawing on the map is closed for the month (plan BILL-10 §3.3), from `plannerQuotaSentences`:
 * the reason the limit applies, the GPX import that stays, the day the count starts again, and how
 * the limit is lifted. Shared by the dialog of a refusal and the help text of a disabled entry point.
 */
export function PlannerQuotaMessage({ help = false, ...copy }: PlannerQuotaMessageProps) {
  const { t, i18n } = useTranslation()
  const size = help ? 'xs' : 'sm'
  const c = help ? 'dimmed' : undefined
  return (
    <Stack gap={4} data-testid="planner-quota-message">
      {plannerQuotaSentences(t, i18n.language, copy).map((sentence) => (
        <Text key={sentence} size={size} c={c}>
          {sentence}
        </Text>
      ))}
    </Stack>
  )
}

interface PlannerQuotaModalProps {
  /** The refusal to explain; null keeps the dialog closed. */
  refusal: PlannerQuotaDetails | null
  /**
   * The reader administers the team a TEAM refusal names: the dialog links to the support page,
   * where lifting the limit is explained (docs/LEDGER_*.md WEB-227). Never for a PERSONAL refusal,
   * which joining a team on the Unlimited plan lifts.
   */
  canContact?: boolean
  onClose: () => void
}

/**
 * The blocking dialog of a PLANNER_QUOTA_REACHED refusal, whatever call met it: a save of a team
 * route, of a GPX preview, a promotion, or a route calculation. The quota was spent in the meantime
 * (another member saved, another tab): the entry points only close it when it is already spent on
 * loading. A local Mantine Modal: the app has no ModalsProvider.
 */
export function PlannerQuotaModal({
  refusal,
  canContact = false,
  onClose,
}: PlannerQuotaModalProps) {
  const { t } = useTranslation()
  return (
    <Modal
      opened={!!refusal}
      onClose={onClose}
      title={t('planner.quota.title')}
      closeButtonProps={{ 'aria-label': t('aria.closeDialog') }}
      // Above the planner's fullscreen editor, which a route calculation is refused from
      zIndex={400}
    >
      {refusal && (
        <Stack data-testid="planner-quota-modal">
          <PlannerQuotaMessage
            scope={refusal.scope}
            limit={refusal.limit}
            resetsOn={refusal.resetsOn}
            teamName={refusal.teamName}
          />
          <Group justify="flex-end">
            {canContact && refusal.scope === 'TEAM' && (
              <Anchor component={PrefetchLink} to={paths.support()} size="sm" onClick={onClose}>
                {t('planner.quota.contact')}
              </Anchor>
            )}
            <Button onClick={onClose}>{t('actions.close')}</Button>
          </Group>
        </Stack>
      )}
    </Modal>
  )
}
