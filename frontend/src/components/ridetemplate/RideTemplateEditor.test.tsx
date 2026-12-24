import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import type { RideTemplateGroupDto, RideTemplateRequest, TeamDetailDto } from '@/api/dto'

const i18nState = vi.hoisted(() => ({ english: false }))

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  const en = (await import('@/locales/en/common.json')).default as Record<string, string>
  const englishT = (key: string, options?: Record<string, unknown>) =>
    (en[key] ?? key).replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(options?.[name] ?? ''))
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () =>
      i18nState.english
        ? { t: englishT, i18n: { language: 'en' } }
        : { t: frenchT, i18n: { language: 'fr' } },
  }
})
vi.mock('@/hooks/useUnits', () => ({
  useUnits: () => ({
    config: { speedUnit: 'km/h' },
    decimalSeparator: ',',
    speedToDisplay: (v: number | undefined) => v,
    speedFromDisplay: (v: unknown) => v,
  }),
}))
vi.mock('../common/MarkdownEditor', () => ({ MarkdownEditor: () => null }))
vi.mock('@/components/tag', () => ({ TagPicker: () => null }))
vi.mock('@/hooks/useRoutesBulk', () => ({
  useRoutesBulk: () => ({ data: { routes: [{ slug: 'monts', name: 'Les monts' }] } }),
}))
vi.mock('@/components/route/RoutePickerModal', () => ({
  RoutePickerModal: ({
    isOpen,
    onSelect,
  }: {
    isOpen: boolean
    onSelect: (route: { slug: string; name: string }) => void
  }) =>
    isOpen ? (
      <button type="button" onClick={() => onSelect({ slug: 'lac', name: 'Le lac' })}>
        pick-route
      </button>
    ) : null,
}))
vi.mock('../common/TeamMemberAutocomplete', () => ({
  TeamMemberAutocomplete: ({
    onSelect,
  }: {
    onSelect: (user: { id: string; displayName: string }) => void
  }) => (
    <button type="button" onClick={() => onSelect({ id: 'u2', displayName: 'Sam' })}>
      pick-leader
    </button>
  ),
}))
vi.mock('../common/UserAvatar', () => ({ UserAvatar: () => null }))
vi.mock('@/components/visibility/VisibilitySelector', () => ({ VisibilitySelector: () => null }))
vi.mock('../common/PlaceSelect', () => ({
  PlaceSelect: ({
    value,
    onChange,
    filterStart,
  }: {
    value?: string
    onChange: (id: string | undefined) => void
    filterStart?: boolean
  }) => {
    const kind = filterStart ? 'start' : 'end'
    return (
      <div>
        <span data-testid={`${kind}-value`}>{value ?? ''}</span>
        <button type="button" onClick={() => onChange(`${kind}-picked`)}>
          pick-{kind}
        </button>
      </div>
    )
  },
}))

import { RideTemplateEditor } from './RideTemplateEditor'

const team = {
  slug: 'velo-club',
  name: 'Vélo Club',
  visibility: 'PUBLIC',
} as unknown as TeamDetailDto

function renderEditor(
  values: Partial<RideTemplateRequest>,
  onSubmit = vi.fn(),
  {
    storedGroups,
    leaders = false,
  }: { storedGroups?: RideTemplateGroupDto[]; leaders?: boolean } = {}
) {
  render(
    <MantineProvider>
      <RideTemplateEditor
        team={{ ...team, enableGroupLeader: leaders }}
        storedGroups={storedGroups}
        teamSlug="velo-club"
        allowedVisibilities={['PUBLIC']}
        initialValues={
          {
            name: 'Sortie du dimanche',
            markdown: '',
            visibility: 'PUBLIC',
            status: 'PUBLISHED',
            tagIds: [],
            groups: [],
            ...values,
          } as unknown as RideTemplateRequest
        }
        onSubmit={onSubmit}
        onCancel={vi.fn()}
        isPending={false}
      />
    </MantineProvider>
  )
  return { onSubmit }
}

