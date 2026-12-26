import type { MessageDto } from './messageDto.ts'

/**
 * Messages of a conversation: a page of them, or what changed since a rev
 */
export interface MessagesResponse {
  /** With sinceRev only: too much changed, or the client is ahead of the server. Drop everything held of this conversation and read its last page again; messages is then empty */
  reset: boolean
  /** What to pass as sinceRev next time */
  rev: number
  /** The first message still kept: nothing to ask for before it */
  firstSeq: number
  /** The last message */
  lastSeq: number
  /** A page: most recent first. Changes: in the order they happened, each message once, as it is now */
  messages: MessageDto[]
}
