import { useTranslation } from 'react-i18next'
import { Box, Button, Group, Text } from '@mantine/core'
import type { PublicUserDto } from '@/api/dto'
import { TeamMemberAutocomplete } from '../../common/TeamMemberAutocomplete'
import { UserAvatar } from '../../common/UserAvatar'

/** A group's captain: the one picked, or the search of the team's members. */
export function GroupLeaderField({
  teamSlug,
  leaderId,
  leaderNames,
  onPick,
  onClear,
}: {
  teamSlug: string
  leaderId: string | undefined
  leaderNames: Record<string, PublicUserDto>
  onPick: (user: PublicUserDto) => void
  onClear: () => void
}) {
  const { t } = useTranslation()
  return (
    <Box mt="sm" pt="sm" style={{ borderTop: '1px solid var(--mantine-color-default-border)' }}>
      <Text size="xs" c="dimmed" mb={4}>
        {t('rides.create.form.groups.leader.label')}
      </Text>
      {leaderId ? (
        <Group gap="xs" wrap="nowrap">
          {/* The name is cached on pick and seeded on edit; guard anyway, since UserAvatar
              dereferences displayName and an id alone would crash it. */}
          {leaderNames[leaderId] && <UserAvatar user={leaderNames[leaderId]} size="sm" />}
          <Text size="sm" style={{ flex: 1, minWidth: 0 }} truncate>
            {leaderNames[leaderId]?.displayName ?? t('rides.create.form.groups.leader.unknown')}
          </Text>
          <Button variant="subtle" size="xs" color="danger" onClick={onClear}>
            {t('rides.create.form.groups.leader.clear')}
          </Button>
        </Group>
      ) : (
        <TeamMemberAutocomplete
          teamSlug={teamSlug}
          placeholder={t('rides.create.form.groups.leader.placeholder')}
          onSelect={onPick}
        />
      )}
    </Box>
  )
}