afterEach(() => {
  cleanup()
  i18nState.english = false
})

describe('RideTemplateEditor, start and end places', () => {
  it('renders both place fields with the template values', () => {
    renderEditor({ startPlaceId: 'p1', endPlaceId: 'p2' })

    expect(screen.getByTestId('start-value').textContent).toBe('p1')
    expect(screen.getByTestId('end-value').textContent).toBe('p2')
  })

  it('submits the picked place ids', async () => {
    const { onSubmit } = renderEditor({})

    fireEvent.click(screen.getByText('pick-start'))
    fireEvent.click(screen.getByText('pick-end'))
    fireEvent.click(screen.getByRole('button', { name: /enregistrer/i }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      startPlaceId: 'start-picked',
      endPlaceId: 'end-picked',
    })
  })
})

/** An added group takes its name from the catalogue, in the language on screen (WEB-349). */
describe('RideTemplateEditor, name of an added group', () => {
  it('names it « Groupe n » in French', async () => {
    const { onSubmit } = renderEditor({})

    fireEvent.click(screen.getByRole('button', { name: 'Ajouter un groupe' }))
    fireEvent.click(screen.getByRole('button', { name: /enregistrer/i }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0][0].groups).toMatchObject([{ name: 'Groupe 1' }])
  })

  it('names it « Group n » in English', async () => {
    i18nState.english = true
    const { onSubmit } = renderEditor({})

    fireEvent.click(screen.getByRole('button', { name: 'Add group' }))
    fireEvent.click(screen.getByRole('button', { name: 'Add group' }))
    fireEvent.click(screen.getByRole('button', { name: /save/i }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0][0].groups).toMatchObject([
      { name: 'Group 1' },
      { name: 'Group 2' },
    ])
  })
})

describe("RideTemplateEditor, a group's route and captain (API-339)", () => {
  const stored = (over: object) =>
    [
      {
        id: 'g1',
        name: 'A',
        sortOrder: 0,
        routeUnavailable: false,
        leaderUnavailable: false,
        ...over,
      },
    ] as RideTemplateGroupDto[]
  const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))

  it('picks and removes a route and a captain', async () => {
    const { onSubmit } = renderEditor(
      { groups: [{ id: 'g1', name: 'A', routeSlug: 'monts' }] },
      vi.fn(),
      { leaders: true }
    )
    expect(screen.getByText('Les monts')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Sélectionner un parcours' }))
    fireEvent.click(screen.getByText('pick-route'))
    expect(screen.getByText('Le lac')).toBeTruthy()
    fireEvent.click(screen.getByText('pick-leader'))
    expect(screen.getByText('Sam')).toBeTruthy()
    submit()
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0][0].groups[0]).toMatchObject({ routeSlug: 'lac', leaderId: 'u2' })

    // The route's « Retirer », then the captain's
    fireEvent.click(screen.getAllByRole('button', { name: 'Retirer' })[0])
    fireEvent.click(screen.getByRole('button', { name: 'Retirer' }))
    submit()
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2))
    expect(onSubmit.mock.calls[1][0].groups[0].routeSlug).toBeUndefined()
    expect(onSubmit.mock.calls[1][0].groups[0].leaderId).toBeUndefined()
  })

  it('says what can no longer be used, until something else is picked', () => {
    renderEditor({ groups: [{ id: 'g1', name: 'A' }] }, vi.fn(), {
      leaders: true,
      storedGroups: stored({ routeUnavailable: true, leaderUnavailable: true }),
    })
    expect(screen.getByTestId('template-group-route-lost-0')).toBeTruthy()
    expect(screen.getByTestId('template-group-leader-lost-0')).toBeTruthy()

    fireEvent.click(screen.getByText('pick-leader'))
    expect(screen.queryByTestId('template-group-leader-lost-0')).toBeNull()
  })

  it('has no captain field in a team without capitaines', () => {
    renderEditor({ groups: [{ name: 'A' }] })
    expect(screen.queryByText('pick-leader')).toBeNull()
  })
})
