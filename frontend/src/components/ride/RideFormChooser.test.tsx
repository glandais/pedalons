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
  it('shows the previous form and the way to try the sheet by default', () => {
    renderHarness()
    expect(screen.getByTestId('editor')).toBeTruthy()
    expect(screen.getByText('Essayer la nouvelle feuille')).toBeTruthy()
  })

  it('switches to the sheet, loaded on demand, and back', async () => {
    renderHarness()
    fireEvent.click(screen.getByTestId('ride-sheet-try'))
    expect(await screen.findByTestId('sheet')).toBeTruthy()
    expect(localStorage.getItem(RIDE_SHEET_FLAG_KEY)).toBe('1')
    fireEvent.click(screen.getByText('Revenir à l’ancien formulaire'.replace('’', "'")))
    expect(await screen.findByTestId('editor')).toBeTruthy()
    expect(localStorage.getItem(RIDE_SHEET_FLAG_KEY)).toBeNull()
  })

  it('renders the previous form on the server even when the flag is set', () => {
    localStorage.setItem(RIDE_SHEET_FLAG_KEY, '1')
    const html = renderToString(
      <MantineProvider>
        <Harness />
      </MantineProvider>
    )
    expect(html).toContain('data-testid="editor"')
    expect(html).not.toContain('data-testid="sheet"')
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
