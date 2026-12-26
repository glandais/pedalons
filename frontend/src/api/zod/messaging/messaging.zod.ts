import * as zod from 'zod'

/**
 * With how many people read it
 * @summary A conversation
 */
export const GetConversationParams = zod.object({
  conversationId: zod.string().describe('Conversation ID (TSID)'),
})

export const getConversationResponseLastMessageClientIdRegExp = new RegExp(
  '[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}'
)

export const GetConversationResponse = zod
  .object({
    id: zod.string().describe('Conversation ID (TSID)'),
    teamSlug: zod.string().describe('Slug of its team'),
    teamName: zod.string().describe('Name of its team'),
    rideSlug: zod.string().describe('Slug of the ride it is about'),
    rideName: zod.string().describe('Name of the ride it is about'),
    rideDateTime: zod.iso.datetime({ offset: true }).describe('When that ride leaves'),
    groupId: zod
      .string()
      .optional()
      .describe("ID (TSID) of the ride's group; null for the whole ride"),
    groupName: zod
      .string()
      .optional()
      .describe('Name of that group; null for the whole ride, or a deleted group'),
    audience: zod
      .enum(['TEAM', 'ORGANIZERS', 'ADMINS', 'REGISTERED', 'MEMBERS', 'DOMAIN'])
      .describe("Who reads it: TEAM, everybody in it; REGISTERED, the group's people"),
    readerCount: zod
      .int()
      .optional()
      .describe('How many people read it, the caller included; absent from a list'),
    state: zod.enum(['OPEN', 'LOCKED', 'ARCHIVED']).describe('OPEN, or closed by an organizer'),
    canWrite: zod
      .boolean()
      .describe('Whether the caller writes in it: false once closed, or 30 days after the ride'),
    canModerate: zod
      .boolean()
      .describe("Whether the caller closes it and deletes anyone's message"),
    lastSeq: zod.int().describe('Place of the last message'),
    lastRev: zod.int().describe('Number of the last change, for sinceRev'),
    lastReadSeq: zod.int().describe('Place of the last message the caller read'),
    unread: zod.int().describe('How many messages they have not read'),
    followed: zod
      .boolean()
      .describe(
        'Whether it is about something they take part in: its unread messages count on the badge, the others only show a dot'
      ),
    notifyLevel: zod
      .enum(['ALL', 'MENTIONS', 'NONE'])
      .describe('What is pushed to them, their choice or the default'),
    mutedUntil: zod.iso
      .datetime({ offset: true })
      .optional()
      .describe('Until when they paused the pushes of this conversation'),
    lastMessageAt: zod.iso
      .datetime({ offset: true })
      .optional()
      .describe('When the last message was sent'),
    lastMessage: zod
      .object({
        id: zod.string().describe('Message ID (TSID)'),
        seq: zod.int().describe('Its place in the conversation, without a gap'),
        rev: zod.int().describe('Number of its last change'),
        kind: zod.enum(['TEXT', 'SYSTEM', 'ANNOUNCEMENT']).describe('What it is'),
        author: zod
          .object({
            id: zod.string().describe('User ID (TSID)'),
            displayName: zod.string().describe('User display name'),
            avatarUrl: zod.string().optional().describe('User avatar URL'),
          })
          .optional()
          .describe('Who wrote it; null for a line of the site itself'),
        clientId: zod
          .uuid()
          .regex(getConversationResponseLastMessageClientIdRegExp)
          .optional()
          .describe("The id its author's device drew for it; to its author only"),
        text: zod
          .string()
          .optional()
          .describe('Its text, plain; null when mask says why it is not shown'),
        replyToSeq: zod.int().optional().describe('Place of the message it answers'),
        createdAt: zod.iso.datetime({ offset: true }).describe('When it was sent'),
        editedAt: zod.iso
          .datetime({ offset: true })
          .optional()
          .describe('When its author last corrected it'),
        mask: zod
          .enum(['DELETED', 'HIDDEN', 'REPORTED', 'BLOCKED'])
          .optional()
          .describe(
            'Why the text is not shown: DELETED, HIDDEN by reports, REPORTED by this reader, or BLOCKED, its author being someone they blocked'
          ),
      })
      .optional()
      .describe('The last message; absent outside a list'),
  })
  .describe('A conversation the caller reads, and where they are in it')

/**
 * Idempotent by clientId
 * @summary Send a message
 */
export const SendMessageParams = zod.object({
  conversationId: zod.string().describe('Conversation ID (TSID)'),
})

export const sendMessageBodyClientIdRegExp = new RegExp(
  '[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}'
)
export const sendMessageBodyTextMax = 5000

export const sendMessageBodyTextRegExp = new RegExp('\\S')

export const SendMessageBody = zod
  .object({
    clientId: zod
      .uuid()
      .regex(sendMessageBodyClientIdRegExp)
      .describe(
        'Drawn by the device for this message and kept until it is answered: sent again under the same id, it is still one message'
      ),
    text: zod
      .string()
      .max(sendMessageBodyTextMax)
      .regex(sendMessageBodyTextRegExp)
      .describe('The text, plain'),
    replyToSeq: zod.int().optional().describe('Place (seq) of the message it answers'),
  })
  .describe('A message to send')

