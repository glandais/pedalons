import { describe, expect, it } from 'vitest'
import { addressFromLabel, afterPick } from './placeAddress'

describe('addressFromLabel', () => {
  it('trims and cuts a long label to 200', () => {
    expect(addressFromLabel('  Gare  ')).toBe('Gare')
    expect(addressFromLabel('a'.repeat(250))).toHaveLength(200)
  })
  it('drops the trailing space left by the cut', () => {
    expect(addressFromLabel('a'.repeat(199) + ' bbb')).toBe('a'.repeat(199))
  })
  it('is null under 3 characters', () => {
    expect(addressFromLabel(' ab ')).toBeNull()
  })
})

describe('afterPick', () => {
  it('changes nothing for a too short label', () => {
    expect(afterPick('x', 'ab', null)).toEqual({})
  })
  it('fills a blank or undefined address', () => {
    expect(afterPick(undefined, 'Gare', null)).toEqual({ address: 'Gare' })
    expect(afterPick('  ', 'Gare', null)).toEqual({ address: 'Gare' })
  })
  it('replaces the last auto-fill', () => {
    expect(afterPick('Gare A', 'Gare B', 'Gare A')).toEqual({ address: 'Gare B' })
  })
  it('does nothing when the text already is the label', () => {
    expect(afterPick(' Gare ', 'Gare', null)).toEqual({})
  })
  it('keeps a hand-typed address and offers the label', () => {
    expect(afterPick('Parvis, côté nord', 'Gare', null)).toEqual({ offer: 'Gare' })
  })
})
