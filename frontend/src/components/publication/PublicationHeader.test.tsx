import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Status, type MediaDto } from '@/api/dto'
import { PublicationHeader } from './PublicationHeader'
import type { PublicationStatusActions } from './usePublicationStatusActions'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
vi.mock('@/components/common/ShareButton', () => ({
  ShareButton: () => <button type="button">Partager</button>,
}))
const reportMenu = vi.hoisted(() => ({ isOwn: undefined as boolean | undefined }))
vi.mock('@/components/moderation/ContentActionsMenu', () => ({
  ContentActionsMenu: ({ isOwn }: { isOwn?: boolean }) => {
    reportMenu.isOwn = isOwn
    return null
  },
}))

const media = { assets: {} } as unknown as MediaDto

const actions = (over: Partial<PublicationStatusActions>): PublicationStatusActions => ({
  kind: 'ride',
  status: Status.PUBLISHED,
  deleted: false,
  canDelete: true,
  publish: vi.fn(),
  restore: vi.fn(),
  confirm: vi.fn(),
  isUpdating: false,
  isRestoring: false,
  isPurging: false,
  dialogs: null,
  ...over,
})

function open(statusActions: PublicationStatusActions, permissions?: { canReport?: boolean }) {
  render(
    <MantineProvider env="test">
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <PublicationHeader
            kind="ride"
            publication={{
              id: 'r1',
              name: 'Sortie',
              media,
              status: statusActions.status,
              finished: false,
              timezone: 'Europe/Paris',
              tags: [],
              team: { slug: 'club', name: 'Club' },
              permissions,
            }}
            reportTargetType="RIDE"
            statusActions={statusActions}
            editPath="/edit"
          />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
  fireEvent.click(screen.getByRole('button', { name: 'Options de gestion' }))
}

describe('PublicationHeader organiser menu', () => {
  afterEach(cleanup)

  it('offers restore and permanent delete, not delete, once in the trash', () => {
    const a = actions({ deleted: true })
    open(a)
    expect(screen.getByText('Restaurer')).toBeTruthy()
    fireEvent.click(screen.getByText('Supprimer définitivement'))
    expect(a.confirm).toHaveBeenCalledWith('purge')
    expect(screen.queryByText('Supprimer')).toBeNull()
  })

  it('hides the permanent delete from a caller who may not delete', () => {
    open(actions({ deleted: true, canDelete: false }))
    expect(screen.getByText('Restaurer')).toBeTruthy()
    expect(screen.queryByText('Supprimer définitivement')).toBeNull()
  })

  it('offers only the plain delete on a live publication', () => {
    open(actions({}))
    expect(screen.getByText('Supprimer')).toBeTruthy()
    expect(screen.queryByText('Supprimer définitivement')).toBeNull()
    expect(screen.queryByText('Restaurer')).toBeNull()
  })
})

describe('PublicationHeader report action (API-256)', () => {
  afterEach(cleanup)

  it("treats the ride as one's own when the server says it cannot be reported", () => {
    open(actions({}), { canReport: false })
    expect(reportMenu.isOwn).toBe(true)
  })

  it('leaves « Signaler » to a reader the server allows to report', () => {
    open(actions({}), { canReport: true })
    expect(reportMenu.isOwn).toBe(false)
  })

  it('keeps « Signaler » when the server sends no permission block', () => {
    open(actions({}))
    expect(reportMenu.isOwn).toBe(false)
  })
})
