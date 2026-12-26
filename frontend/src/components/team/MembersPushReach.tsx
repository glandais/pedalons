import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Paper, Progress, Text, Title } from '@mantine/core'
import { useClipboard } from '@mantine/hooks'
import { IconCheck, IconCopy } from '@tabler/icons-react'
import { getCurrentLocale } from '@/config/locale-context'
import { paths } from '@/config/paths'
import { HELP_PAGES } from '@/pages/help/helpCatalog'
import { useMembersPushReach } from '@/pages/team/teamMembersData'

/**
 * At least how many members a push notification reaches (docs/LEDGER_*.md NOTIF-34), on the members page:
 * the caller renders it once the reader is known to be an administrator. No block at all when the
 * server withholds the number, cannot send push, or fails.
 */
export function MembersPushReach({ teamSlug }: { teamSlug: string }) {
  const { t } = useTranslation()
  const titleId = useId()
  const clipboard = useClipboard()
  const { data, isError } = useMembersPushReach(teamSlug)

  if (isError || !data?.available || data.reachable == null) return null
  const { reachable, total } = data

  // Computed on the click: the server render has no origin.
  const helpUrl = () => {
    const page = HELP_PAGES.find((help) => help.id === 'notifications')!
    return window.location.origin + paths.helpPage(page.slugs[getCurrentLocale()])
  }

  return (
    <Paper component="section" withBorder p="md" mb="lg" aria-labelledby={titleId}>
      <Title order={3} id={titleId}>
        {t('teams.reach.title', { reachable, total })}
      </Title>
      <Progress value={(reachable / total) * 100} my="sm" aria-hidden />
      <Text size="sm" c="dimmed" mb="sm">
        {t('teams.reach.hint')}
      </Text>
      <Button
        variant="default"
        color={clipboard.copied ? 'teal' : undefined}
        onClick={() => clipboard.copy(helpUrl())}
        leftSection={
          clipboard.copied ? (
            <IconCheck size={16} aria-hidden />
          ) : (
            <IconCopy size={16} aria-hidden />
          )
        }
      >
        {clipboard.copied ? t('teams.reach.copiedHelp') : t('teams.reach.copyHelp')}
      </Button>
      {/* A browser that refuses the copy still gives the address, to be selected by hand. */}
      {clipboard.error && (
        <Text size="sm" mt="xs" style={{ overflowWrap: 'anywhere' }}>
          {helpUrl()}
        </Text>
      )}
    </Paper>
  )
}
