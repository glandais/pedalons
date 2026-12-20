import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import type { RideTemplateRequest, TeamDetailDto } from '@/api/dto'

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

function renderEditor(values: Partial<RideTemplateRequest>, onSubmit = vi.fn()) {
  render(
    <MantineProvider>
      <RideTemplateEditor
        team={team}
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
