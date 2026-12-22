import { describe, expect, it } from 'vitest'
import { AxiosError } from 'axios'
import { ApiClientError } from './apiError'
import { isUnreadOffline, readState } from './listQuery'

const read = { isPending: false, isPaused: false, isError: false, error: null }

describe('isUnreadOffline (WEB-397)', () => {
  const unread = { ...read, data: undefined }

  it('a read held back, or one that got no answer, has not been read', () => {
    expect(isUnreadOffline({ ...unread, isPending: true, isPaused: true })).toBe(true)
    const error = new AxiosError('Network Error', 'ERR_NETWORK')
    expect(isUnreadOffline({ ...unread, isError: true, error })).toBe(true)
  })

  it('a server failure, a re-read over data and a disabled query are not', () => {
    const failure = new ApiClientError(500, { code: 'INTERNAL_ERROR', message: '' } as never)
    expect(isUnreadOffline({ ...unread, isError: true, error: failure })).toBe(false)
    expect(isUnreadOffline({ ...unread, data: {}, isPaused: true })).toBe(false)
    expect(isUnreadOffline({ ...unread, isPending: true })).toBe(false)
  })
})

describe('readState (WEB-390)', () => {
  it('a first read under way is loading', () => {
    expect(readState({ ...read, isPending: true })).toEqual({
      isLoading: true,
      isError: false,
      error: null,
    })
  })

  it('a failed read is an error', () => {
    const error = new Error('500')
    expect(readState({ ...read, isError: true, error })).toEqual({
      isLoading: false,
      isError: true,
      error,
    })
  })

  it('a read held back offline with nothing to show is an error, not an empty list', () => {
    expect(readState({ ...read, isPending: true, isPaused: true })).toMatchObject({
      isLoading: false,
      isError: true,
    })
  })

  it('a re-read held back offline leaves what is already shown', () => {
    expect(readState({ ...read, isPaused: true })).toMatchObject({
      isLoading: false,
      isError: false,
    })
  })
})
