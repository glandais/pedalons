import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { RideDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (k: string) => k, i18n: { language: 'fr' } }),
}))

const state = vi.hoisted(() => ({
  mutate: vi.fn(),
  attach: vi.fn(),
  restore: vi.fn(),
  ride: undefined as unknown,
  templates: [] as Array<{ name: string }>,
  routeSlugs: new Set<string>(),
  losses: { routes: 0, leaders: 0 },
}))
vi.mock('@/api/endpoints/teams/teams', () => ({
  useGetTeam: () => ({ data: { enableGroupLeader: true } }),
}))
vi.mock('@/pages/ride/rideFormData', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/pages/ride/rideFormData')>()),
  useRideCopyKeep: () => ({
    keep: { routeSlugs: state.routeSlugs, leaderIds: new Set(['u1']) },
    loading: false,
    losses: state.losses,
  }),
}))
vi.mock('@/api/endpoints/rides/rides', () => ({
  useGetRide: () => ({ data: state.ride, isError: false }),
  useUpdateRide: () => ({ mutate: state.attach, isPending: false }),
  getGetRideQueryKey: (team: string, slug: string) => ['ride', team, slug],
}))
vi.mock('@/api/endpoints/ride-templates/ride-templates', () => ({
  useCreateTemplate: () => ({ mutate: state.mutate, isPending: false }),
  useListTemplates: () => ({ data: { templates: state.templates } }),
  useUpdateTemplate: () => ({ mutate: state.restore, isPending: false }),
  getListTemplatesQueryKey: (slug: string) => ['templates', slug],
}))

import { SaveAsTemplateModal } from './SaveAsTemplateModal'

const RIDE = {
  id: 'r1',
  slug: 'social-47',
  name: 'Social ride #47',
  visibility: 'PUBLIC',
  version: 7,
  dateTime: '2026-11-28T08:30:00Z',
  timezone: 'Europe/Paris',
  status: 'PUBLISHED',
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
    state.attach = vi.fn()
    state.restore = vi.fn()
    state.templates = []
    state.routeSlugs = new Set(['monts'])
    state.losses = { routes: 0, leaders: 0 }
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

  it("creates the template with the groups' captains and routes", () => {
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
          routeSlug: 'monts',
          leaderId: 'u1',
        },
      ],
      tagIds: ['tag1'],
      // The ride's own number: attaching it raises the counter to 48
      nextNumber: 47,
      startPlaceId: 'p1',
      endPlaceId: 'p2',
    })
  })

  it('leaves the routes out when unchecked, the restore too', () => {
    setup()
    fireEvent.click(screen.getByLabelText(/rides.saveAsTemplate.keepRoutes$/))
    fireEvent.click(screen.getByText('rides.saveAsTemplate.submit'))
    expect(state.mutate.mock.calls[0][0].data.groups[0]).toMatchObject({
      routeSlug: undefined,
      leaderId: 'u1',
    })
    state.mutate.mock.calls[0][1].onSuccess({ id: 'tpl9', slug: 'social-ride' })
    state.attach.mock.calls[0][1].onError()
    expect(state.restore.mock.calls[0][0].data.groups[0].routeSlug).toBeUndefined()
  })

  it('offers no choice without a route to keep, and says what is lost', () => {
    state.routeSlugs = new Set()
    state.losses = { routes: 1, leaders: 0 }
    setup()
    expect(screen.queryByLabelText(/rides.saveAsTemplate.keepRoutes$/)).toBeNull()
    expect(screen.getByTestId('save-as-template-losses')).toBeTruthy()
  })

  it('attaches the ride to the created template, with the version it read (WEB-269)', () => {
    setup()
    fireEvent.click(screen.getByText('rides.saveAsTemplate.submit'))
    state.mutate.mock.calls[0][1].onSuccess({ id: 'tpl9' })
    expect(state.attach).toHaveBeenCalledTimes(1)
    const { rideSlug, data } = state.attach.mock.calls[0][0]
    expect(rideSlug).toBe('social-47')
    expect(data).toMatchObject({ templateId: 'tpl9', expectedVersion: 7, tagIds: undefined })
  })

  it('puts the template counter back to the typed number when the ride cannot be attached (WEB-269)', () => {
    setup()
    fireEvent.click(screen.getByText('rides.saveAsTemplate.submit'))
    state.mutate.mock.calls[0][1].onSuccess({ id: 'tpl9', slug: 'social-ride' })
    state.attach.mock.calls[0][1].onError()
    expect(state.restore).toHaveBeenCalledTimes(1)
    const { templateSlug, data } = state.restore.mock.calls[0][0]
    expect(templateSlug).toBe('social-ride')
    expect(data.nextNumber).toBe(48)
  })

  it('writes the ride time into a group that has none of its own (WEB-269)', () => {
    state.ride = { ...RIDE, groups: [{ id: 'g1', name: 'A', sortOrder: 0 }] }
    setup()
    fireEvent.click(screen.getByText('rides.saveAsTemplate.submit'))
    expect(state.mutate.mock.calls[0][0].data.groups[0].time).toBe('09:30')
  })

  it('warns of a template with the same name, without forbidding it (WEB-269)', () => {
    state.templates = [{ name: 'social RIDE' }]
    setup()
    expect(screen.getByTestId('save-as-template-homonym')).toBeTruthy()
    fireEvent.click(screen.getByText('rides.saveAsTemplate.submit'))
    expect(state.mutate).toHaveBeenCalledTimes(1)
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
