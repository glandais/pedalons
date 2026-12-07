import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { HydrationMarker } from './HydrationMarker'

/** The real inline script of index.html: the one that holds an early press (WEB-36). */
const template = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8')
const script = [...template.matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .map((m) => m[1])
  .find((code) => code.includes('__releaseEarlyClick'))!

/** A press as the browser sends it: the script ignores the ones a page makes itself. */
function press(target: Element) {
  const event = new MouseEvent('click', { bubbles: true, cancelable: true })
  const trusted = new Proxy(event, {
    get: (e, key) => {
      if (key === 'isTrusted') return true
      if (key === 'target') return target
      const value = Reflect.get(e, key, e) as unknown
      return typeof value === 'function' ? value.bind(e) : value
    },
  })
  hold(trusted)
  return event
}
let hold: (event: Event) => void

beforeEach(() => {
  const add = vi.spyOn(window, 'addEventListener')
  new Function(script)()
  hold = add.mock.calls.find(([type]) => type === 'click')![1] as (event: Event) => void
  add.mockRestore()
})

afterEach(() => {
  cleanup()
  window.__releaseEarlyClick?.()
  delete window.__releaseEarlyClick
  delete document.documentElement.dataset.hydrated
  document.body.replaceChildren()
})

function button(onClick: () => void, html = '<button><span>x</span></button>') {
  const host = document.createElement('div')
  host.innerHTML = html
  document.body.append(host)
  host.firstElementChild!.addEventListener('click', onClick)
  return host.firstElementChild!
}

describe('HydrationMarker and the early press (WEB-36)', () => {
  it('presses once, after the commit, a button pressed twice before it', () => {
    const onClick = vi.fn()
    const target = button(onClick)
    expect(press(target.firstElementChild!).defaultPrevented).toBe(true)
    press(target)
    expect(onClick).not.toHaveBeenCalled()
    render(<HydrationMarker />)
    expect(document.documentElement.dataset.hydrated).toBe('true')
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('leaves a link to the browser, and forgets the button pressed before it', () => {
    const onClick = vi.fn()
    press(button(onClick))
    expect(press(button(vi.fn(), '<a href="/x">x</a>')).defaultPrevented).toBe(false)
    render(<HydrationMarker />)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('leaves alone a button that is gone', () => {
    const onClick = vi.fn()
    const target = button(onClick)
    press(target)
    target.remove()
    render(<HydrationMarker />)
    expect(onClick).not.toHaveBeenCalled()
  })
})