export const sendMessageResponseClientIdRegExp = new RegExp(
  '[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}'
)

export const SendMessageResponse = zod
  .object({
    id: zod.string().describe('Message ID (TSID)'),
    seq: zod.int().describe('Its place in the conversation, without a gap'),
    rev: zod.int().describe('Number of its last change'),
    kind: zod.enum(['TEXT', 'SYSTEM', 'ANNOUNCEMENT']).describe('What it is'),
    author: zod
      .object({
        id: zod.string().describe('User ID (TSID)'),
        displayName: zod.string().describe('User display name'),
        avatarUrl: zod.string().optional().describe('User avatar URL'),
      })
      .optional()
      .describe('Who wrote it; null for a line of the site itself'),
    clientId: zod
      .uuid()
      .regex(sendMessageResponseClientIdRegExp)
      .optional()
      .describe("The id its author's device drew for it; to its author only"),
    text: zod
      .string()
      .optional()
      .describe('Its text, plain; null when mask says why it is not shown'),
    replyToSeq: zod.int().optional().describe('Place of the message it answers'),
    createdAt: zod.iso.datetime({ offset: true }).describe('When it was sent'),
    editedAt: zod.iso
      .datetime({ offset: true })
      .optional()
      .describe('When its author last corrected it'),
    mask: zod
      .enum(['DELETED', 'HIDDEN', 'REPORTED', 'BLOCKED'])
      .optional()
      .describe(
        'Why the text is not shown: DELETED, HIDDEN by reports, REPORTED by this reader, or BLOCKED, its author being someone they blocked'
      ),
  })
  .describe('A message of a conversation, as this reader gets it')

/**
 * Without a parameter, the last page; with beforeSeq, the page before that place; with sinceRev, everything that changed since: messages, corrections, deletions. Applying the same answer twice changes nothing
 * @summary Messages of a conversation
 */
export const ListMessagesParams = zod.object({
  conversationId: zod.string().describe('Conversation ID (TSID)'),
})

export const ListMessagesQueryParams = zod.object({
  beforeSeq: zod
    .int()
    .optional()
    .describe('The messages before this place (seq); ignored with sinceRev'),
  sinceRev: zod.int().optional().describe('The rev of the last answer: what changed since'),
})

export const listMessagesResponseMessagesItemClientIdRegExp = new RegExp(
  '[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}'
)

export const ListMessagesResponse = zod
  .object({
    reset: zod
      .boolean()
      .describe(
        'With sinceRev only: too much changed, or the client is ahead of the server. Drop everything held of this conversation and read its last page again; messages is then empty'
      ),
    rev: zod.int().describe('What to pass as sinceRev next time'),
    firstSeq: zod.int().describe('The first message still kept: nothing to ask for before it'),
    lastSeq: zod.int().describe('The last message'),
    messages: zod
      .array(
        zod
          .object({
            id: zod.string().describe('Message ID (TSID)'),
            seq: zod.int().describe('Its place in the conversation, without a gap'),
            rev: zod.int().describe('Number of its last change'),
            kind: zod.enum(['TEXT', 'SYSTEM', 'ANNOUNCEMENT']).describe('What it is'),
            author: zod
              .object({
                id: zod.string().describe('User ID (TSID)'),
                displayName: zod.string().describe('User display name'),
                avatarUrl: zod.string().optional().describe('User avatar URL'),
              })
              .optional()
              .describe('Who wrote it; null for a line of the site itself'),
            clientId: zod
              .uuid()
              .regex(listMessagesResponseMessagesItemClientIdRegExp)
              .optional()
              .describe("The id its author's device drew for it; to its author only"),
            text: zod
              .string()
              .optional()
              .describe('Its text, plain; null when mask says why it is not shown'),
            replyToSeq: zod.int().optional().describe('Place of the message it answers'),
            createdAt: zod.iso.datetime({ offset: true }).describe('When it was sent'),
            editedAt: zod.iso
              .datetime({ offset: true })
              .optional()
              .describe('When its author last corrected it'),
            mask: zod
              .enum(['DELETED', 'HIDDEN', 'REPORTED', 'BLOCKED'])
              .optional()
              .describe(
                'Why the text is not shown: DELETED, HIDDEN by reports, REPORTED by this reader, or BLOCKED, its author being someone they blocked'
              ),
          })
          .describe('A message of a conversation, as this reader gets it')
      )
      .describe(
        'A page: most recent first. Changes: in the order they happened, each message once, as it is now'
      ),
  })
  .describe('Messages of a conversation: a page of them, or what changed since a rev')

/**
 * Within 15 minutes
 * @summary Correct one's own message
 */
export const EditMessageParams = zod.object({
  conversationId: zod.string().describe('Conversation ID (TSID)'),
  messageId: zod.string().describe('Message ID (TSID)'),
})

export const editMessageBodyTextMax = 5000

export const editMessageBodyTextRegExp = new RegExp('\\S')

