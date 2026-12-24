import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useMemoryStorage } from '@/test/memoryStorage'
import { savePendingJoinLink, takePendingJoinLink } from './pendingJoinLink'

const TOKEN = 'a'.repeat(43)

describe('pendingJoinLink (API-340)', () => {
  let restore: () => void
  beforeEach(() => {
    restore = useMemoryStorage()
  })
  afterEach(() => {
    restore()
    vi.useRealTimers()
  })

  it('hands the token back once', () => {
    savePendingJoinLink(TOKEN)
    expect(takePendingJoinLink()).toBe(TOKEN)
    expect(takePendingJoinLink()).toBeNull()
  })

  it('refuses anything that is not a token, at both ends', () => {
    savePendingJoinLink('//evil.example/path')
    expect(localStorage.getItem('pendingTeamJoinLink')).toBeNull()
    localStorage.setItem(
      'pendingTeamJoinLink',
      JSON.stringify({ token: 'https://evil.example', savedAt: Date.now() })
    )
    expect(takePendingJoinLink()).toBeNull()
  })

  it('ignores a token older than a day', () => {
    vi.useFakeTimers()
    savePendingJoinLink(TOKEN)
    vi.advanceTimersByTime(24 * 60 * 60 * 1000 + 1)
    expect(takePendingJoinLink()).toBeNull()
  })

  it('tolerates a storage that throws', () => {
    const denied = () => {
      throw new Error('denied')
    }
    Object.assign(window.localStorage, { setItem: denied, getItem: denied, removeItem: denied })
    expect(() => savePendingJoinLink(TOKEN)).not.toThrow()
    expect(takePendingJoinLink()).toBeNull()
  })
})
