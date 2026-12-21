import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import type { i18n as I18n } from 'i18next'
import { MantineProvider } from '@mantine/core'
import { MAP_PALETTE } from '@/lib/mapColors.generated'
import { createServerI18n } from '@/i18n'
import type { MatchFlag, MatchOutcome } from '@/lib/plannerMatch'
import { matchFlagStyle, MATCH_FLAG_KINDS } from './matchFlagStyle'
import { PlannerMatchSummary } from './PlannerMatchSummary'

const basemap = vi.hoisted(() => ({ dark: false }))
vi.mock('@/hooks/useMapStyle', () => ({ useMapStyle: () => ({ darkBasemap: basemap.dark }) }))

const pointer = vi.hoisted(() => ({ coarse: false }))
vi.mock('@/hooks/useResponsive', () => ({ useMediaMatch: () => pointer.coarse }))

let fr: I18n
let en: I18n
beforeAll(async () => {
  fr = await createServerI18n('fr')
  en = await createServerI18n('en')
})
afterEach(() => {
  cleanup()
  basemap.dark = false
  pointer.coarse = false
})

const flag = (kind: MatchFlag['kind']): MatchFlag => ({
  kind,
  line: [
    [5, 45],
    [5.001, 45],
  ],
  lengthM: 80,
})

function show(outcome: MatchOutcome, i18n = fr, onDismiss = vi.fn()) {
  render(
    <MantineProvider>
      <I18nextProvider i18n={i18n}>
        <PlannerMatchSummary outcome={outcome} onDismiss={onDismiss} />
      </I18nextProvider>
    </MantineProvider>
  )
  return { onDismiss }
}

describe('PlannerMatchSummary (WEB-350)', () => {
  it('tells one line per kind, with its count and what it means', () => {
    show({
      fitted: 1,
      kept: 0,
      flags: [
        flag('ON_FOOT'),
        flag('DETOUR'),
        flag('DETOUR'),
        flag('WRONG_WAY'),
        flag('OFF_NETWORK'),
      ],
    })
    const summary = screen.getByTestId('planner-match-summary')
    expect(within(summary).getByText(/1 passage à pied.*descendez du vélo/)).toBeTruthy()
    expect(within(summary).getByText(/1 passage à contresens/)).toBeTruthy()
    expect(within(summary).getByText(/1 passage hors des routes connues/)).toBeTruthy()
    expect(within(summary).getByText(/2 détours/)).toBeTruthy()
    expect(summary.querySelectorAll('[data-flag-kind]')).toHaveLength(4)
    // No stretch kept as geometry: nothing about one-way streets unchecked
    expect(screen.queryByTestId('planner-match-kept')).toBeNull()
  })

  it('says so when nothing was flagged, and tells the portions kept as geometry', () => {
    show({ fitted: 2, kept: 3, flags: [] })
    expect(screen.getByText('Aucun passage signalé.')).toBeTruthy()
    expect(screen.getByTestId('planner-match-kept').textContent).toMatch(
      /3 portions gardées telles quelles/
    )
  })

  it('speaks English, in the plural', () => {
    show({ fitted: 1, kept: 0, flags: [flag('DETOUR'), flag('DETOUR')] }, en)
    expect(screen.getByText(/2 detours: added to respect one-way streets/)).toBeTruthy()
  })

  it('is dismissed by its cross', () => {
    const { onDismiss } = show({ fitted: 1, kept: 0, flags: [] })
    fireEvent.click(screen.getByRole('button', { name: 'Fermer le résumé' }))
    expect(onDismiss).toHaveBeenCalledOnce()
  })

  it('has a 44 px cross on a finger, 36 px on a mouse', () => {
    const size = () =>
      (
        screen.getByRole('button', { name: 'Fermer le résumé' }) as HTMLElement
      ).style.getPropertyValue('--ai-size')
    show({ fitted: 1, kept: 0, flags: [] })
    expect(size()).toContain('2.25rem')
    cleanup()
    pointer.coarse = true
    show({ fitted: 1, kept: 0, flags: [] })
    expect(size()).toContain('2.75rem')
  })

  it('writes the portions kept as geometry in the warning text colour', () => {
    show({ fitted: 1, kept: 2, flags: [] })
    const kept = screen.getByTestId('planner-match-kept')
    expect(kept.getAttribute('style') ?? '').toContain('--mantine-color-warning-text')
  })

  it('dashes the swatch of a way round, of a stretch left as drawn and of one on foot', () => {
    show({ fitted: 1, kept: 0, flags: MATCH_FLAG_KINDS.map(flag) })
    const dashedKinds = [...document.querySelectorAll('[data-flag-kind]')]
      .filter((row) => row.querySelector('[data-dashed]'))
      .map((row) => row.getAttribute('data-flag-kind'))
    expect(dashedKinds.sort()).toEqual(['DETOUR', 'OFF_NETWORK', 'ON_FOOT'])
  })
})

describe('matchFlagStyle (WEB-350)', () => {
  it.each(['light', 'dark'] as const)(
    'reads the palette of the %s basemap, no colour of its own',
    (tone) => {
      const palette = MAP_PALETTE[tone]
      const known = new Set<string>([
        ...Object.values(palette.roles),
        ...palette.multiTrack,
        palette.casing,
      ])
      for (const kind of MATCH_FLAG_KINDS) {
        expect(known.has(matchFlagStyle(palette, kind).color)).toBe(true)
      }
      // Four kinds, told apart by colour and dash: no two alike
      const looks = MATCH_FLAG_KINDS.map((kind) => {
        const { color, dashed } = matchFlagStyle(palette, kind)
        return `${color}/${dashed}`
      })
      expect(new Set(looks).size).toBe(4)
      // Never the colour of the trace itself, nor a marker's (`end` is a line colour nowhere)
      for (const kind of MATCH_FLAG_KINDS) {
        expect(matchFlagStyle(palette, kind).color).not.toBe(palette.roles.track)
        expect(matchFlagStyle(palette, kind).color).not.toBe(palette.roles.end)
      }
      // The two one-way streets kept share a role that the colour check keeps apart from the rest
      expect(matchFlagStyle(palette, 'ON_FOOT' as never).color).toBe(palette.roles.matchOneWay)
      expect(matchFlagStyle(palette, 'WRONG_WAY' as never).color).toBe(palette.roles.matchOneWay)
    }
  )
})
