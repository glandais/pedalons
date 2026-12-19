import { useTranslation } from 'react-i18next'
import {
  Box,
  Center,
  Group,
  Loader,
  NavLink,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  ThemeIcon,
} from '@mantine/core'
import { IconChevronRight } from '@tabler/icons-react'
import { useGetMyProfileSummary } from '@/api/endpoints/users/users'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { UserAvatar } from '@/components/common/UserAvatar'
import {
  PROFILE_SIDEBAR_FROM,
  ProfileShell,
  ProfileSignOutButton,
} from '@/components/profile/ProfileShell'
import {
  PROFILE_HELP,
  PROFILE_NAV_GROUPS,
  type ProfileNavGroup,
  type ProfileNavItem,
} from '@/components/profile/profileNav'
import { profileStatusLines } from '@/components/profile/profileStatus'
import { paths } from '@/config/paths'
import { useAuth } from '@/hooks/useAuth'

/** The sidebar's groups without « Mon compte »: here the identity card is its one entry, as in the app
 * (docs/LEDGER_*.md WEB-359, MOB-62). The sidebar keeps it, the direct way from the other pages. */
const SHORTCUT_GROUPS: ProfileNavGroup[] = PROFILE_NAV_GROUPS.map((group) => ({
  ...group,
  items: group.items.filter((item) => item.section !== 'account'),
}))

/** The shortcuts a desktop shows as cards, in the sidebar's order, « Aide » last. */
const DESKTOP_CARDS: ProfileNavItem[] = [
  ...SHORTCUT_GROUPS.flatMap((group) => group.items),
  PROFILE_HELP,
]

/** Who is signed in; the whole card leads to « Mon compte ». */
function IdentityCard() {
  const { t } = useTranslation()
  const { user } = useAuth()
  if (!user) return null
  return (
    <Paper
      withBorder
      radius="md"
      p="lg"
      component={PrefetchLink}
      to={paths.profileAccount()}
      style={{ color: 'inherit', textDecoration: 'none' }}
    >
      <Group wrap="nowrap" gap="lg">
        <UserAvatar user={user} size="xl" />
        <Box style={{ flex: 1, minWidth: 0 }}>
          <Text fw={700} size="xl" truncate>
            {user.displayName}
          </Text>
          <Text size="sm" c="dimmed" truncate>
            {user.email}
          </Text>
          <Text size="sm" fw={600} c="var(--mantine-color-anchor)">
            {t('profile.overview.identityLink')}
          </Text>
        </Box>
        <IconChevronRight size={18} color="var(--mantine-color-dimmed)" />
      </Group>
    </Paper>
  )
}

/** A row of the phone list: the subject, its state line, and the way to its page. */
function PhoneRow({ item, status }: { item: ProfileNavItem; status: string | undefined }) {
  const { t } = useTranslation()
  const Icon = item.icon
  return (
    <NavLink
      component={PrefetchLink}
      to={item.to()}
      label={t(item.labelKey)}
      description={status}
      leftSection={<Icon size={20} stroke={1.5} />}
      rightSection={<IconChevronRight size={16} />}
      py="sm"
      mih={44}
    />
  )
}

/** A desktop shortcut: the subject, its state line, and the way to its page. */
function StatusCard({ item, status }: { item: ProfileNavItem; status: string | undefined }) {
  const { t } = useTranslation()
  const Icon = item.icon
  return (
    <Paper
      withBorder
      radius="md"
      p="md"
      component={PrefetchLink}
      to={item.to()}
      style={{ color: 'inherit', textDecoration: 'none' }}
    >
      <Group wrap="nowrap" gap="md">
        <ThemeIcon variant="light" size={40} radius="md">
          <Icon size={20} stroke={1.5} />
        </ThemeIcon>
        <Box style={{ flex: 1, minWidth: 0 }}>
          <Text fw={600}>{t(item.labelKey)}</Text>
          <Text size="sm" c="dimmed" lineClamp={2}>
            {status ?? ' '}
          </Text>
        </Box>
        <IconChevronRight size={18} color="var(--mantine-color-dimmed)" />
      </Group>
    </Paper>
  )
}

/**
 * `/profil`: who is signed in, and one shortcut per subject with
 * its state line. Two calls in all — `/me`, which the server seeds, and the profile summary.
 *
 * A desktop has the sidebar (ProfileShell) and the subjects as cards; a phone has the grouped list,
 * which stands in for the sidebar, with « Se déconnecter » at its foot.
 */
export function ProfileOverviewPage() {
  const { t, i18n } = useTranslation()
  const { user, isLoading } = useAuth()
  const { data: summary } = useGetMyProfileSummary()

  if (isLoading || !user) {
    return (
      <Center py="xl">
        <Loader size="lg" />
      </Center>
    )
  }

  const status = profileStatusLines(t, user, summary, i18n.language)

  return (
    <ProfileShell section="overview" title={t('profile.title')}>
      <IdentityCard />

      <Box visibleFrom={PROFILE_SIDEBAR_FROM}>
        <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="sm">
          {DESKTOP_CARDS.map((item) => (
            <StatusCard key={item.section} item={item} status={status[item.section]} />
          ))}
        </SimpleGrid>
      </Box>

      <Stack gap="lg" hiddenFrom={PROFILE_SIDEBAR_FROM}>
        {SHORTCUT_GROUPS.map((group) => (
          <Stack key={group.labelKey} gap={6}>
            <Text size="xs" fw={600} tt="uppercase" c="dimmed" px="xs">
              {t(group.labelKey)}
            </Text>
            <Paper withBorder radius="md" style={{ overflow: 'hidden' }}>
              {group.items.map((item) => (
                <PhoneRow key={item.section} item={item} status={status[item.section]} />
              ))}
            </Paper>
          </Stack>
        ))}
        {/* « Aide » in no group, last before « Se déconnecter ». */}
        <Paper withBorder radius="md" style={{ overflow: 'hidden' }}>
          <PhoneRow item={PROFILE_HELP} status={status.help} />
        </Paper>
        <Paper withBorder radius="md" p={4}>
          <ProfileSignOutButton />
        </Paper>
      </Stack>
    </ProfileShell>
  )
}
