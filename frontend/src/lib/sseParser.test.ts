import { describe, expect, it } from 'vitest'
import { createSseParser, type SseMessage } from './sseParser'

function parse(...chunks: string[]): SseMessage[] {
  const out: SseMessage[] = []
  const parser = createSseParser((m) => out.push(m))
  chunks.forEach((c) => parser.push(c))
  return out
}

describe('createSseParser', () => {
  it('reads the fields the way the backend writes them, with no space after the colon', () => {
    expect(parse(':ok\n\nevent:change\nid:3\ndata:{"a":1}\n\n')).toEqual([
      { event: 'change', id: '3', data: '{"a":1}' },
    ])
  })

  it('drops one leading space only', () => {
    expect(parse('event: change\ndata:  x\n\n')).toEqual([
      { event: 'change', data: ' x', id: undefined },
    ])
  })

  it('ignores comments and unknown fields such as the content-type line', () => {
    expect(
      parse(':ping\ncontent-type:text/plain\nevent:resync\nretry:100\ndata:{}\n\n:ping\n\n')
    ).toEqual([{ event: 'resync', data: '{}', id: undefined }])
  })

  it('accepts \\r\\n, a lone \\r and \\n', () => {
    const expected = [{ event: 'change', data: 'x', id: undefined }]
    expect(parse('event:change\r\ndata:x\r\n\r\n')).toEqual(expected)
    expect(parse('event:change\rdata:x\r\r')).toEqual(expected)
    expect(parse('event:change\ndata:x\n\n')).toEqual(expected)
  })

  it('reads an event cut between two chunks, even inside a line or between \\r and \\n', () => {
    const expected = [{ event: 'change', data: '{"id":"7"}', id: undefined }]
    expect(parse('eve', 'nt:cha', 'nge\nda', 'ta:{"id":"7"}\n', '\n')).toEqual(expected)
    expect(parse('event:change\r', '\ndata:{"id":"7"}\r', '\n\r', '\n')).toEqual(expected)
  })

  it('joins several data lines and defaults the event to message', () => {
    expect(parse('data:a\ndata:b\n\n')).toEqual([{ event: 'message', data: 'a\nb', id: undefined }])
  })

  it('dispatches nothing for an event without data, and keeps the id for the next one', () => {
    expect(parse('event:change\n\nid:5\n\nevent:change\ndata:x\n\n')).toEqual([
      { event: 'change', data: 'x', id: '5' },
    ])
  })

  it('waits for the blank line before dispatching', () => {
    expect(parse('event:change\ndata:x\n')).toEqual([])
  })
})
