import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import type { ListRoutesParams } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
const calls: { params: ListRoutesParams; enabled?: boolean }[] = []
vi.mock('@/api/endpoints/routes/routes', () => ({
  useListRoutes: (
    _team: string,
    params: ListRoutesParams,
    options: { query: { enabled?: boolean } }
  ) => {
    calls.push({ params, enabled: options.query.enabled })
    return {
      data: {
        total: 1,
        routes: [
          {
            id: 'r1',
            slug: 'lac',
            name: 'Tour du lac',
            distance: 50_000,
            elevationGain: 500,
            media: { markdown: '', assets: {} },
          },
        ],
      },
      isPending: false,
    }
  },
}))

import { RoutePickerModal } from './RoutePickerModal'

const renderModal = (props: Partial<React.ComponentProps<typeof RoutePickerModal>> = {}) =>
  render(
    <MantineProvider>
      <RoutePickerModal isOpen onClose={() => {}} onSelect={() => {}} teamSlug="club" {...props} />
    </MantineProvider>
  )

describe('RoutePickerModal', () => {
  beforeEach(() => {
    calls.length = 0
  })
  afterEach(cleanup)

  it('asks for nothing while closed', () => {
    renderModal({ isOpen: false })
    expect(calls.every((call) => call.enabled === false)).toBe(true)
  })

  it('lists every route of the team but the deleted ones, and gives the one chosen', () => {
    const onSelect = vi.fn()
    renderModal({ onSelect })
    expect(calls.at(-1)).toEqual({
      params: { page: 0, size: 20, search: undefined, excludeDeleted: true },
      enabled: true,
    })
    fireEvent.click(screen.getByText('Tour du lac'))
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ slug: 'lac' }))
  })

  it('takes the current route off', () => {
    const onSelect = vi.fn()
    renderModal({ onSelect, selectedRouteSlug: 'lac' })
    fireEvent.click(screen.getByRole('button', { name: 'Retirer le parcours' }))
    expect(onSelect).toHaveBeenCalledWith(null)
  })
})
