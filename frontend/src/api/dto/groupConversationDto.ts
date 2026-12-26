import type { ConversationDto } from './conversationDto.ts'

/**
 * The channel of a group of a ride
 */
export interface GroupConversationDto {
  /** ID (TSID) of the group */
  groupId: string
  /** Whether the caller reads the group's channel. False says nothing of whether there is one: registering to the group is what opens it */
  readable: boolean
  /** The channel; null when not opened, or not readable */
  conversation?: ConversationDto
  /** Whether the caller may open the channel: the captain, an organizer */
  canOpen: boolean
  /** How many people read or would read it; null if not readable */
  readerCount?: number
}
