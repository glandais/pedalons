import { describe, expect, it } from 'vitest'
import { parseUnitSystem } from './preferencesStore'

// docs/LEDGER_*.md API-103: a third system, UK, read back from storage or the server.
describe('parseUnitSystem', () => {
  it('knows the three systems', () => {
    expect(parseUnitSystem('METRIC')).toBe('METRIC')
    expect(parseUnitSystem('IMPERIAL')).toBe('IMPERIAL')
    expect(parseUnitSystem('UK')).toBe('UK')
  })

  it('reads anything else as metric', () => {
    expect(parseUnitSystem(null)).toBe('METRIC')
    expect(parseUnitSystem(undefined)).toBe('METRIC')
    expect(parseUnitSystem('')).toBe('METRIC')
    expect(parseUnitSystem('uk')).toBe('METRIC')
    expect(parseUnitSystem('NAUTICAL')).toBe('METRIC')
  })
})