export const EditMessageBody = zod
  .object({
    text: zod
      .string()
      .max(editMessageBodyTextMax)
      .regex(editMessageBodyTextRegExp)
      .describe('The text, plain'),
  })
  .describe('The corrected text of a message')

export const editMessageResponseClientIdRegExp = new RegExp(
  '[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}'
)

export const EditMessageResponse = zod
  .object({
    id: zod.string().describe('Message ID (TSID)'),
    seq: zod.int().describe('Its place in the conversation, without a gap'),
    rev: zod.int().describe('Number of its last change'),
    kind: zod.enum(['TEXT', 'SYSTEM', 'ANNOUNCEMENT']).describe('What it is'),
    author: zod
      .object({
        id: zod.string().describe('User ID (TSID)'),
        displayName: zod.string().describe('User display name'),
        avatarUrl: zod.string().optional().describe('User avatar URL'),
      })
      .optional()
      .describe('Who wrote it; null for a line of the site itself'),
    clientId: zod
      .uuid()
      .regex(editMessageResponseClientIdRegExp)
      .optional()
      .describe("The id its author's device drew for it; to its author only"),
    text: zod
      .string()
      .optional()
      .describe('Its text, plain; null when mask says why it is not shown'),
    replyToSeq: zod.int().optional().describe('Place of the message it answers'),
    createdAt: zod.iso.datetime({ offset: true }).describe('When it was sent'),
    editedAt: zod.iso
      .datetime({ offset: true })
      .optional()
      .describe('When its author last corrected it'),
    mask: zod
      .enum(['DELETED', 'HIDDEN', 'REPORTED', 'BLOCKED'])
      .optional()
      .describe(
        'Why the text is not shown: DELETED, HIDDEN by reports, REPORTED by this reader, or BLOCKED, its author being someone they blocked'
      ),
  })
  .describe('A message of a conversation, as this reader gets it')

/**
 * One's own, or anyone's for an organizer. The text is erased, its place stays
 * @summary Delete a message
 */
export const DeleteMessageParams = zod.object({
  conversationId: zod.string().describe('Conversation ID (TSID)'),
  messageId: zod.string().describe('Message ID (TSID)'),
})

export const DeleteMessageResponse = zod.void()

/**
 * For the caller only
 * @summary Choose what is pushed of a conversation
 */
export const SetConversationNotificationsParams = zod.object({
  conversationId: zod.string().describe('Conversation ID (TSID)'),
})

export const SetConversationNotificationsBody = zod
  .object({
    level: zod
      .enum(['ALL', 'MENTIONS', 'NONE'])
      .optional()
      .describe("ALL, MENTIONS (answers to one's own messages) or NONE; null for the default"),
    mutedUntil: zod.iso
      .datetime({ offset: true })
      .optional()
      .describe('Pause every push until then; null for no pause'),
  })
  .describe('What the caller wants pushed of a conversation; replaces both fields')

export const setConversationNotificationsResponseLastMessageClientIdRegExp = new RegExp(
  '[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}'
)

export const SetConversationNotificationsResponse = zod
  .object({
    id: zod.string().describe('Conversation ID (TSID)'),
    teamSlug: zod.string().describe('Slug of its team'),
    teamName: zod.string().describe('Name of its team'),
    rideSlug: zod.string().describe('Slug of the ride it is about'),
    rideName: zod.string().describe('Name of the ride it is about'),
    rideDateTime: zod.iso.datetime({ offset: true }).describe('When that ride leaves'),
    groupId: zod
      .string()
      .optional()
      .describe("ID (TSID) of the ride's group; null for the whole ride"),
    groupName: zod
      .string()
      .optional()
      .describe('Name of that group; null for the whole ride, or a deleted group'),
    audience: zod
      .enum(['TEAM', 'ORGANIZERS', 'ADMINS', 'REGISTERED', 'MEMBERS', 'DOMAIN'])
      .describe("Who reads it: TEAM, everybody in it; REGISTERED, the group's people"),
    readerCount: zod
      .int()
      .optional()
      .describe('How many people read it, the caller included; absent from a list'),
    state: zod.enum(['OPEN', 'LOCKED', 'ARCHIVED']).describe('OPEN, or closed by an organizer'),
    canWrite: zod
      .boolean()
      .describe('Whether the caller writes in it: false once closed, or 30 days after the ride'),
    canModerate: zod
      .boolean()
      .describe("Whether the caller closes it and deletes anyone's message"),
    lastSeq: zod.int().describe('Place of the last message'),
    lastRev: zod.int().describe('Number of the last change, for sinceRev'),
    lastReadSeq: zod.int().describe('Place of the last message the caller read'),
    unread: zod.int().describe('How many messages they have not read'),
    followed: zod
      .boolean()
      .describe(
        'Whether it is about something they take part in: its unread messages count on the badge, the others only show a dot'
      ),
    notifyLevel: zod
      .enum(['ALL', 'MENTIONS', 'NONE'])
      .describe('What is pushed to them, their choice or the default'),
    mutedUntil: zod.iso
      .datetime({ offset: true })
      .optional()
      .describe('Until when they paused the pushes of this conversation'),
    lastMessageAt: zod.iso
      .datetime({ offset: true })
      .optional()
      .describe('When the last message was sent'),
    lastMessage: zod
      .object({
        id: zod.string().describe('Message ID (TSID)'),
        seq: zod.int().describe('Its place in the conversation, without a gap'),
        rev: zod.int().describe('Number of its last change'),
        kind: zod.enum(['TEXT', 'SYSTEM', 'ANNOUNCEMENT']).describe('What it is'),
        author: zod
          .object({
            id: zod.string().describe('User ID (TSID)'),
            displayName: zod.string().describe('User display name'),
            avatarUrl: zod.string().optional().describe('User avatar URL'),
          })
          .optional()
          .describe('Who wrote it; null for a line of the site itself'),
        clientId: zod
          .uuid()
          .regex(setConversationNotificationsResponseLastMessageClientIdRegExp)
          .optional()
          .describe("The id its author's device drew for it; to its author only"),
        text: zod
          .string()
          .optional()
          .describe('Its text, plain; null when mask says why it is not shown'),
        replyToSeq: zod.int().optional().describe('Place of the message it answers'),
        createdAt: zod.iso.datetime({ offset: true }).describe('When it was sent'),
        editedAt: zod.iso
          .datetime({ offset: true })
          .optional()
          .describe('When its author last corrected it'),
        mask: zod
          .enum(['DELETED', 'HIDDEN', 'REPORTED', 'BLOCKED'])
          .optional()
          .describe(
            'Why the text is not shown: DELETED, HIDDEN by reports, REPORTED by this reader, or BLOCKED, its author being someone they blocked'
          ),
      })
      .optional()
      .describe('The last message; absent outside a list'),
  })
  .describe('A conversation the caller reads, and where they are in it')

