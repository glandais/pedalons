import { useTranslation } from 'react-i18next'
import { Button } from '@mantine/core'
import { IconInbox } from '@tabler/icons-react'
import { NotificationChannel } from '@/api/dto'
import { useGetMyNotificationPreferences } from '@/api/endpoints/notifications/notifications'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { NotificationPreferences } from '@/components/profile/NotificationPreferences'
import { ProfileShell } from '@/components/profile/ProfileShell'
import { paths } from '@/config/paths'
import type { TranslationKey } from '@/lib/i18nUtils'

/**
 * The line under the title names only the channels the server sends on (docs/LEDGER_*.md WEB-415).
 * None when there is nothing to set at all: the page's one card says so.
 */
function introKey(channels: NotificationChannel[], hasTeams: boolean): TranslationKey | undefined {
  const email = channels.includes(NotificationChannel.EMAIL)
  const push = channels.includes(NotificationChannel.PUSH)
  if (email && push) return 'notifications.preferences.intro.emailAndPush'
  if (email) return 'notifications.preferences.intro.email'
  if (push) return 'notifications.preferences.intro.push'
  return hasTeams ? 'notifications.preferences.intro.teamsOnly' : undefined
}

/**
 * « Notifications » of the profile: what interrupts the member, on the channels the server has. Every
 * notification e-mail links here (`NotificationLinks.PREFERENCES_PATH`), and the inbox too; this
 * page links back to the inbox.
 */
export function ProfileNotificationsPage() {
  const { t } = useTranslation()
  // The query of `NotificationPreferences` below, shared through the cache
  const { data } = useGetMyNotificationPreferences()
  const intro = data && introKey(data.channels, data.teams.length > 0)
  return (
    <ProfileShell
      section="notifications"
      title={t('profile.nav.notifications')}
      description={intro && t(intro)}
      actions={
        <Button
          component={PrefetchLink}
          to={paths.notifications()}
          variant="default"
          size="sm"
          leftSection={<IconInbox size={16} />}
        >
          {t('notifications.preferences.openInbox')}
        </Button>
      }
    >
      <NotificationPreferences />
    </ProfileShell>
  )
}
