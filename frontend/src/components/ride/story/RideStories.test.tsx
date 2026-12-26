import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { RideDto, RideGroupDto, RideGroupStoryDto, RideStoryDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const state = vi.hoisted(() => ({ reports: [] as unknown[] }))

vi.mock('@/api/endpoints/moderation/moderation', () => ({
  useReportContent: () => ({
    isPending: false,
    mutate: (variables: unknown) => state.reports.push(variables),
  }),
}))
vi.mock('@/hooks/useAppName', () => ({ useAppName: () => 'Pédalons' }))
vi.mock('./RideStoryModal', () => ({
  RideStoryModal: ({ group, story }: { group: { id: string }; story?: { version: number } }) => (
    <div data-testid="story-modal">{`${group.id}:${story?.version ?? 'none'}`}</div>
  ),
}))

import { RideStories } from './RideStories'

const group = (id: string, name: string, countParticipants = 12) =>
  ({ id, name, countParticipants, startAt: '2020-10-08T06:40:00Z' }) as RideGroupDto

const story = (overrides: Partial<RideStoryDto> = {}): RideStoryDto => ({
  turnout: 'Une dizaine',
  text: 'Vent de face.\nCafé au retour.',
  author: { id: 'u2', displayName: 'Camille Martin' },
  authorIsLeader: true,
  canReport: false,
  updatedAt: '2020-10-09T08:00:00Z',
  version: 3,
  ...overrides,
})

// `createdBy` is there to be ignored: nothing of the section reads it.
const RIDE = {
  slug: 'sortie',
  createdBy: { id: 'u9', displayName: 'Créatrice' },
  team: { slug: 'np', name: 'N Peloton', role: 'ADMIN' },
  groups: [group('g1', 'Rapide'), group('g2', 'B', 1)],
} as unknown as RideDto

const refetch = vi.fn()

function renderSection(
  groups: RideGroupStoryDto[] | undefined,
  props: { groupId?: string; enabled?: boolean; isError?: boolean } = {}
) {
  return render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <RideStories
          teamSlug="np"
          ride={RIDE}
          groupId={props.groupId}
          enabled={props.enabled ?? true}
          stories={{
            data: groups && { groups },
            isError: !!props.isError,
            refetch,
          }}
        />
      </QueryClientProvider>
    </MantineProvider>
  )
}

const heading = () => screen.queryByRole('heading', { name: 'Après la sortie' })
const cards = () => screen.queryAllByTestId('ride-story')

describe('RideStories (API-347)', () => {
  beforeEach(() => {
    state.reports = []
    refetch.mockClear()
  })
  afterEach(cleanup)

  it.each([
    ['nothing read', undefined, {}],
    ['no group given', [], {}],
    ['a group with neither a text nor the right to write', [{ groupId: 'g1', canEdit: false }], {}],
    ['the read off', [{ groupId: 'g1', canEdit: true }], { enabled: false }],
  ])('has no section with %s', (_, groups, props) => {
    renderSection(groups as RideGroupStoryDto[] | undefined, props)
    expect(heading()).toBeNull()
    expect(cards()).toHaveLength(0)
  })

  it('shows a card with its group, its sign-ups, both texts and the last writer', () => {
    renderSection([{ groupId: 'g1', canEdit: false, story: story() }])
    expect(heading()).toBeTruthy()
    const card = within(cards()[0]!)
    expect(card.getByRole('heading', { name: 'Rapide' })).toBeTruthy()
    expect(card.getByText('12 inscriptions')).toBeTruthy()
    expect(card.getByText('Personnes présentes')).toBeTruthy()
    expect(card.getByText('Une dizaine')).toBeTruthy()
    expect(card.getByText(/Café au retour/).style.whiteSpace).toBe('pre-wrap')
    expect(card.getByText('Camille Martin, capitaine')).toBeTruthy()
    expect(card.queryByRole('button')).toBeNull()
  })

  it('says « organisation » for a writer who was not the captain', () => {
    renderSection([{ groupId: 'g2', canEdit: false, story: story({ authorIsLeader: false }) }])
    expect(screen.getByText('Camille Martin, organisation')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Groupe B' })).toBeTruthy()
    expect(screen.getByText('1 inscription')).toBeTruthy()
  })

  it('renders markup as the text it is', () => {
    const markup = '<img src=x onerror=alert(1)> **gras** <b>ici</b>'
    renderSection([
      { groupId: 'g1', canEdit: false, story: story({ turnout: '<i>10</i>', text: markup }) },
    ])
    const card = cards()[0]!
    expect(card.textContent).toContain(markup)
    expect(card.textContent).toContain('<i>10</i>')
    expect(card.querySelector('img[src="x"], b, i')).toBeNull()
  })

  it('offers « Raconter la sortie » on an empty card the reader may write', () => {
    renderSection([{ groupId: 'g1', canEdit: true }])
    fireEvent.click(screen.getByRole('button', { name: 'Raconter la sortie' }))
    expect(screen.getByTestId('story-modal').textContent).toBe('g1:none')
    expect(screen.queryByRole('button', { name: "Plus d'actions" })).toBeNull()
  })

  it('offers « Modifier » and « Signaler » as the answer says, card by card', async () => {
    renderSection([
      { groupId: 'g1', canEdit: true, story: story() },
      { groupId: 'g2', canEdit: false, story: story({ canReport: true }) },
    ])
    const [first, second] = cards().map((card) => within(card))
    expect(first!.queryByRole('button', { name: "Plus d'actions" })).toBeNull()
    expect(second!.queryByRole('button', { name: 'Modifier' })).toBeNull()
    fireEvent.click(first!.getByRole('button', { name: 'Modifier' }))
    expect(screen.getByTestId('story-modal').textContent).toBe('g1:3')

    fireEvent.click(second!.getByRole('button', { name: "Plus d'actions" }))
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Signaler' }))
    expect(await screen.findByRole('dialog', { name: 'Signaler ce texte' })).toBeTruthy()
    fireEvent.click(screen.getAllByRole('radio')[0]!)
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }))
    expect(state.reports).toEqual([
      {
        data: expect.objectContaining({
          teamSlug: 'np',
          targetType: 'MEMBER',
          targetId: 'u2',
          rideGroupId: 'g2',
        }),
      },
    ])
  })

  it('shows the chosen group’s card alone', () => {
    renderSection(
      [
        { groupId: 'g1', canEdit: true },
        { groupId: 'g2', canEdit: true },
      ],
      { groupId: 'g2' }
    )
    expect(cards().map((c) => c.dataset.group)).toEqual(['g2'])
  })

  it('says the read failed and offers to try again', () => {
    renderSection(undefined, { isError: true })
    expect(
      screen.getByText("Impossible d'afficher ce qui a été écrit après la sortie.")
    ).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(refetch).toHaveBeenCalled()
  })
})
