import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { MantineProvider } from '@mantine/core'
import type { RideRequest, TeamDetailDto } from '@/api/dto'
import type { RideFormProps } from './form/rideFormTypes'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
vi.mock('./RideEditor', () => ({
  RideEditor: ({ reportDirty }: RideFormProps) => (
    <button data-testid="editor" onClick={() => reportDirty?.(true)}>
      editor
    </button>
  ),
}))
vi.mock('./sheet/RideSheet', () => ({ RideSheet: () => <div data-testid="sheet" /> }))

// The setup file replaces localStorage by inert mocks: a real in-memory one for this test.
vi.stubGlobal('localStorage', memoryStorage())

import { memoryStorage } from '@/test/memoryStorage'
import { RIDE_SHEET_FLAG_KEY } from '@/lib/rideSheetFlag'
import { useRideSheetFlag } from '@/hooks/useRideSheetFlag'
import { RideFormChooser } from './RideFormChooser'

function Harness() {
  const [sheet, setSheet] = useRideSheetFlag()
  return (
    <RideFormChooser
      sheet={sheet}
      onSwitch={setSheet}
      team={{ slug: 't' } as unknown as TeamDetailDto}
      teamSlug="t"
      initialValues={{} as RideRequest}
      onSubmit={vi.fn()}
      onCancel={vi.fn()}
      isPending={false}
    />
  )
}

const renderHarness = () =>
  render(
    <MantineProvider>
      <Harness />
    </MantineProvider>
  )

afterEach(() => {
  cleanup()
  localStorage.clear()
})

describe('RideFormChooser', () => {
  it('shows the sheet by default, and the way back to the previous form (WEB-256)', async () => {
    renderHarness()
    expect(await screen.findByTestId('sheet')).toBeTruthy()
    expect(screen.getByTestId('ride-sheet-leave')).toBeTruthy()
  })

  it('goes back to the previous form, remembered, and to the sheet again', async () => {
    renderHarness()
    await screen.findByTestId('sheet')
    fireEvent.click(screen.getByTestId('ride-sheet-leave'))
    expect(await screen.findByTestId('editor')).toBeTruthy()
    expect(localStorage.getItem(RIDE_SHEET_FLAG_KEY)).toBe('0')
    fireEvent.click(screen.getByText('Essayer la nouvelle feuille'))
    expect(await screen.findByTestId('sheet')).toBeTruthy()
    expect(localStorage.getItem(RIDE_SHEET_FLAG_KEY)).toBeNull()
  })

  it('keeps the previous form for a browser that chose it', () => {
    localStorage.setItem(RIDE_SHEET_FLAG_KEY, '0')
    renderHarness()
    expect(screen.getByTestId('editor')).toBeTruthy()
  })

  it('renders a loader on the server, never the sheet nor the previous form', () => {
    localStorage.setItem(RIDE_SHEET_FLAG_KEY, '0')
    const html = renderToString(
      <MantineProvider>
        <Harness />
      </MantineProvider>
    )
    expect(html).not.toContain('data-testid="editor"')
    expect(html).not.toContain('data-testid="sheet"')
    expect(html).toContain('ride-sheet-leave')
  })
})

describe('RideFormChooser, leaving what is unsaved (WEB-266)', () => {
  function Switch({ sheet, isDirty }: { sheet: boolean; isDirty?: () => boolean }) {
    const onSwitch = vi.fn()
    switched = onSwitch
    return (
      <RideFormChooser
        sheet={sheet}
        onSwitch={onSwitch}
        isDirty={isDirty}
        team={{ slug: 't' } as unknown as TeamDetailDto}
        teamSlug="t"
        initialValues={{} as RideRequest}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
        isPending={false}
      />
    )
  }
  let switched = vi.fn()
  const renderSwitch = (sheet: boolean, isDirty?: () => boolean) =>
    render(
      <MantineProvider>
        <Switch sheet={sheet} isDirty={isDirty} />
      </MantineProvider>
    )

  it('switches at once when nothing is unsaved', async () => {
    renderSwitch(true, () => false)
    await screen.findByTestId('sheet')
    fireEvent.click(screen.getByTestId('ride-sheet-leave'))
    expect(switched).toHaveBeenCalledWith(false)
  })

  it('asks before leaving a sheet that holds something unsaved, and switches on confirmation', async () => {
    renderSwitch(true, () => true)
    await screen.findByTestId('sheet')
    fireEvent.click(screen.getByTestId('ride-sheet-leave'))
    expect(switched).not.toHaveBeenCalled()
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Changer de formulaire' }))
    expect(switched).toHaveBeenCalledWith(false)
  })

  it('asks before leaving the previous form once its fields differ from what it opened with', async () => {
    renderSwitch(false)
    fireEvent.click(screen.getByTestId('ride-sheet-try'))
    expect(switched).toHaveBeenCalledWith(true)
    switched.mockClear()
    fireEvent.click(screen.getByTestId('editor'))
    fireEvent.click(screen.getByTestId('ride-sheet-try'))
    expect(switched).not.toHaveBeenCalled()
    expect(await screen.findByRole('dialog')).toBeTruthy()
  })
})
