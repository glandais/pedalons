import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActionIcon, Alert, Button, Group, Menu, Paper, Stack, Text, Title } from '@mantine/core'
import { IconDots, IconFlag, IconPencil } from '@tabler/icons-react'
import { ReportTargetType } from '@/api/dto'
import type { RideDto, RideGroupDto, RideStoriesResponse, RideStoryDto } from '@/api/dto'
import { UserAvatar } from '@/components/common/UserAvatar'
import { ReportModal } from '@/components/moderation/ReportModal'
import { groupTitle } from '@/utils/groupTitle'
import { RideStoryModal } from './RideStoryModal'
import { SavedStory } from './SavedStory'

interface RideStoriesProps {
  teamSlug: string
  ride: RideDto
  /** The group in view; absent on « Tous », which shows them all. */
  groupId?: string
  /** `useRideDetailData`'s read. */
  stories: {
    data?: RideStoriesResponse
    isError: boolean
    refetch: () => unknown
  }
  /** `readsStories`: what was cached says nothing once the ride is cancelled. */
  enabled: boolean
}

/**
 * « Après la sortie » (docs/LEDGER_*.md API-347): who came and how it went, one card per group the
 * server gives — those with a text, and those the reader may write. Nothing is derived from a role
 * here: `canEdit` and `canReport` come with the answer.
 */
export function RideStories({ teamSlug, ride, groupId, stories, enabled }: RideStoriesProps) {
  const { t } = useTranslation()
  // Held apart from the section: it stays open over a ride that just got cancelled, and keeps the
  // text typed.
  const [editing, setEditing] = useState<{ group: RideGroupDto; story?: RideStoryDto } | null>(null)

  const cards = (enabled ? (stories.data?.groups ?? []) : []).flatMap((entry) => {
    const group = ride.groups?.find((g) => g.id === entry.groupId)
    if (!group || (groupId && group.id !== groupId)) return []
    if (!entry.story && !entry.canEdit) return []
    return [{ group, entry }]
  })
  const failed = enabled && stories.isError && !stories.data

  return (
    <>
      {(cards.length > 0 || failed) && (
        <Stack component="section" gap="sm" aria-labelledby="ride-stories-title">
          <Title order={2} size="h4" id="ride-stories-title">
            {t('rides.story.title')}
          </Title>
          {failed && (
            <Alert color="orange" variant="light">
              <Group justify="space-between" gap="sm">
                <Text size="sm">{t('rides.story.loadError')}</Text>
                <Button size="xs" variant="default" onClick={() => void stories.refetch()}>
                  {t('generic.retry')}
                </Button>
              </Group>
            </Alert>
          )}
          {cards.map(({ group, entry }) => (
            <StoryCard
              key={group.id}
              teamSlug={teamSlug}
              teamName={ride.team.name}
              group={group}
              story={entry.story}
              canEdit={entry.canEdit}
              onEdit={() => setEditing({ group, story: entry.story })}
            />
          ))}
        </Stack>
      )}
      {editing && (
        <RideStoryModal
          teamSlug={teamSlug}
          rideSlug={ride.slug}
          group={editing.group}
          story={editing.story}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}

interface StoryCardProps {
  teamSlug: string
  teamName: string
  group: RideGroupDto
  story?: RideStoryDto
  canEdit: boolean
  onEdit: () => void
}

function StoryCard({ teamSlug, teamName, group, story, canEdit, onEdit }: StoryCardProps) {
  const { t } = useTranslation()
  const [reporting, setReporting] = useState(false)
  const name = groupTitle(group.name, t)

  return (
    <Paper withBorder p="md" radius="md" data-testid="ride-story" data-group={group.id}>
      <Stack gap="sm">
        <Group justify="space-between" wrap="nowrap" align="flex-start">
          <Stack gap={0} style={{ minWidth: 0 }}>
            <Title order={3} size="h5" style={{ overflowWrap: 'anywhere' }}>
              {name}
            </Title>
            <Text size="sm" c="dimmed">
              {t('rides.story.signups', { count: group.countParticipants })}
            </Text>
          </Stack>
          {story?.canReport && (
            <Menu position="bottom-end" withinPortal>
              <Menu.Target>
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  aria-label={t('moderation.menu.ariaLabel')}
                  title={t('moderation.menu.ariaLabel')}
                >
                  <IconDots size={18} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item leftSection={<IconFlag size={16} />} onClick={() => setReporting(true)}>
                  {t('moderation.report.menu')}
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          )}
        </Group>

        {story && (
          <>
            <SavedStory story={story} />
            <Group gap="xs" wrap="nowrap">
              <UserAvatar user={story.author} size="sm" />
              <Text size="sm" c="dimmed" style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                {t(story.authorIsLeader ? 'rides.story.byLeader' : 'rides.story.byOrganizer', {
                  name: story.author.displayName,
                })}
              </Text>
            </Group>
          </>
        )}

        {canEdit && (
          <Group>
            <Button
              variant={story ? 'default' : 'light'}
              size="xs"
              leftSection={<IconPencil size={14} />}
              onClick={onEdit}
            >
              {story ? t('rides.story.edit') : t('rides.story.add')}
            </Button>
          </Group>
        )}
      </Stack>

      {story?.canReport && (
        <ReportModal
          opened={reporting}
          onClose={() => setReporting(false)}
          teamSlug={teamSlug}
          teamName={teamName}
          targetType={ReportTargetType.MEMBER}
          targetId={story.author.id}
          rideGroupId={group.id}
        />
      )}
    </Paper>
  )
}
