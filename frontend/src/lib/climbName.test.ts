import { describe, it, expect } from 'vitest'
import type { TFunction } from 'i18next'
import { climbLabel, climbName } from './climbName'

const t = ((key: string, o?: Record<string, unknown>) =>
  key === 'routes.detail.climbs.nameTo'
    ? `Climb to ${o?.place}`
    : `Climb ${o?.number}`) as unknown as TFunction

const village = { name: 'Côte de Domme', namePlace: 'Domme', nameKind: 'COTE' as const }
const peak = {
  name: 'Montée du Moucherotte',
  namePlace: 'Le Moucherotte',
  nameKind: 'MONTEE' as const,
}

describe('climbName', () => {
  it('shows the French name as it is in French', () => {
    expect(climbName(village, t, 'fr')).toBe('Côte de Domme')
    expect(climbName(village, t, 'fr-FR')).toBe('Côte de Domme')
  })
  it('words the climb itself in English, for both kinds', () => {
    expect(climbName(village, t, 'en')).toBe('Climb to Domme')
    expect(climbName(peak, t, 'en')).toBe('Climb to Le Moucherotte')
  })
  it('keeps name where the structured fields are missing', () => {
    expect(climbName({ name: 'Col du Galibier' }, t, 'en')).toBe('Col du Galibier')
    expect(climbName({}, t, 'en')).toBeUndefined()
  })
  it('falls back on the numbered label for an unnamed climb', () => {
    expect(climbLabel({}, 3, t, 'en')).toBe('Climb 3')
    expect(climbLabel(village, 3, t, 'en')).toBe('Climb to Domme')
  })
})