/**
 * Up to a place; never goes back
 * @summary Mark a conversation as read
 */
export const MarkConversationReadParams = zod.object({
  conversationId: zod.string().describe('Conversation ID (TSID)'),
})

export const markConversationReadBodySeqMin = 0

export const MarkConversationReadBody = zod
  .object({
    seq: zod
      .int()
      .min(markConversationReadBodySeqMin)
      .describe('Place (seq) of the last message read; never goes back'),
  })
  .describe('How far the caller read a conversation')

export const MarkConversationReadResponse = zod.void()

/**
 * Organizers of the team only. Closed, it is still read
 * @summary Close or reopen a conversation
 */
export const SetConversationStateParams = zod.object({
  conversationId: zod.string().describe('Conversation ID (TSID)'),
})

export const SetConversationStateBody = zod
  .object({
    open: zod.boolean().describe('Whether it takes messages'),
  })
  .describe('Closes a conversation to new messages, or opens it again')

export const setConversationStateResponseLastMessageClientIdRegExp = new RegExp(
  '[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}'
)

export const SetConversationStateResponse = zod
  .object({
    id: zod.string().describe('Conversation ID (TSID)'),
    teamSlug: zod.string().describe('Slug of its team'),
    teamName: zod.string().describe('Name of its team'),
    rideSlug: zod.string().describe('Slug of the ride it is about'),
    rideName: zod.string().describe('Name of the ride it is about'),
    rideDateTime: zod.iso.datetime({ offset: true }).describe('When that ride leaves'),
    groupId: zod
      .string()
      .optional()
      .describe("ID (TSID) of the ride's group; null for the whole ride"),
    groupName: zod
      .string()
      .optional()
      .describe('Name of that group; null for the whole ride, or a deleted group'),
    audience: zod
      .enum(['TEAM', 'ORGANIZERS', 'ADMINS', 'REGISTERED', 'MEMBERS', 'DOMAIN'])
      .describe("Who reads it: TEAM, everybody in it; REGISTERED, the group's people"),
    readerCount: zod
      .int()
      .optional()
      .describe('How many people read it, the caller included; absent from a list'),
    state: zod.enum(['OPEN', 'LOCKED', 'ARCHIVED']).describe('OPEN, or closed by an organizer'),
    canWrite: zod
      .boolean()
      .describe('Whether the caller writes in it: false once closed, or 30 days after the ride'),
    canModerate: zod
      .boolean()
      .describe("Whether the caller closes it and deletes anyone's message"),
    lastSeq: zod.int().describe('Place of the last message'),
    lastRev: zod.int().describe('Number of the last change, for sinceRev'),
    lastReadSeq: zod.int().describe('Place of the last message the caller read'),
    unread: zod.int().describe('How many messages they have not read'),
    followed: zod
      .boolean()
      .describe(
        'Whether it is about something they take part in: its unread messages count on the badge, the others only show a dot'
      ),
    notifyLevel: zod
      .enum(['ALL', 'MENTIONS', 'NONE'])
      .describe('What is pushed to them, their choice or the default'),
    mutedUntil: zod.iso
      .datetime({ offset: true })
      .optional()
      .describe('Until when they paused the pushes of this conversation'),
    lastMessageAt: zod.iso
      .datetime({ offset: true })
      .optional()
      .describe('When the last message was sent'),
    lastMessage: zod
      .object({
        id: zod.string().describe('Message ID (TSID)'),
        seq: zod.int().describe('Its place in the conversation, without a gap'),
        rev: zod.int().describe('Number of its last change'),
        kind: zod.enum(['TEXT', 'SYSTEM', 'ANNOUNCEMENT']).describe('What it is'),
        author: zod
          .object({
            id: zod.string().describe('User ID (TSID)'),
            displayName: zod.string().describe('User display name'),
            avatarUrl: zod.string().optional().describe('User avatar URL'),
          })
          .optional()
          .describe('Who wrote it; null for a line of the site itself'),
        clientId: zod
          .uuid()
          .regex(setConversationStateResponseLastMessageClientIdRegExp)
          .optional()
          .describe("The id its author's device drew for it; to its author only"),
        text: zod
          .string()
          .optional()
          .describe('Its text, plain; null when mask says why it is not shown'),
        replyToSeq: zod.int().optional().describe('Place of the message it answers'),
        createdAt: zod.iso.datetime({ offset: true }).describe('When it was sent'),
        editedAt: zod.iso
          .datetime({ offset: true })
          .optional()
          .describe('When its author last corrected it'),
        mask: zod
          .enum(['DELETED', 'HIDDEN', 'REPORTED', 'BLOCKED'])
          .optional()
          .describe(
            'Why the text is not shown: DELETED, HIDDEN by reports, REPORTED by this reader, or BLOCKED, its author being someone they blocked'
          ),
      })
      .optional()
      .describe('The last message; absent outside a list'),
  })
  .describe('A conversation the caller reads, and where they are in it')

