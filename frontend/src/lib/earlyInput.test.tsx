import { act, useState } from 'react'
import { hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { replayEarlyInput } from './earlyInput'

// docs/LEDGER_*.md WEB-374: typed in the server markup, before React adopts it.

let root: Root | undefined

afterEach(() => {
  act(() => root?.unmount())
  root = undefined
  document.body.replaceChildren()
})

function Form({ onSend }: { onSend: (values: unknown) => void }) {
  const [email, setEmail] = useState('')
  const [text, setText] = useState('old')
  const [terms, setTerms] = useState(false)
  return (
    <form>
      <input name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <textarea value={text} onChange={(e) => setText(e.target.value)} />
      <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
      <button type="button" onClick={() => onSend({ email, text, terms })}>
        send
      </button>
    </form>
  )
}

function hydrateAfter(early: (host: HTMLElement) => void) {
  const onSend = vi.fn()
  const host = document.createElement('div')
  host.innerHTML = renderToString(<Form onSend={onSend} />)
  document.body.append(host)
  early(host)
  act(() => {
    root = hydrateRoot(host, <Form onSend={onSend} />)
  })
  return { host, onSend }
}

const fieldsOf = (host: HTMLElement) => ({
  email: host.querySelector<HTMLInputElement>('input[name="email"]')!,
  text: host.querySelector('textarea')!,
  terms: host.querySelector<HTMLInputElement>('input[type="checkbox"]')!,
})

describe('replayEarlyInput', () => {
  it('gives React the text typed and the box ticked before hydration', () => {
    const { host, onSend } = hydrateAfter((h) => {
      const f = fieldsOf(h)
      f.email.value = 'a@b.test'
      f.text.value = ''
      f.terms.checked = true
    })
    const f = fieldsOf(host)
    act(() => {
      const early = new Map<HTMLInputElement | HTMLTextAreaElement, string | boolean>([
        [f.email, 'a@b.test'],
        [f.text, ''],
        [f.terms, true],
      ])
      expect(replayEarlyInput(early)).toBe(true)
    })
    expect(f.email.value).toBe('a@b.test')
    expect(f.terms.checked).toBe(true)
    act(() => host.querySelector('button')!.click())
    expect(onSend).toHaveBeenCalledWith({ email: 'a@b.test', text: '', terms: true })
  })

  it('leaves alone a field that is gone, and says nothing was given back', () => {
    const gone = document.createElement('input')
    expect(replayEarlyInput(new Map([[gone, 'x']]))).toBe(false)
    expect(gone.value).toBe('')
  })
})
