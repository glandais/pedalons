import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { useForm } from '@mantine/form'
import { Group, Textarea, Button, ActionIcon, Stack, Loader } from '@mantine/core'
import { IconSend } from '@tabler/icons-react'
import {
  CreateRideCommentBody,
  createRideCommentBodyContentMax,
} from '@/api/zod/ride-comments/ride-comments.zod'
import { ApiClientError, isNetworkError } from '@/lib/apiError'

interface CommentFormValues {
  content: string
}

/**
 * What the generated schema refuses in the text as it is sent, that is trimmed. The five comment
 * endpoints take the same `CommentRequest`, so the ride's schema stands for all of them.
 */
function validateContent(content: string, t: TFunction): string | null {
  const result = CreateRideCommentBody.safeParse({ content: content.trim() })
  if (result.success) return null
  return result.error.issues.some((issue) => issue.code === 'too_big')
    ? t('comments.form.error.tooLong', { max: createRideCommentBodyContentMax })
    : t('comments.form.error.blank')
}

/**
 * Why a comment was not sent. A 401 gets the generic message: one that comes this far is most often
 * a token refresh that failed, not a session that ended (docs/LEDGER_*.md WEB-383).
 */
function sendErrorMessage(error: unknown, t: TFunction): string {
  if (isNetworkError(error)) return t('comments.form.error.network')
  const generic = t('comments.form.error.generic')
  if (error instanceof ApiClientError && error.status < 500) {
    return t(`errors.api.${error.error.code}`, {
      ...error.error.errorDetails,
      defaultValue: generic,
    })
  }
  return generic
}

interface CommentFormProps {
  /** Resolves once the comment is saved: the field keeps its text until then, and if it rejects. */
  onSubmit: (content: string) => Promise<unknown>
  onCancel?: () => void
  isLoading: boolean
  placeholder?: string
  autoFocus?: boolean
}

export function CommentForm({
  onSubmit,
  onCancel,
  isLoading,
  placeholder,
  autoFocus = false,
}: CommentFormProps) {
  const { t } = useTranslation()

  const form = useForm<CommentFormValues>({
    validate: { content: (content) => validateContent(content, t) },
    initialValues: { content: '' },
    validateInputOnChange: true,
  })

  const handleSubmit = async (values: CommentFormValues) => {
    try {
      await onSubmit(values.content.trim())
    } catch (error) {
      form.setFieldError('content', sendErrorMessage(error, t))
      return
    }
    form.reset()
  }

  return (
    <form onSubmit={form.onSubmit(handleSubmit)}>
      <Group gap="xs" align="flex-start">
        <Textarea
          {...form.getInputProps('content')}
          placeholder={placeholder || t('comments.form.placeholder')}
          autoFocus={autoFocus}
          rows={2}
          autosize
          disabled={isLoading}
          style={{ flex: 1 }}
        />
        <Stack gap={4}>
          <ActionIcon
            type="submit"
            disabled={isLoading || !form.isValid()}
            size="lg"
            variant="filled"
            aria-label={t('comments.form.submit')}
          >
            {isLoading ? <Loader size="sm" color="white" /> : <IconSend size={18} />}
          </ActionIcon>
          {onCancel && (
            <Button variant="subtle" size="xs" onClick={onCancel} disabled={isLoading}>
              {t('actions.cancelAction')}
            </Button>
          )}
        </Stack>
      </Group>
    </form>
  )
}
