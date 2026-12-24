import { useTranslation } from 'react-i18next'
import { Modal, Button, Group, Text, Stack } from '@mantine/core'

interface ConfirmDialogProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  /** Text, or rich content such as a `<Trans>` — never a string holding markup, shown verbatim. */
  message: React.ReactNode
  confirmText?: string
  cancelText?: string
  /** A third button, between the two: another way out, run without a further confirmation. */
  alternative?: { text: string; onClick: () => void }
  variant?: 'danger' | 'warning' | 'info'
  isLoading?: boolean
  /** Keeps the confirmation from being given — while it is still being worked out, or refused. */
  confirmDisabled?: boolean
  /** Above a modal that sits higher than Mantine's default (a full-screen planner). */
  zIndex?: number
  /** For tests: on the content, with `-confirm` and `-cancel` on its buttons. */
  testId?: string
}

const variantColors: Record<'danger' | 'warning' | 'info', string> = {
  danger: 'danger',
  warning: 'warning',
  info: 'primary',
}

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText,
  cancelText,
  alternative,
  variant = 'warning',
  isLoading = false,
  confirmDisabled = false,
  zIndex,
  testId,
}: ConfirmDialogProps) {
  const { t } = useTranslation()

  return (
    <Modal
      closeButtonProps={{ 'aria-label': t('aria.closeDialog') }}
      opened={isOpen}
      onClose={onClose}
      title={title}
      centered
      zIndex={zIndex}
    >
      <Stack data-testid={testId}>
        {/* A div, not a <p>: a rich message may hold blocks (a list, an alert). */}
        <Text c="dimmed" component="div">
          {message}
        </Text>
        <Group justify="flex-end" mt="md">
          <Button
            variant="default"
            onClick={onClose}
            disabled={isLoading}
            data-testid={testId && `${testId}-cancel`}
          >
            {cancelText || t('actions.cancelAction')}
          </Button>
          {alternative && (
            <Button
              variant="light"
              color="warning"
              onClick={alternative.onClick}
              disabled={isLoading}
              data-testid={testId && `${testId}-alternative`}
            >
              {alternative.text}
            </Button>
          )}
          <Button
            color={variantColors[variant]}
            onClick={onConfirm}
            loading={isLoading}
            disabled={confirmDisabled}
            data-testid={testId && `${testId}-confirm`}
          >
            {confirmText || t('buttons.confirm')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}
