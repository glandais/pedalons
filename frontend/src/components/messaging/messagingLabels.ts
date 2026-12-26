import type { TFunction } from 'i18next'
import type { ConversationDto } from '@/api/dto'
import { paths } from '@/config/paths'
import { groupTitle } from '@/utils/groupTitle'

/** « Groupe B », or « Discussion de la sortie ». */
export function conversationTitle(
  conversation: Pick<ConversationDto, 'groupId' | 'groupName'>,
  t: TFunction
): string {
  if (!conversation.groupId) return t('messages.ride.title')
  return conversation.groupName
    ? groupTitle(conversation.groupName, t)
    : t('messages.ride.deletedGroup')
}

/** Who reads what is about to be written: always said, right above the field. */
export function readersLabel(
  group: string | undefined,
  readerCount: number | undefined,
  t: TFunction
): string {
  const count = readerCount ?? 0
  if (count > 0) {
    return group
      ? t('messages.readers.groupCount', { group, count })
      : t('messages.readers.teamCount', { count })
  }
  return group ? t('messages.readers.group', { group }) : t('messages.readers.team')
}

export function conversationRidePath(
  conversation: Pick<ConversationDto, 'teamSlug' | 'rideSlug' | 'groupId' | 'groupName'>
): string {
  const { teamSlug, rideSlug, groupId, groupName } = conversation
  return groupId && groupName
    ? paths.rideGroup(teamSlug, rideSlug, groupId)
    : paths.ride(teamSlug, rideSlug)
}
