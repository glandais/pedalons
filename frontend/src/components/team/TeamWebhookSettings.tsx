import { useEffect, useId, useState } from 'react'
import type { UseMutationResult, UseQueryResult, QueryKey } from '@tanstack/react-query'
import { invalidateTeamDashboard } from '@/lib/teamDashboardCache'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import {
  Alert,
  Badge,
  Box,
  Button,
  Center,
  Group,
  Loader,
  Select,
  Stack,
  Switch,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { IconCheck, IconSend, IconTrash, IconX } from '@tabler/icons-react'
import {
  useGetTeamWebhook,
  useSaveTeamWebhook,
  useDeleteTeamWebhook,
  useTestTeamWebhook,
  getGetTeamWebhookQueryKey,
  useGetTeamCommentWebhook,
  useSaveTeamCommentWebhook,
  useDeleteTeamCommentWebhook,
  useTestTeamCommentWebhook,
  getGetTeamCommentWebhookQueryKey,
} from '@/api/endpoints/team-webhook/team-webhook'
import { NotificationDeliveryStatus, TeamWebhookKind } from '@/api/dto'
import type { TeamWebhookDto, TeamWebhookRequest, TeamWebhookTestDto } from '@/api/dto'
import { languageNames, supportedLanguages, type SupportedLanguage } from '@/i18n'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { QueryStateBoundary } from '@/components/common/QueryStateBoundary'
import { LIST_REQUEST, readState } from '@/lib/listQuery'
import { FormattedDateTime } from '@/components/common/FormattedDate'

/** Mantine palette name per delivery outcome — `success`/`danger` as docs/BRANDING.md uses them. */
const STATUS_COLORS: Record<NotificationDeliveryStatus, string> = {
  [NotificationDeliveryStatus.PENDING]: 'gray',
  [NotificationDeliveryStatus.SENDING]: 'gray',
  [NotificationDeliveryStatus.SENT]: 'success',
  [NotificationDeliveryStatus.SKIPPED]: 'gray',
  [NotificationDeliveryStatus.FAILED]: 'danger',
}

/**
 * `SENDING` is a delivery's state while a worker holds it, never a webhook's last outcome: it has no
 * label (docs/LEDGER_*.md WEB-348).
 */
function shownStatus(status: NotificationDeliveryStatus) {
  return status === NotificationDeliveryStatus.SENDING ? NotificationDeliveryStatus.PENDING : status
}

function isSupportedLanguage(value: string | null | undefined): value is SupportedLanguage {
  return supportedLanguages.includes(value as SupportedLanguage)
}

interface TeamWebhookSettingsProps {
  teamSlug: string
  /** True while the form holds something not saved yet. */
  onDirtyChange?: (dirty: boolean) => void
}

/**
 * The team's outgoing webhook (`/api/teams/{teamSlug}/webhook`, team admins only): the team's
 * announcements posted to Slack, Discord or any https endpoint — see
 * `docs/plans/archive/2026-09-18-notifications.md` §12.
 *
 * **The URL is a secret** (a Slack or Discord webhook URL is enough to post to the channel): the API
 * only ever returns it masked, so the input starts empty, shows the masked URL as its placeholder,
 * and an empty input on save keeps the current URL — the request simply omits it.
 */
export function TeamWebhookSettings({ teamSlug, onDirtyChange }: TeamWebhookSettingsProps) {
  const query = useGetTeamWebhook(teamSlug, { request: LIST_REQUEST })
  const api: WebhookApi = {
    save: useSaveTeamWebhook(),
    remove: useDeleteTeamWebhook(),
    test: useTestTeamWebhook(),
    queryKey: getGetTeamWebhookQueryKey(teamSlug),
  }
  return (
    <WebhookSection
      purpose="announcements"
      teamSlug={teamSlug}
      query={query}
      api={api}
      onDirtyChange={onDirtyChange}
    />
  )
}

/**
 * The team's optional second webhook, for the comments on its rides and trips
 * (`/api/teams/{teamSlug}/webhook/comments`, ledger NOTIF-23). Same rules as the announcements'
 * one, and the message never names whoever wrote the comment.
 */
export function TeamCommentWebhookSettings({ teamSlug, onDirtyChange }: TeamWebhookSettingsProps) {
  const query = useGetTeamCommentWebhook(teamSlug, { request: LIST_REQUEST })
  const api: WebhookApi = {
    save: useSaveTeamCommentWebhook(),
    remove: useDeleteTeamCommentWebhook(),
    test: useTestTeamCommentWebhook(),
    queryKey: getGetTeamCommentWebhookQueryKey(teamSlug),
  }
  return (
    <WebhookSection
      purpose="comments"
      teamSlug={teamSlug}
      query={query}
      api={api}
      onDirtyChange={onDirtyChange}
    />
  )
}

type WebhookPurpose = 'announcements' | 'comments'

interface WebhookApi {
  save: UseMutationResult<TeamWebhookDto, unknown, { teamSlug: string; data: TeamWebhookRequest }>
  remove: UseMutationResult<void, unknown, { teamSlug: string }>
  test: UseMutationResult<TeamWebhookTestDto, unknown, { teamSlug: string }>
  queryKey: QueryKey
}

interface WebhookSectionProps {
  purpose: WebhookPurpose
  teamSlug: string
  query: Pick<
    UseQueryResult<TeamWebhookDto, Error>,
    'data' | 'isPending' | 'isPaused' | 'isError' | 'error' | 'refetch'
  >
  api: WebhookApi
  onDirtyChange?: (dirty: boolean) => void
}

function WebhookSection({ purpose, teamSlug, query, api, onDirtyChange }: WebhookSectionProps) {
  const { t } = useTranslation()
  const titleId = useId()
  const comments = purpose === 'comments'
  const webhook = query.data
  // Only with nothing to show: a failed refresh keeps the form and what is typed in it.
  const state = readState(query)

  return (
    // A named region: both blocks share their field labels, the title tells them apart.
    <Box component="section" aria-labelledby={titleId} mt="xl">
      <Title order={3} size="h4" id={titleId}>
        {comments ? t('teams.settings.commentWebhook.title') : t('teams.settings.webhook.title')}
      </Title>
      <Text size="sm" c="dimmed" mt="xs">
        {comments
          ? t('teams.settings.commentWebhook.description')
          : t('teams.settings.webhook.description')}
      </Text>

      <QueryStateBoundary
        isLoading={!webhook && state.isLoading}
        isError={!webhook && state.isError}
        error={state.error}
        onRetry={() => void query.refetch?.()}
        skeleton={
          <Center py="md">
            <Loader size="sm" />
          </Center>
        }
      >
        {/* Keyed on the saved state so the form restarts from it after a save or a removal. */}
        {webhook && (
          <WebhookForm
            key={`${webhook.configured}-${webhook.language}-${webhook.enabled}`}
            purpose={purpose}
            teamSlug={teamSlug}
            webhook={webhook}
            api={api}
            onDirtyChange={onDirtyChange}
          />
        )}
      </QueryStateBoundary>
    </Box>
  )
}

/**
 * What the settings' index says of a webhook: where it posts, whether it is on, how it last went.
 * Switched off, it sends nothing: its last failure is no longer said. The spaces are for screen
 * readers, which read the row as one name.
 */
export function WebhookState({ webhook }: { webhook: TeamWebhookDto }) {
  const { t } = useTranslation()
  return (
    <>
      {webhook.kind && (
        <Badge component="span" variant="light" color="gray">
          {t(`teams.settings.webhook.kind.${webhook.kind satisfies TeamWebhookKind}`)}
        </Badge>
      )}{' '}
      {!webhook.enabled ? (
        <span>{t('teams.settings.webhook.state.disabled')}</span>
      ) : webhook.lastStatus ? (
        <>
          <span>{t('teams.settings.webhook.lastAttempt')}</span>{' '}
          <DeliveryBadge status={webhook.lastStatus} />
        </>
      ) : (
        <span>{t('teams.settings.webhook.state.enabled')}</span>
      )}
    </>
  )
}

function DeliveryBadge({ status }: { status: NotificationDeliveryStatus }) {
  const { t } = useTranslation()
  return (
    <Badge component="span" variant="light" color={STATUS_COLORS[status]}>
      {t(
        `teams.settings.webhook.status.${shownStatus(status) satisfies 'PENDING' | 'SENT' | 'SKIPPED' | 'FAILED'}`
      )}
    </Badge>
  )
}

function WebhookForm({
  purpose,
  teamSlug,
  webhook,
  api,
  onDirtyChange,
}: {
  purpose: WebhookPurpose
  teamSlug: string
  webhook: TeamWebhookDto
  api: WebhookApi
  onDirtyChange?: (dirty: boolean) => void
}) {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const queryKey = api.queryKey
  const comments = purpose === 'comments'

  const [url, setUrl] = useState('')
  // What the form started with, to tell what has not been saved yet.
  const [initialLanguage] = useState<SupportedLanguage>(() =>
    isSupportedLanguage(webhook.language)
      ? webhook.language
      : isSupportedLanguage(i18n.language)
        ? i18n.language
        : 'fr'
  )
  // A new webhook starts enabled: nobody pastes a URL to leave it off.
  const [initialEnabled] = useState(webhook.configured ? webhook.enabled : true)
  const [language, setLanguage] = useState<SupportedLanguage>(initialLanguage)
  const [enabled, setEnabled] = useState(initialEnabled)
  const dirty = url !== '' || language !== initialLanguage || enabled !== initialEnabled
  useEffect(() => {
    onDirtyChange?.(dirty)
    return () => onDirtyChange?.(false)
  }, [dirty, onDirtyChange])
  const [testResult, setTestResult] = useState<TeamWebhookTestDto | null>(null)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  const saveMutation = api.save
  const deleteMutation = api.remove
  const testMutation = api.test

  const trimmedUrl = url.trim()
  // The first save needs a URL; afterwards an empty field means "keep the current one".
  const canSave = webhook.configured || trimmedUrl.length > 0

  const handleSave = () => {
    saveMutation.mutate(
      {
        teamSlug,
        data: { url: trimmedUrl || undefined, language, enabled },
      },
      {
        onSuccess: (saved) => {
          queryClient.setQueryData(queryKey, saved)
          invalidateTeamDashboard(queryClient, teamSlug)
          setUrl('')
          setTestResult(null)
          notifications.show({ message: t('teams.settings.webhook.saved'), color: 'green' })
        },
      }
    )
  }

  const handleTest = () => {
    setTestResult(null)
    testMutation.mutate(
      { teamSlug },
      {
        onSuccess: (result) => {
          setTestResult(result)
          queryClient.invalidateQueries({ queryKey })
          invalidateTeamDashboard(queryClient, teamSlug)
        },
      }
    )
  }

  const handleDelete = () => {
    deleteMutation.mutate(
      { teamSlug },
      {
        onSuccess: () => {
          setShowDeleteConfirm(false)
          setTestResult(null)
          queryClient.invalidateQueries({ queryKey })
          invalidateTeamDashboard(queryClient, teamSlug)
          notifications.show({ message: t('teams.settings.webhook.removed'), color: 'green' })
        },
      }
    )
  }

  return (
    <Stack mt="md">
      {webhook.configured && (
        <Group gap="xs">
          <Text size="sm">{t('teams.settings.webhook.current')}</Text>
          {/* Masked by the API — never anything more than this. */}
          <Text size="sm" ff="monospace" style={{ wordBreak: 'break-all' }}>
            {webhook.maskedUrl}
          </Text>
          {webhook.kind && (
            <Badge variant="light" color="gray">
              {t(`teams.settings.webhook.kind.${webhook.kind satisfies TeamWebhookKind}`)}
            </Badge>
          )}
        </Group>
      )}

      <TextInput
        type="url"
        label={t('teams.settings.webhook.urlLabel')}
        description={
          webhook.configured
            ? t('teams.settings.webhook.urlKeepHint')
            : t('teams.settings.webhook.urlHint')
        }
        placeholder={webhook.maskedUrl ?? 'https://hooks.slack.com/services/…'}
        value={url}
        onChange={(event) => setUrl(event.currentTarget.value)}
        autoComplete="off"
        spellCheck={false}
        maxLength={1000}
      />

      <Select
        label={t('teams.settings.webhook.languageLabel')}
        description={t('teams.settings.webhook.languageHint')}
        data={supportedLanguages.map((value) => ({ value, label: languageNames[value] }))}
        value={language}
        onChange={(value) => {
          if (isSupportedLanguage(value)) setLanguage(value)
        }}
        allowDeselect={false}
        maw={240}
      />

      <Switch
        checked={enabled}
        onChange={(event) => setEnabled(event.currentTarget.checked)}
        label={
          comments
            ? t('teams.settings.commentWebhook.enabledLabel')
            : t('teams.settings.webhook.enabledLabel')
        }
        description={t('teams.settings.webhook.enabledHint')}
      />

      {webhook.configured && webhook.lastStatus && (
        <Stack gap={4}>
          <Group gap="xs">
            <Text size="sm">{t('teams.settings.webhook.lastAttempt')}</Text>
            <DeliveryBadge status={webhook.lastStatus} />
            {webhook.lastAttemptAt && (
              <Text size="sm" c="dimmed">
                <FormattedDateTime date={webhook.lastAttemptAt} />
              </Text>
            )}
          </Group>
          {webhook.lastError && (
            <Text size="xs" c="dimmed" style={{ wordBreak: 'break-word' }}>
              {webhook.lastError}
            </Text>
          )}
        </Stack>
      )}

      {testResult && (
        <Alert
          variant="light"
          color={testResult.success ? 'success' : 'danger'}
          icon={testResult.success ? <IconCheck size={16} /> : <IconX size={16} />}
          withCloseButton
          onClose={() => setTestResult(null)}
        >
          {testResult.success
            ? t('teams.settings.webhook.testSuccess', { status: testResult.statusCode ?? '2xx' })
            : testResult.statusCode
              ? t('teams.settings.webhook.testFailedStatus', {
                  status: testResult.statusCode,
                  error: testResult.error ?? '',
                })
              : t('teams.settings.webhook.testFailed', { error: testResult.error ?? '' })}
        </Alert>
      )}

      <Group>
        <Button onClick={handleSave} loading={saveMutation.isPending} disabled={!canSave}>
          {t('teams.settings.webhook.save')}
        </Button>
        {webhook.configured && (
          <>
            {/* Tests the saved webhook, not what is typed: save first. */}
            <Button
              variant="default"
              leftSection={<IconSend size={16} />}
              onClick={handleTest}
              loading={testMutation.isPending}
            >
              {t('teams.settings.webhook.test')}
            </Button>
            <Button
              variant="subtle"
              color="danger"
              leftSection={<IconTrash size={16} />}
              onClick={() => setShowDeleteConfirm(true)}
            >
              {t('teams.settings.webhook.remove')}
            </Button>
          </>
        )}
      </Group>

      <ConfirmDialog
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={handleDelete}
        title={
          comments
            ? t('teams.settings.commentWebhook.removeTitle')
            : t('teams.settings.webhook.removeTitle')
        }
        message={
          comments
            ? t('teams.settings.commentWebhook.removeWarning')
            : t('teams.settings.webhook.removeWarning')
        }
        confirmText={t('teams.settings.webhook.remove')}
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </Stack>
  )
}
