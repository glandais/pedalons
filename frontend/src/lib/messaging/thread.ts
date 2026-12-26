import type { MessageDto, MessagesResponse } from '@/api/dto'

/** What the page holds of a conversation: its last messages, without a gap, the oldest first. */
export interface Thread {
  messages: MessageDto[]
  /** What to ask the changes since. */
  rev: number
  /** The first message there is to read. */
  firstSeq: number
  /** The last message of the conversation, as far as the page knows. */
  lastSeq: number
}

/** From the last page, most recent first. */
export function threadFromPage(page: MessagesResponse): Thread {
  return {
    messages: [...page.messages].reverse(),
    rev: page.rev,
    firstSeq: page.firstSeq,
    lastSeq: page.lastSeq,
  }
}

/** Each message once, in its latest state; nothing older than what is held, which would leave a gap. */
function merge(held: MessageDto[], received: readonly MessageDto[]): MessageDto[] {
  const oldest = held.at(0)?.seq ?? 0
  const bySeq = new Map(held.map((message) => [message.seq, message]))
  for (const message of received) {
    const known = bySeq.get(message.seq)
    if (message.seq < oldest || (known && known.rev > message.rev)) continue
    bySeq.set(message.seq, message)
  }
  return [...bySeq.values()].sort((a, b) => a.seq - b.seq)
}

/** The answer to `sinceRev`; applied twice, or late, it changes nothing more. */
export function applyChanges(thread: Thread, changes: MessagesResponse): Thread {
  return {
    messages: merge(thread.messages, changes.messages).filter((m) => m.seq >= changes.firstSeq),
    rev: Math.max(thread.rev, changes.rev),
    firstSeq: Math.max(thread.firstSeq, changes.firstSeq),
    lastSeq: Math.max(thread.lastSeq, changes.lastSeq),
  }
}

/** The page before the oldest message held. */
export function prependPage(thread: Thread, page: MessagesResponse): Thread {
  const known = new Set(thread.messages.map((message) => message.seq))
  const older = [...page.messages].reverse().filter((message) => !known.has(message.seq))
  return { ...thread, messages: [...older, ...thread.messages], firstSeq: page.firstSeq }
}

/**
 * The server's answer to a message sent, corrected here. `rev` stays: what others wrote just before
 * is still to be asked for.
 */
export function applyOwn(thread: Thread, message: MessageDto): Thread {
  return {
    ...thread,
    messages: merge(thread.messages, [message]),
    lastSeq: Math.max(thread.lastSeq, message.seq),
  }
}

export function hasOlder(thread: Thread): boolean {
  const oldest = thread.messages.at(0)
  return !!oldest && oldest.seq > thread.firstSeq
}
