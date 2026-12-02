import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { RideDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (k: string) => k, i18n: { language: 'fr' } }),
}))

const state = vi.hoisted(() => ({ mutate: vi.fn(), ride: undefined as unknown }))
vi.mock('@/api/endpoints/rides/rides', () => ({
  useGetRide: () => ({ data: state.ride, isError: false }),
}))
vi.mock('@/api/endpoints/ride-templates/ride-templates', () => ({
  useCreateTemplate: () => ({ mutate: state.mutate, isPending: false }),
  getListTemplatesQueryKey: (slug: string) => ['templates', slug],
}))

import { SaveAsTemplateModal } from './SaveAsTemplateModal'

const RIDE = {
  id: 'r1',
  slug: 'social-47',
  name: 'Social ride #47',
  visibility: 'PUBLIC',
  media: { markdown: 'Texte', assets: {} },
  startPlace: { id: 'p1' },
  endPlace: { id: 'p2' },
  tags: [{ id: 'tag1' }],
  groups: [
    { id: 'g1', name: 'A', sortOrder: 0, time: '09:30', routeSlug: 'monts', leader: { id: 'u1' } },
  ],
} as unknown as RideDto

function setup() {
  render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <SaveAsTemplateModal teamSlug="velo" rideSlug="social-47" opened onClose={() => {}} />
      </QueryClientProvider>
    </MantineProvider>
  )
}

describe('SaveAsTemplateModal', () => {
  beforeEach(() => {
    state.ride = RIDE
    state.mutate = vi.fn()
  })
  afterEach(cleanup)

  it('prefills the name and the next number from « … #47 »', () => {
    setup()
    expect((screen.getByLabelText(/rideTemplates.form.name.label/) as HTMLInputElement).value).toBe(
      'Social ride'
    )
    expect(
      (screen.getByLabelText(/rideTemplates.form.nextNumber.label/) as HTMLInputElement).value
    ).toBe('48')
  })

  it('creates the template without route nor captain', () => {
    setup()
    fireEvent.click(screen.getByText('rides.saveAsTemplate.submit'))
    expect(state.mutate).toHaveBeenCalledTimes(1)
    const { teamSlug, data } = state.mutate.mock.calls[0][0]
    expect(teamSlug).toBe('velo')
    expect(data).toEqual({
      name: 'Social ride',
      markdown: 'Texte',
      visibility: 'PUBLIC',
      status: 'PUBLISHED',
      groups: [
        {
          name: 'A',
          time: '09:30',
          averageSpeed: undefined,
          maxParticipants: undefined,
          practice: undefined,
        },
      ],
      tagIds: ['tag1'],
      nextNumber: 48,
      startPlaceId: 'p1',
      endPlaceId: 'p2',
    })
  })

  it('does not number when the number is cleared', () => {
    setup()
    fireEvent.change(screen.getByLabelText(/rideTemplates.form.nextNumber.label/), {
      target: { value: '' },
    })
    fireEvent.click(screen.getByText('rides.saveAsTemplate.submit'))
    expect(state.mutate.mock.calls[0][0].data.nextNumber).toBeUndefined()
  })
})
