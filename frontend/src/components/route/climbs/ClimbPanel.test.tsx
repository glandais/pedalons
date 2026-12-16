import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { ClimbPanel, PUBLICATION_COLUMN_WIDE } from './ClimbPanel'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

/** Only the given query matches. */
const matching = (query: string) =>
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (q) =>
      ({
        matches: q === query,
        media: q,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList
  )

const panel = (props: Partial<React.ComponentProps<typeof ClimbPanel>> = {}) =>
  render(
    <MantineProvider>
      <ClimbPanel opened label="Col" onClose={() => {}} {...props}>
        <span data-testid="content" />
      </ClimbPanel>
    </MantineProvider>
  )

describe('ClimbPanel (WEB-339, WEB-340)', () => {
  it('is a column of the width of the page side, with no height of its own', () => {
    matching(PUBLICATION_COLUMN_WIDE)
    panel({ placement: 'column', wideQuery: PUBLICATION_COLUMN_WIDE })
    const region = screen.getByTestId('climb-panel')
    expect(region.getAttribute('role')).toBe('region')
    expect(region.getAttribute('aria-label')).toBe('Col')
    expect(region.style.width).toBe('')
    expect(region.style.maxHeight).toBe('')
    expect(region.style.flexShrink).toBe('')
  })

  it('is a fixed column beside the map by default', () => {
    matching('(min-width: 62em)')
    panel({ mapHeight: '500px' })
    expect(screen.getByTestId('climb-panel').style.flexShrink).toBe('0')
  })

  it('follows its own query: a sheet below the threshold', () => {
    // Wide for the route page's 62em, not for the column's 64em
    matching('(min-width: 62em)')
    panel({ placement: 'column', wideQuery: PUBLICATION_COLUMN_WIDE })
    expect(screen.queryByRole('region')).toBeNull()
    expect(screen.getByTestId('content')).toBeTruthy()
  })

  it('names the sheet without a heading of its own: the detail has one', () => {
    matching('none')
    panel()
    expect(screen.getByRole('dialog', { name: 'Col' })).toBeTruthy()
    expect(screen.queryByRole('heading')).toBeNull()
  })
})
