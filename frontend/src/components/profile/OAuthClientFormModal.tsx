import { StickyActions } from '@/components/common/StickyActions'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import { useForm } from '@mantine/form'
import { ActionIcon, Alert, Button, Group, Modal, Stack, Text, TextInput } from '@mantine/core'
import { IconPlus, IconTrash } from '@tabler/icons-react'
import {
  getListMyOAuthClientsQueryKey,
  useCreateMyOAuthClient,
  useUpdateMyOAuthClient,
} from '@/api/endpoints/oauth-applications/oauth-applications'
import { ErrorCode } from '@/api/dto'
import type { OAuthClientDto } from '@/api/dto'
import { apiErrorCode } from '@/lib/apiError'
import { normalizeRedirectUri } from '@/lib/oauthRedirectUris'

interface OAuthClientFormModalProps {
  /** The application to edit; null declares a new one. */
  client: OAuthClientDto | null
  opened: boolean
  onClose: () => void
  maxRedirectUris: number
  maxClients: number
}

interface FormValues {
  name: string
  uris: string[]
}

/**
 * Declares or edits an application (docs/LEDGER_*.md API-201, WEB-316). The checks here are
 * indicative (`normalizeRedirectUri`): the server decides, and its refusals are told in place —
 * the calls are `skipErrorToast`, none of the `OAUTH_*` codes is left to the generic toast.
 */
export function OAuthClientFormModal({
  client,
  opened,
  onClose,
  maxRedirectUris,
  maxClients,
}: OAuthClientFormModalProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [formError, setFormError] = useState<string | null>(null)

  const form = useForm<FormValues>({
    initialValues: {
      name: client?.name ?? '',
      uris: client?.redirectUris.length ? client.redirectUris : [''],
    },
    validate: {
      name: (value) => (value.trim() ? null : t('profile.applications.form.nameInvalid')),
      uris: (values) => {
        const seen = new Set<string>()
        for (const value of values) {
          const normalized = normalizeRedirectUri(value)
          if (!normalized) return t('profile.applications.form.uriInvalid')
          if (seen.has(normalized.uri)) return t('profile.applications.form.uriDuplicate')
          seen.add(normalized.uri)
        }
        return null
      },
    },
  })

  const done = (
    messageKey:
      'profile.applications.notifications.created' | 'profile.applications.notifications.updated'
  ) => {
    void queryClient.invalidateQueries({ queryKey: getListMyOAuthClientsQueryKey() })
    notifications.show({ message: t(messageKey), color: 'green' })
    onClose()
  }

  const fail = (error: unknown) => {
    const code = apiErrorCode(error)
    if (code === ErrorCode.OAUTH_REDIRECT_URI_INVALID) {
      form.setFieldError('uris', t('profile.applications.form.serverRefused'))
    } else if (
      code === ErrorCode.OAUTH_CLIENT_NAME_INVALID ||
      code === ErrorCode.CONTENT_REJECTED
    ) {
      form.setFieldError('name', t('profile.applications.form.nameInvalid'))
    } else if (code === ErrorCode.OAUTH_CLIENT_LIMIT_REACHED) {
      setFormError(t('profile.applications.limitReached', { max: maxClients }))
    } else {
      notifications.show({ message: t('profile.applications.notifications.failed'), color: 'red' })
    }
  }

  const create = useCreateMyOAuthClient({
    mutation: {
      onSuccess: () => done('profile.applications.notifications.created'),
      onError: fail,
    },
    request: { skipErrorToast: true },
  })
  const update = useUpdateMyOAuthClient({
    mutation: {
      onSuccess: () => done('profile.applications.notifications.updated'),
      onError: fail,
    },
    request: { skipErrorToast: true },
  })

  const submit = form.onSubmit((values) => {
    setFormError(null)
    const data = { name: values.name.trim(), redirectUris: values.uris.map((u) => u.trim()) }
    if (client) update.mutate({ oauthClientId: client.id, data })
    else create.mutate({ data })
  })

  const pending = create.isPending || update.isPending

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      centered
      size="lg"
      closeButtonProps={{ 'aria-label': t('aria.closeDialog') }}
      title={t(
        client ? 'profile.applications.form.editTitle' : 'profile.applications.form.createTitle'
      )}
    >
      <form onSubmit={submit} data-testid="oauth-client-form">
        <Stack>
          {client && (
            <Alert color="orange" variant="light" data-testid="oauth-client-edit-warning">
              {t('profile.applications.form.editWarning')}
            </Alert>
          )}
          {formError && (
            <Alert color="red" data-testid="oauth-client-limit">
              {formError}
            </Alert>
          )}
          <TextInput
            label={t('profile.applications.form.name')}
            description={t('profile.applications.form.nameHint')}
            maxLength={60}
            required
            data-autofocus
            {...form.getInputProps('name')}
          />
          <Stack gap="xs">
            <Text size="sm" fw={500}>
              {t('profile.applications.form.uris')}
            </Text>
            <Text size="xs" c="dimmed">
              {t('profile.applications.form.urisHint')}
            </Text>
            <Text size="xs" c="dimmed">
              {t('profile.applications.form.scopeHint')}
            </Text>
            {form.values.uris.map((_, index) => (
              <Group key={index} gap="xs" wrap="nowrap" align="flex-start">
                <TextInput
                  style={{ flex: 1 }}
                  aria-label={t('profile.applications.form.uri', { n: index + 1 })}
                  placeholder="https://"
                  {...form.getInputProps(`uris.${index}`)}
                  error={undefined}
                  onChange={(event) => {
                    form.setFieldValue(`uris.${index}`, event.currentTarget.value)
                    form.clearFieldError('uris')
                  }}
                />
                <ActionIcon
                  variant="subtle"
                  color="danger"
                  size="lg"
                  disabled={form.values.uris.length <= 1}
                  aria-label={t('profile.applications.form.removeUri')}
                  onClick={() => form.removeListItem('uris', index)}
                >
                  <IconTrash size={16} />
                </ActionIcon>
              </Group>
            ))}
            {form.errors.uris && (
              <Text size="sm" c="red" role="alert">
                {form.errors.uris}
              </Text>
            )}
            <Group>
              <Button
                variant="subtle"
                leftSection={<IconPlus size={16} />}
                disabled={form.values.uris.length >= maxRedirectUris}
                onClick={() => form.insertListItem('uris', '')}
              >
                {t('profile.applications.form.addUri')}
              </Button>
            </Group>
          </Stack>
          <StickyActions in="modal">
            <Group justify="flex-end">
              <Button variant="default" onClick={onClose}>
                {t('profile.applications.form.cancel')}
              </Button>
              <Button type="submit" loading={pending}>
                {t('profile.applications.form.save')}
              </Button>
            </Group>
          </StickyActions>
        </Stack>
      </form>
    </Modal>
  )
}
