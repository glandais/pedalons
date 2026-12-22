import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { UserExportEmailStatus, UserExportStatus, type UserExportDto } from '@/api/dto'

vi.mock('react-i18next', async () => {
  const { frenchT } = await import('@/test/frenchT')
  return { useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }) }
})

vi.mock('@/utils/dateFormat', () => ({
  useFormattedDate: () => ({ formatDateTime: () => 'DATE', isGuessedTimezone: false }),
}))

const state = vi.hoisted(() => ({ latestExport: undefined as UserExportDto | undefined }))

vi.mock('@/hooks/useDataExport', () => ({
  useDataExport: () => ({
    latestExport: state.latestExport,
    isLoading: false,
    requestExport: vi.fn(),
    isRequesting: false,
    isExporting: false,
  }),
}))

import { DataExportManager } from './DataExportManager'

/** What a READY export says of the email carrying its link (docs/LEDGER_*.md WEB-399). */
describe('DataExportManager, a ready export', () => {
  afterEach(cleanup)

  function renderReady(emailStatus?: UserExportEmailStatus) {
    state.latestExport = {
      id: 'e1',
      status: UserExportStatus.READY,
      requestedAt: '2026-12-01T10:00:00Z',
      expiresAt: '2026-12-08T10:00:00Z',
      emailStatus,
    }
    render(
      <MantineProvider>
        <DataExportManager />
      </MantineProvider>
    )
  }

  const linkSent = () => screen.queryByText(/Le lien envoyé par e-mail est valable jusqu'au DATE/)

  it('announces the emailed link once the mail has left', () => {
    renderReady(UserExportEmailStatus.SENT)
    expect(linkSent()).toBeTruthy()
  })

  it('keeps that wording with a server that says nothing of the mail', () => {
    renderReady()
    expect(linkSent()).toBeTruthy()
  })

  it('says the mail has not left yet', () => {
    renderReady(UserExportEmailStatus.PENDING)
    expect(screen.getByText(/n'est pas encore parti/)).toBeTruthy()
    expect(linkSent()).toBeNull()
  })

  it('says the mail was given up and lets a new export be asked for', () => {
    renderReady(UserExportEmailStatus.ABANDONED)
    expect(screen.getByText(/n'a pas pu être envoyé/)).toBeTruthy()
    expect(linkSent()).toBeNull()
    const button = screen.getByRole('button', { name: 'Demander mes données' })
    expect((button as HTMLButtonElement).disabled).toBe(false)
    expect(screen.queryByRole('link')).toBeNull()
  })
})
