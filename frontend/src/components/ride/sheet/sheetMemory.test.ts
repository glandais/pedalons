import { beforeEach, describe, expect, it } from 'vitest'
import { forgetCreatedHere, loadCreatedHere, moveCreatedHere, saveCreatedHere } from './sheetMemory'

const made = new Map([['route-1', { name: 'Route 1', canDelete: true }]])

beforeEach(() => sessionStorage.clear())

describe('sheetMemory', () => {
  it('gives a ride back the routes made for it', () => {
    saveCreatedHere('r1', made)
    expect(loadCreatedHere('r1')).toEqual(made)
    expect(loadCreatedHere('r2').size).toBe(0)
  })

  it('starts a new ride empty, whatever a left creation kept', () => {
    saveCreatedHere(undefined, made)
    expect(loadCreatedHere(undefined).size).toBe(0)
  })

  it('moves what was made before the ride existed under its id', () => {
    saveCreatedHere(undefined, made)
    moveCreatedHere('r1')
    expect(loadCreatedHere('r1')).toEqual(made)
    expect(sessionStorage.length).toBe(1)
  })

  it('forgets a ride once it is deleted, and an emptied memory leaves nothing', () => {
    saveCreatedHere('r1', made)
    forgetCreatedHere('r1')
    expect(loadCreatedHere('r1').size).toBe(0)
    saveCreatedHere('r1', made)
    saveCreatedHere('r1', new Map())
    expect(sessionStorage.length).toBe(0)
  })
})
