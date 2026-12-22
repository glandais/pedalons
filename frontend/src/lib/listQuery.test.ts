import { describe, expect, it } from 'vitest'
import { readState } from './listQuery'

const read = { isPending: false, isPaused: false, isError: false, error: null }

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