/**
 * Those with a message, on rides to come or over for less than 15 days, or written in since. Read it when the app opens and whenever a message event names a conversation that is not in it
 * @summary The conversations of the caller
 */
export const listMyConversationsResponseItemsItemLastMessageClientIdRegExp = new RegExp(
  '[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}'
)

export const ListMyConversationsResponse = zod
  .object({
    available: zod
      .boolean()
      .describe('Whether any team of the caller has messaging: without, show no entry'),
    unread: zod.int().describe('Unread messages of the followed conversations'),
    otherUnread: zod.boolean().describe('Whether another conversation has unread messages'),
    items: zod
      .array(
        zod
          .object({
            id: zod.string().describe('Conversation ID (TSID)'),
            teamSlug: zod.string().describe('Slug of its team'),
            teamName: zod.string().describe('Name of its team'),
            rideSlug: zod.string().describe('Slug of the ride it is about'),
            rideName: zod.string().describe('Name of the ride it is about'),
            rideDateTime: zod.iso.datetime({ offset: true }).describe('When that ride leaves'),
            groupId: zod
              .string()
              .optional()
              .describe("ID (TSID) of the ride's group; null for the whole ride"),
            groupName: zod
              .string()
              .optional()
              .describe('Name of that group; null for the whole ride, or a deleted group'),
            audience: zod
              .enum(['TEAM', 'ORGANIZERS', 'ADMINS', 'REGISTERED', 'MEMBERS', 'DOMAIN'])
              .describe("Who reads it: TEAM, everybody in it; REGISTERED, the group's people"),
            readerCount: zod
              .int()
              .optional()
              .describe('How many people read it, the caller included; absent from a list'),
            state: zod
              .enum(['OPEN', 'LOCKED', 'ARCHIVED'])
              .describe('OPEN, or closed by an organizer'),
            canWrite: zod
              .boolean()
              .describe(
                'Whether the caller writes in it: false once closed, or 30 days after the ride'
              ),
            canModerate: zod
              .boolean()
              .describe("Whether the caller closes it and deletes anyone's message"),
            lastSeq: zod.int().describe('Place of the last message'),
            lastRev: zod.int().describe('Number of the last change, for sinceRev'),
            lastReadSeq: zod.int().describe('Place of the last message the caller read'),
            unread: zod.int().describe('How many messages they have not read'),
            followed: zod
              .boolean()
              .describe(
                'Whether it is about something they take part in: its unread messages count on the badge, the others only show a dot'
              ),
            notifyLevel: zod
              .enum(['ALL', 'MENTIONS', 'NONE'])
              .describe('What is pushed to them, their choice or the default'),
            mutedUntil: zod.iso
              .datetime({ offset: true })
              .optional()
              .describe('Until when they paused the pushes of this conversation'),
            lastMessageAt: zod.iso
              .datetime({ offset: true })
              .optional()
              .describe('When the last message was sent'),
            lastMessage: zod
              .object({
                id: zod.string().describe('Message ID (TSID)'),
                seq: zod.int().describe('Its place in the conversation, without a gap'),
                rev: zod.int().describe('Number of its last change'),
                kind: zod.enum(['TEXT', 'SYSTEM', 'ANNOUNCEMENT']).describe('What it is'),
                author: zod
                  .object({
                    id: zod.string().describe('User ID (TSID)'),
                    displayName: zod.string().describe('User display name'),
                    avatarUrl: zod.string().optional().describe('User avatar URL'),
                  })
                  .optional()
                  .describe('Who wrote it; null for a line of the site itself'),
                clientId: zod
                  .uuid()
                  .regex(listMyConversationsResponseItemsItemLastMessageClientIdRegExp)
                  .optional()
                  .describe("The id its author's device drew for it; to its author only"),
                text: zod
                  .string()
                  .optional()
                  .describe('Its text, plain; null when mask says why it is not shown'),
                replyToSeq: zod.int().optional().describe('Place of the message it answers'),
                createdAt: zod.iso.datetime({ offset: true }).describe('When it was sent'),
                editedAt: zod.iso
                  .datetime({ offset: true })
                  .optional()
                  .describe('When its author last corrected it'),
                mask: zod
                  .enum(['DELETED', 'HIDDEN', 'REPORTED', 'BLOCKED'])
                  .optional()
                  .describe(
                    'Why the text is not shown: DELETED, HIDDEN by reports, REPORTED by this reader, or BLOCKED, its author being someone they blocked'
                  ),
              })
              .optional()
              .describe('The last message; absent outside a list'),
          })
          .describe('A conversation the caller reads, and where they are in it')
      )
      .describe('The conversations'),
  })
  .describe('The conversations of the caller, most recent first')

