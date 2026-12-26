import { describe, expect, it } from 'vitest'
import type { MessageDto, MessagesResponse } from '@/api/dto'
import { applyChanges, applyOwn, hasOlder, prependPage, threadFromPage } from './thread'

const message = (seq: number, rev = seq, text = `m${seq}`): MessageDto => ({
  id: `id${seq}`,
  seq,
  rev,
  kind: 'TEXT',
  text,
  createdAt: '2026-12-26T18:00:00Z',
})
const page = (seqs: number[], more: Partial<MessagesResponse> = {}): MessagesResponse => ({
  messages: seqs.map((seq) => message(seq)),
  rev: 20,
  firstSeq: 1,
  lastSeq: 10,
  reset: false,
  ...more,
})
const seqs = (thread: { messages: MessageDto[] }) => thread.messages.map((m) => m.seq)

/** What the page holds of a conversation: no gap, no double, whatever the order of arrival (MSG-2). */
describe('thread', () => {
  const thread = threadFromPage(page([10, 9, 8]))

  it('reads the last page from the oldest to the newest, and knows there is more', () => {
    expect(seqs(thread)).toEqual([8, 9, 10])
    expect(hasOlder(thread)).toBe(true)
  })

  it('adds what changed, replaces what was corrected, and changes nothing the second time', () => {
    const changes = page([], { messages: [message(9, 21, 'corrigé'), message(11, 22)], rev: 22 })
    const once = applyChanges(thread, changes)
    expect(seqs(once)).toEqual([8, 9, 10, 11])
    expect(once.messages[1].text).toBe('corrigé')
    expect(once.rev).toBe(22)
    expect(applyChanges(once, changes)).toEqual(once)
  })

  it('leaves out a change of a message older than what is held: it would leave a gap', () => {
    expect(seqs(applyChanges(thread, page([], { messages: [message(3, 21)], rev: 21 })))).toEqual([
      8, 9, 10,
    ])
  })

  it('never goes back to an earlier state of a message', () => {
    const corrected = applyOwn(thread, message(10, 25, 'dernier état'))
    const late = applyChanges(corrected, page([], { messages: [message(10, 24)], rev: 24 }))
    expect(late.messages.at(-1)?.text).toBe('dernier état')
  })

  it('keeps its cursor on a message of one’s own: what others wrote before is still to ask', () => {
    const sent = applyOwn(thread, message(12, 23))
    expect(seqs(sent)).toEqual([8, 9, 10, 12])
    expect(sent.rev).toBe(20)
    expect(sent.lastSeq).toBe(12)
  })

  it('goes back page by page, up to the first message', () => {
    const all = prependPage(thread, page([8, 7, 6], { firstSeq: 6 }))
    expect(seqs(all)).toEqual([6, 7, 8, 9, 10])
    expect(hasOlder(all)).toBe(false)
  })

  it('drops what the retention has erased meanwhile', () => {
    expect(seqs(applyChanges(thread, page([], { firstSeq: 9 })))).toEqual([9, 10])
  })
})
