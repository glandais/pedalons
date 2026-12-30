import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

import { useAuthStore } from '@/store/authStore'
import { DepartureBlock } from './DepartureBlock'
import { FormattedDateTime } from './FormattedDate'

/** The zone Chrome answers when it cannot tell the system's: its own `Intl` then refuses it. */
function browserAnswers(timeZone: string) {
  const real = Intl.DateTimeFormat.prototype.resolvedOptions
  vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockImplementation(function (
    this: Intl.DateTimeFormat
  ) {
    return { ...real.call(this), timeZone }
  })
}

// docs/LEDGER_*.md WEB-430: « Invalid time value » took the whole ride page down.
describe('a browser that does not know its own timezone', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    useAuthStore.setState({ user: null })
  })

  it('reads the departure in the ride’s zone, and says nothing of the reader’s clock', () => {
    browserAnswers('Etc/Unknown')
    render(
      <MantineProvider>
        <DepartureBlock date="2026-04-11T07:00:00Z" zone="Europe/Paris" />
      </MantineProvider>
    )
    const block = screen.getByRole('region', { name: 'Date et heure de départ' })
    expect(block.textContent).toContain('Départ 09:00')
    expect(block.textContent).not.toContain('chez vous')
  })

  it('reads a timestamp in UTC', () => {
    browserAnswers('Etc/Unknown')
    const { container } = render(<FormattedDateTime date="2026-04-11T07:00:00Z" />)
    expect(container.textContent).toContain('07:00')
  })

  it('gives the device’s zone when the preference is one the browser refuses', () => {
    useAuthStore.setState({ user: { timezone: 'Etc/Unknown' } } as never)
    const { container } = render(<FormattedDateTime date="2026-04-11T07:00:00Z" />)
    expect(container.textContent).toContain('09:00')
  })
})
