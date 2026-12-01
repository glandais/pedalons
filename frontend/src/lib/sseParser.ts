/** One server-sent event, as the SSE specification dispatches it. */
export interface SseMessage {
  /** The `event:` field; `message` when the event did not name one. */
  event: string
  /** The `data:` lines joined by a line feed. */
  data: string
  /** The last `id:` seen on this stream, if any. */
  id?: string
}

export interface SseParser {
  /** Feeds a decoded chunk; a line or an event may be cut anywhere, even between `\r` and `\n`. */
  push(chunk: string): void
}

/**
 * A parser of the `text/event-stream` format (WHATWG HTML §9.2.6), for the change stream
 * (ledger `WEB-248`): `fetch` hands the body over in arbitrary chunks, and `EventSource` cannot
 * carry the `Authorization` header.
 *
 * What the spec says and the backend's output depends on: lines end in `\n`, `\r` or `\r\n`; a
 * line starting with `:` is a comment (`:ok`, `:ping`); the value of a field loses ONE leading
 * space, and the backend writes none (`event:change`); a field it does not know (the
 * `content-type:text/plain` line Quarkus adds before each event) is ignored; an empty line ends
 * the event, which is dropped when it carried no `data`.
 */
export function createSseParser(onMessage: (message: SseMessage) => void): SseParser {
  let pending = ''
  // The last chunk ended on `\r`: a `\n` opening the next one belongs to the same line break.
  let skipLineFeed = false
  let event = ''
  let data: string[] = []
  let lastId: string | undefined

  const dispatch = () => {
    if (data.length > 0) {
      onMessage({ event: event || 'message', data: data.join('\n'), id: lastId })
    }
    event = ''
    data = []
  }

  const line = (text: string) => {
    if (text === '') return dispatch()
    if (text.startsWith(':')) return
    const colon = text.indexOf(':')
    const field = colon === -1 ? text : text.slice(0, colon)
    let value = colon === -1 ? '' : text.slice(colon + 1)
    if (value.startsWith(' ')) value = value.slice(1)
    if (field === 'event') event = value
    else if (field === 'data') data.push(value)
    else if (field === 'id' && !value.includes('\0')) lastId = value
  }

  return {
    push(chunk) {
      let text = chunk
      if (skipLineFeed && text.startsWith('\n')) text = text.slice(1)
      if (text.length > 0) skipLineFeed = false
      pending += text
      let start = 0
      for (let i = 0; i < pending.length; i++) {
        const c = pending[i]
        if (c !== '\n' && c !== '\r') continue
        line(pending.slice(start, i))
        if (c === '\r') {
          if (i + 1 < pending.length) {
            if (pending[i + 1] === '\n') i++
          } else {
            skipLineFeed = true
          }
        }
        start = i + 1
      }
      pending = pending.slice(start)
    },
  }
}
