import type { ConversationDto } from './conversationDto.ts'
import type { GroupConversationDto } from './groupConversationDto.ts'

/**
 * The conversations of a ride, for one of its team's members
 */
export interface RideConversationsDto {
  /** The discussion of the whole ride; null until someone writes */
  discussion?: ConversationDto
  /** Whether the caller may write the first message of the discussion */
  canOpenDiscussion: boolean
  /** How many people read the discussion */
  readerCount: number
  /** One per group of the ride */
  groups: GroupConversationDto[]
}
