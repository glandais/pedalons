import { useTranslation } from 'react-i18next'
import { Badge, Group, Stack, Text, ThemeIcon } from '@mantine/core'
import {
  IconEye,
  IconId,
  IconMail,
  IconSettings,
  IconSpeakerphone,
  IconUser,
  IconUsers,
} from '@tabler/icons-react'
import type { ComponentType } from 'react'
import type { OAuthScope } from '@/api/dto'
import { useAppName } from '@/hooks/useAppName'

const SCOPE_ICONS: Record<OAuthScope, ComponentType<{ size?: number }>> = {
  OPENID: IconId,
  PROFILE: IconUser,
  EMAIL: IconMail,
  READ: IconEye,
  PARTICIPATE: IconUsers,
  CONTENT: IconSpeakerphone,
  TEAM_ADMIN: IconSettings,
}

interface OAuthScopeListProps {
  /** What the application asks for, in the order the backend gave (docs/LEDGER_*.md API-270). */
  scopes: readonly OAuthScope[]
  /**
   * The ones the member never accepted from this application. They are marked « new » only when a
   * consent exists, that is when they are not all of `scopes`.
   */
  newScopes?: readonly OAuthScope[]
}

/** One line per scope the application asks for: icon, title, what it opens (WEB-316). */
export function OAuthScopeList({ scopes, newScopes = [] }: OAuthScopeListProps) {
  const { t } = useTranslation()
  const appName = useAppName()
  const markNew = newScopes.length > 0 && newScopes.length !== scopes.length
  return (
    <Stack gap="xs" w="100%" data-testid="oauth-scope-list">
      {scopes.map((scope) => {
        const Icon = SCOPE_ICONS[scope]
        return (
          <Group key={scope} gap="sm" wrap="nowrap" align="flex-start" data-scope={scope}>
            <ThemeIcon variant="light" size="md" radius="xl" aria-hidden>
              <Icon size={16} />
            </ThemeIcon>
            <div>
              <Group gap="xs" wrap="nowrap">
                <Text size="sm" fw={500}>
                  {t(`oauth.scopes.${scope}.title`)}
                </Text>
                {markNew && newScopes.includes(scope) && (
                  <Badge size="xs" color="orange" variant="light" data-testid="oauth-scope-new">
                    {t('oauth.confirm.new')}
                  </Badge>
                )}
              </Group>
              <Text size="xs" c="dimmed">
                {t(`oauth.scopes.${scope}.description`, { appName })}
              </Text>
            </div>
          </Group>
        )
      })}
    </Stack>
  )
}
