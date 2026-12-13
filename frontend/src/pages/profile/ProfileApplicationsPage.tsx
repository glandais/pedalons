import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ActionIcon,
  Button,
  Code,
  CopyButton,
  Group,
  Stack,
  Text,
  Title,
  Tooltip,
} from '@mantine/core'
import { IconCheck, IconCopy, IconPlus } from '@tabler/icons-react'
import { useListMyOAuthClients } from '@/api/endpoints/oauth-applications/oauth-applications'
import type { OAuthClientDto } from '@/api/dto'
import { OAuthClientFormModal } from '@/components/profile/OAuthClientFormModal'
import { OAuthClientsManager } from '@/components/profile/OAuthClientsManager'
import { ProfileCard, ProfileShell } from '@/components/profile/ProfileShell'
import { useAppName } from '@/hooks/useAppName'

/**
 * « Mes applications »: the applications the member declares so they can ask for access to an
 * account through OAuth (docs/LEDGER_*.md API-201, WEB-316). A sub-page of « Appareils et
 * services », which stays current in the sidebar, like `BlockedUsersPage` under « Confidentialité ».
 */
export function ProfileApplicationsPage() {
  const { t } = useTranslation()
  const appName = useAppName()
  const { data } = useListMyOAuthClients()
  // `undefined`: closed; `null`: declaring; a client: editing it.
  const [editing, setEditing] = useState<OAuthClientDto | null | undefined>(undefined)

  const limitReached = data !== undefined && data.items.length >= data.maxClients
  const declare = (
    <Button
      leftSection={<IconPlus size={16} />}
      disabled={limitReached}
      onClick={() => setEditing(null)}
    >
      {t('profile.applications.declare')}
    </Button>
  )

  return (
    <ProfileShell
      section="devices"
      title={t('profile.applications.title')}
      description={t('profile.applications.description', { appName })}
      actions={
        limitReached ? (
          <Tooltip label={t('profile.applications.limitReached', { max: data.maxClients })}>
            <span>{declare}</span>
          </Tooltip>
        ) : (
          declare
        )
      }
    >
      <ProfileCard>
        <Stack gap="xs">
          <Text size="sm">{t('profile.applications.responsibility', { appName })}</Text>
          {data && (
            <Stack gap={2}>
              <Title order={2} size="h6">
                {t('profile.applications.discovery')}
              </Title>
              {/* Rendered by the server: on an alias, the page's origin is not the issuer. */}
              <Group gap="xs" wrap="nowrap">
                <Code data-testid="oauth-discovery-url" style={{ wordBreak: 'break-all' }}>
                  {data.discoveryUrl}
                </Code>
                <CopyButton value={data.discoveryUrl}>
                  {({ copied, copy }) => (
                    <ActionIcon
                      variant="subtle"
                      color={copied ? 'teal' : 'gray'}
                      onClick={copy}
                      aria-label={t('profile.applications.copy')}
                    >
                      {copied ? <IconCheck size={16} /> : <IconCopy size={16} />}
                    </ActionIcon>
                  )}
                </CopyButton>
              </Group>
            </Stack>
          )}
        </Stack>
      </ProfileCard>

      <OAuthClientsManager onEdit={setEditing} />

      {editing !== undefined && data && (
        <OAuthClientFormModal
          key={editing?.id ?? 'new'}
          client={editing}
          opened
          onClose={() => setEditing(undefined)}
          maxRedirectUris={data.maxRedirectUris}
          maxClients={data.maxClients}
        />
      )}
    </ProfileShell>
  )
}
