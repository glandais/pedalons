import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import type { RideTemplateRequest, TeamDetailDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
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
vi.mock('../common/PlaceAutocomplete', () => ({
  PlaceAutocomplete: ({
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

afterEach(cleanup)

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