/**
 * The discussion of the ride, by anyone in the team, or the channel of a group, by its captain or an organizer. Already open, it is returned as it is
 * @summary Open a conversation of a ride
 */
export const OpenRideConversationParams = zod.object({
  rideSlug: zod.string().describe('Ride URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const OpenRideConversationBody = zod
  .object({
    groupId: zod
      .string()
      .optional()
      .describe('ID (TSID) of a group, for its channel; null for the ride'),
  })
  .describe('Which conversation of a ride to open')

export const openRideConversationResponseLastMessageClientIdRegExp = new RegExp(
  '[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}'
)

export const OpenRideConversationResponse = zod
  .object({
    id: zod.string().describe('Conversation ID (TSID)'),
    teamSlug: zod.string().describe('Slug of its team'),
    teamName: zod.string().describe('Name of its team'),
    rideSlug: zod.string().describe('Slug of the ride it is about'),
    rideName: zod.string().describe('Name of the ride it is about'),
    rideDateTime: zod.iso.datetime({ offset: true }).describe('When that ride leaves'),
    groupId: zod
      .string()
      .optional()
      .describe("ID (TSID) of the ride's group; null for the whole ride"),
    groupName: zod
      .string()
      .optional()
      .describe('Name of that group; null for the whole ride, or a deleted group'),
    audience: zod
      .enum(['TEAM', 'ORGANIZERS', 'ADMINS', 'REGISTERED', 'MEMBERS', 'DOMAIN'])
      .describe("Who reads it: TEAM, everybody in it; REGISTERED, the group's people"),
    readerCount: zod
      .int()
      .optional()
      .describe('How many people read it, the caller included; absent from a list'),
    state: zod.enum(['OPEN', 'LOCKED', 'ARCHIVED']).describe('OPEN, or closed by an organizer'),
    canWrite: zod
      .boolean()
      .describe('Whether the caller writes in it: false once closed, or 30 days after the ride'),
    canModerate: zod
      .boolean()
      .describe("Whether the caller closes it and deletes anyone's message"),
    lastSeq: zod.int().describe('Place of the last message'),
    lastRev: zod.int().describe('Number of the last change, for sinceRev'),
    lastReadSeq: zod.int().describe('Place of the last message the caller read'),
    unread: zod.int().describe('How many messages they have not read'),
    followed: zod
      .boolean()
      .describe(
        'Whether it is about something they take part in: its unread messages count on the badge, the others only show a dot'
      ),
    notifyLevel: zod
      .enum(['ALL', 'MENTIONS', 'NONE'])
      .describe('What is pushed to them, their choice or the default'),
    mutedUntil: zod.iso
      .datetime({ offset: true })
      .optional()
      .describe('Until when they paused the pushes of this conversation'),
    lastMessageAt: zod.iso
      .datetime({ offset: true })
      .optional()
      .describe('When the last message was sent'),
    lastMessage: zod
      .object({
        id: zod.string().describe('Message ID (TSID)'),
        seq: zod.int().describe('Its place in the conversation, without a gap'),
        rev: zod.int().describe('Number of its last change'),
        kind: zod.enum(['TEXT', 'SYSTEM', 'ANNOUNCEMENT']).describe('What it is'),
        author: zod
          .object({
            id: zod.string().describe('User ID (TSID)'),
            displayName: zod.string().describe('User display name'),
            avatarUrl: zod.string().optional().describe('User avatar URL'),
          })
          .optional()
          .describe('Who wrote it; null for a line of the site itself'),
        clientId: zod
          .uuid()
          .regex(openRideConversationResponseLastMessageClientIdRegExp)
          .optional()
          .describe("The id its author's device drew for it; to its author only"),
        text: zod
          .string()
          .optional()
          .describe('Its text, plain; null when mask says why it is not shown'),
        replyToSeq: zod.int().optional().describe('Place of the message it answers'),
        createdAt: zod.iso.datetime({ offset: true }).describe('When it was sent'),
        editedAt: zod.iso
          .datetime({ offset: true })
          .optional()
          .describe('When its author last corrected it'),
        mask: zod
          .enum(['DELETED', 'HIDDEN', 'REPORTED', 'BLOCKED'])
          .optional()
          .describe(
            'Why the text is not shown: DELETED, HIDDEN by reports, REPORTED by this reader, or BLOCKED, its author being someone they blocked'
          ),
      })
      .optional()
      .describe('The last message; absent outside a list'),
  })
  .describe('A conversation the caller reads, and where they are in it')

/**
 * Its discussion, open to the whole team, and the channel of each of its groups
 * @summary The conversations of a ride
 */
export const GetRideConversationsParams = zod.object({
  rideSlug: zod.string().describe('Ride URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const getRideConversationsResponseDiscussionLastMessageClientIdRegExp = new RegExp(
  '[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}'
)
export const getRideConversationsResponseGroupsItemConversationLastMessageClientIdRegExp =
  new RegExp('[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}')

export const GetRideConversationsResponse = zod
  .object({
    discussion: zod
      .object({
        id: zod.string().describe('Conversation ID (TSID)'),
        teamSlug: zod.string().describe('Slug of its team'),
        teamName: zod.string().describe('Name of its team'),
        rideSlug: zod.string().describe('Slug of the ride it is about'),
        rideName: zod.string().describe('Name of the ride it is about'),
        rideDateTime: zod.iso.datetime({ offset: true }).describe('When that ride leaves'),
        groupId: zod
          .string()
          .optional()
          .describe("ID (TSID) of the ride's group; null for the whole ride"),
        groupName: zod
          .string()
          .optional()
          .describe('Name of that group; null for the whole ride, or a deleted group'),
        audience: zod
          .enum(['TEAM', 'ORGANIZERS', 'ADMINS', 'REGISTERED', 'MEMBERS', 'DOMAIN'])
          .describe("Who reads it: TEAM, everybody in it; REGISTERED, the group's people"),
        readerCount: zod
          .int()
          .optional()
          .describe('How many people read it, the caller included; absent from a list'),
        state: zod.enum(['OPEN', 'LOCKED', 'ARCHIVED']).describe('OPEN, or closed by an organizer'),
        canWrite: zod
          .boolean()
          .describe(
            'Whether the caller writes in it: false once closed, or 30 days after the ride'
          ),
        canModerate: zod
          .boolean()
          .describe("Whether the caller closes it and deletes anyone's message"),
        lastSeq: zod.int().describe('Place of the last message'),
        lastRev: zod.int().describe('Number of the last change, for sinceRev'),
        lastReadSeq: zod.int().describe('Place of the last message the caller read'),
        unread: zod.int().describe('How many messages they have not read'),
        followed: zod
          .boolean()
          .describe(
            'Whether it is about something they take part in: its unread messages count on the badge, the others only show a dot'
          ),
        notifyLevel: zod
          .enum(['ALL', 'MENTIONS', 'NONE'])
          .describe('What is pushed to them, their choice or the default'),
        mutedUntil: zod.iso
          .datetime({ offset: true })
          .optional()
          .describe('Until when they paused the pushes of this conversation'),
        lastMessageAt: zod.iso
          .datetime({ offset: true })
          .optional()
          .describe('When the last message was sent'),
        lastMessage: zod
          .object({
            id: zod.string().describe('Message ID (TSID)'),
            seq: zod.int().describe('Its place in the conversation, without a gap'),
            rev: zod.int().describe('Number of its last change'),
            kind: zod.enum(['TEXT', 'SYSTEM', 'ANNOUNCEMENT']).describe('What it is'),
            author: zod
              .object({
                id: zod.string().describe('User ID (TSID)'),
                displayName: zod.string().describe('User display name'),
                avatarUrl: zod.string().optional().describe('User avatar URL'),
              })
              .optional()
              .describe('Who wrote it; null for a line of the site itself'),
            clientId: zod
              .uuid()
              .regex(getRideConversationsResponseDiscussionLastMessageClientIdRegExp)
              .optional()
              .describe("The id its author's device drew for it; to its author only"),
            text: zod
              .string()
              .optional()
              .describe('Its text, plain; null when mask says why it is not shown'),
            replyToSeq: zod.int().optional().describe('Place of the message it answers'),
            createdAt: zod.iso.datetime({ offset: true }).describe('When it was sent'),
            editedAt: zod.iso
              .datetime({ offset: true })
              .optional()
              .describe('When its author last corrected it'),
            mask: zod
              .enum(['DELETED', 'HIDDEN', 'REPORTED', 'BLOCKED'])
              .optional()
              .describe(
                'Why the text is not shown: DELETED, HIDDEN by reports, REPORTED by this reader, or BLOCKED, its author being someone they blocked'
              ),
          })
          .optional()
          .describe('The last message; absent outside a list'),
      })
      .optional()
      .describe('The discussion of the whole ride; null until someone writes'),
    canOpenDiscussion: zod
      .boolean()
      .describe('Whether the caller may write the first message of the discussion'),
    readerCount: zod.int().describe('How many people read the discussion'),
    groups: zod
      .array(
        zod
          .object({
            groupId: zod.string().describe('ID (TSID) of the group'),
            readable: zod
              .boolean()
              .describe(
                "Whether the caller reads the group's channel. False says nothing of whether there is one: registering to the group is what opens it"
              ),
            conversation: zod
              .object({
                id: zod.string().describe('Conversation ID (TSID)'),
                teamSlug: zod.string().describe('Slug of its team'),
                teamName: zod.string().describe('Name of its team'),
                rideSlug: zod.string().describe('Slug of the ride it is about'),
                rideName: zod.string().describe('Name of the ride it is about'),
                rideDateTime: zod.iso.datetime({ offset: true }).describe('When that ride leaves'),
                groupId: zod
                  .string()
                  .optional()
                  .describe("ID (TSID) of the ride's group; null for the whole ride"),
                groupName: zod
                  .string()
                  .optional()
                  .describe('Name of that group; null for the whole ride, or a deleted group'),
                audience: zod
                  .enum(['TEAM', 'ORGANIZERS', 'ADMINS', 'REGISTERED', 'MEMBERS', 'DOMAIN'])
                  .describe("Who reads it: TEAM, everybody in it; REGISTERED, the group's people"),
                readerCount: zod
                  .int()
                  .optional()
                  .describe('How many people read it, the caller included; absent from a list'),
                state: zod
                  .enum(['OPEN', 'LOCKED', 'ARCHIVED'])
                  .describe('OPEN, or closed by an organizer'),
                canWrite: zod
                  .boolean()
                  .describe(
                    'Whether the caller writes in it: false once closed, or 30 days after the ride'
                  ),
                canModerate: zod
                  .boolean()
                  .describe("Whether the caller closes it and deletes anyone's message"),
                lastSeq: zod.int().describe('Place of the last message'),
                lastRev: zod.int().describe('Number of the last change, for sinceRev'),
                lastReadSeq: zod.int().describe('Place of the last message the caller read'),
                unread: zod.int().describe('How many messages they have not read'),
                followed: zod
                  .boolean()
                  .describe(
                    'Whether it is about something they take part in: its unread messages count on the badge, the others only show a dot'
                  ),
                notifyLevel: zod
                  .enum(['ALL', 'MENTIONS', 'NONE'])
                  .describe('What is pushed to them, their choice or the default'),
                mutedUntil: zod.iso
                  .datetime({ offset: true })
                  .optional()
                  .describe('Until when they paused the pushes of this conversation'),
                lastMessageAt: zod.iso
                  .datetime({ offset: true })
                  .optional()
                  .describe('When the last message was sent'),
                lastMessage: zod
                  .object({
                    id: zod.string().describe('Message ID (TSID)'),
                    seq: zod.int().describe('Its place in the conversation, without a gap'),
                    rev: zod.int().describe('Number of its last change'),
                    kind: zod.enum(['TEXT', 'SYSTEM', 'ANNOUNCEMENT']).describe('What it is'),
                    author: zod
                      .object({
                        id: zod.string().describe('User ID (TSID)'),
                        displayName: zod.string().describe('User display name'),
                        avatarUrl: zod.string().optional().describe('User avatar URL'),
                      })
                      .optional()
                      .describe('Who wrote it; null for a line of the site itself'),
                    clientId: zod
                      .uuid()
                      .regex(
                        getRideConversationsResponseGroupsItemConversationLastMessageClientIdRegExp
                      )
                      .optional()
                      .describe("The id its author's device drew for it; to its author only"),
                    text: zod
                      .string()
                      .optional()
                      .describe('Its text, plain; null when mask says why it is not shown'),
                    replyToSeq: zod.int().optional().describe('Place of the message it answers'),
                    createdAt: zod.iso.datetime({ offset: true }).describe('When it was sent'),
                    editedAt: zod.iso
                      .datetime({ offset: true })
                      .optional()
                      .describe('When its author last corrected it'),
                    mask: zod
                      .enum(['DELETED', 'HIDDEN', 'REPORTED', 'BLOCKED'])
                      .optional()
                      .describe(
                        'Why the text is not shown: DELETED, HIDDEN by reports, REPORTED by this reader, or BLOCKED, its author being someone they blocked'
                      ),
                  })
                  .optional()
                  .describe('The last message; absent outside a list'),
              })
              .optional()
              .describe('The channel; null when not opened, or not readable'),
            canOpen: zod
              .boolean()
              .describe('Whether the caller may open the channel: the captain, an organizer'),
            readerCount: zod
              .int()
              .optional()
              .describe('How many people read or would read it; null if not readable'),
          })
          .describe('The channel of a group of a ride')
      )
      .describe('One per group of the ride'),
  })
  .describe("The conversations of a ride, for one of its team's members")
