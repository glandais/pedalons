import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MantineProvider } from '@mantine/core'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const mutate = vi.hoisted(() => vi.fn())
vi.mock('@/api/endpoints/users/users', () => ({
  getGetMeQueryKey: () => ['/api/users/me'],
  useUpdateMyPreferences: () => ({ mutate, isPending: false }),
}))
vi.mock('@/utils/timezones', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/utils/timezones')>()),
  useBrowserTimezone: () => 'Europe/Paris',
}))

import { TimezonePreference } from './TimezonePreference'

function renderPreference(timezone: string | null) {
  render(
    <MantineProvider env="test">
      <QueryClientProvider client={new QueryClient()}>
        <TimezonePreference timezone={timezone} />
      </QueryClientProvider>
    </MantineProvider>
  )
  // Mantine also labels the dropdown list: keep the visible input.
  return screen
    .getAllByLabelText('Fuseau horaire')
    .find((el) => el instanceof HTMLInputElement && el.type !== 'hidden') as HTMLInputElement
}

describe('TimezonePreference (API-258)', () => {
  beforeEach(() => mutate.mockReset())
  afterEach(cleanup)

  it("selects « Fuseau de l'appareil » while no zone is chosen, listed once", () => {
    const input = renderPreference(null)
    expect(input.value).toBe("Fuseau de l'appareil")
    expect(screen.getByText("Fuseau de l'appareil : Europe/Paris")).toBeTruthy()
    fireEvent.click(input)
    expect(screen.getAllByRole('option', { name: "Fuseau de l'appareil" })).toHaveLength(1)
  })

  it('clears a chosen zone by sending an empty string', () => {
    const input = renderPreference('Asia/Tokyo')
    fireEvent.click(input)
    fireEvent.click(screen.getByRole('option', { name: "Fuseau de l'appareil" }))
    expect(mutate).toHaveBeenCalledWith({ data: { timezone: '' } }, expect.anything())
  })
})
