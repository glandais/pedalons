import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { ErrorCode, Status } from '@/api/dto'
import { useAuthStore } from '@/store/authStore'
import { RideSheetFooter, type RideSheetFooterProps } from './RideSheetFooter'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const props = (over: Partial<RideSheetFooterProps> = {}): RideSheetFooterProps => ({
  mode: 'draft',
  status: Status.DRAFT,
  state: { kind: 'idle' },
  dirty: false,
  valid: true,
  exists: true,
  groupsWithoutRoute: 0,
  busy: false,
  onPublish: vi.fn(),
  onDiscard: vi.fn(),
  onDeleteDraft: vi.fn(),
  onReload: vi.fn(),
  onClose: vi.fn(),
  ...over,
})

function renderFooter(over: Partial<RideSheetFooterProps> = {}) {
  const p = props(over)
  render(
    <MantineProvider>
      <RideSheetFooter {...p} />
    </MantineProvider>
  )
  return p
}

afterEach(cleanup)

describe('RideSheetFooter', () => {
  describe('a draft', () => {
    it('has one full « Publier », a way to delete it, and no discard', () => {
      const p = renderFooter()
      expect(screen.getByTestId('sheet-publish').textContent).toBe('Publier')
      expect(screen.getByTestId('sheet-delete-draft')).toBeTruthy()
      expect(screen.queryByTestId('sheet-discard')).toBeNull()
      fireEvent.click(screen.getByTestId('sheet-publish'))
      expect(p.onPublish).toHaveBeenCalled()
    })

    it('cannot be deleted before it exists', () => {
      renderFooter({ exists: false, valid: false, missing: ['name'] })
      expect(screen.queryByTestId('sheet-delete-draft')).toBeNull()
      expect(screen.getByTestId('sheet-footer-state').textContent).toMatch(
        /dès que la sortie a un nom/
      )
    })

    it('says the title must be changed when a name is already there, even if another field is refused', () => {
      const said =
        'Pas encore enregistré : le brouillon se crée dès que vous avez modifié le titre.'
      renderFooter({ exists: false })
      expect(screen.getByTestId('sheet-footer-state').textContent).toBe(said)
      cleanup()
      renderFooter({ exists: false, valid: false, missing: ['dateTime'] })
      expect(screen.getByTestId('sheet-footer-state').textContent).toBe(said)
    })

    it('says how the saving goes', () => {
      const states: Array<[RideSheetFooterProps['state'], RegExp]> = [
        [{ kind: 'saving' }, /^Enregistrement/],
        [{ kind: 'saved', at: new Date(2030, 0, 1, 18, 42) }, /^Enregistré à 18:42$/],
        [{ kind: 'pending' }, /en attente/],
        [{ kind: 'invalid' }, /^Non enregistré : corrigez/],
        [{ kind: 'paused' }, /votre réponse/],
        [{ kind: 'error', code: ErrorCode.TAG_INVALID }, /^Non enregistré : /],
      ]
      for (const [state, text] of states) {
        const { unmount } = render(
          <MantineProvider>
            <RideSheetFooter {...props({ state })} />
          </MantineProvider>
        )
        expect(screen.getByTestId('sheet-footer-state').textContent).toMatch(text)
        unmount()
      }
    })

    it('cannot be published while the form refuses it, a save is under way or the ride moved', () => {
      renderFooter({ valid: false })
      expect((screen.getByTestId('sheet-publish') as HTMLButtonElement).disabled).toBe(true)
      cleanup()
      renderFooter({ state: { kind: 'conflict' } })
      expect((screen.getByTestId('sheet-publish') as HTMLButtonElement).disabled).toBe(true)
    })

    it('counts the groups that will read « Parcours à venir »', () => {
      renderFooter({ groupsWithoutRoute: 1 })
      expect(screen.getByTestId('sheet-footer-upcoming').textContent).toBe(
        '1 groupe sans parcours : il affichera « Parcours à venir ».'
      )
    })

    it("tells the hour in the person's zone, as every other time of the site (WEB-268)", () => {
      useAuthStore.setState({ user: { timezone: 'Asia/Tokyo' } as never })
      try {
        renderFooter({ state: { kind: 'saved', at: new Date(Date.UTC(2030, 0, 1, 10, 0)) } })
        expect(screen.getByTestId('sheet-footer-state').textContent).toBe('Enregistré à 19:00')
      } finally {
        useAuthStore.setState({ user: null })
      }
    })

    it('is announced politely to the screen reader', () => {
      renderFooter({ state: { kind: 'saving' } })
      const status = screen.getByTestId('sheet-footer-state')
      expect(status.getAttribute('role')).toBe('status')
      expect(status.getAttribute('aria-live')).toBe('polite')
    })

    it('names what the form lacks instead of « corrigez les champs en erreur »', () => {
      renderFooter({
        state: { kind: 'invalid' },
        valid: false,
        missing: ['groups', 'dateTime'],
      })
      expect(screen.getByTestId('sheet-footer-state').textContent).toBe(
        "Non enregistré : il manque les groupes et la date et l'heure"
      )
    })

    it('offers « Réessayer » after an error, and says when there was no connection', () => {
      const onRetry = vi.fn()
      renderFooter({ state: { kind: 'error', network: true }, onRetry })
      expect(screen.getByTestId('sheet-footer-state').textContent).toBe(
        'Non enregistré : pas de connexion'
      )
      fireEvent.click(screen.getByTestId('sheet-footer-retry'))
      expect(onRetry).toHaveBeenCalled()
    })

    it('asks before reloading what has not been saved', async () => {
      const p = renderFooter({ state: { kind: 'conflict' }, dirty: true })
      fireEvent.click(screen.getByTestId('sheet-footer-reload'))
      expect(p.onReload).not.toHaveBeenCalled()
      fireEvent.click(
        within(await screen.findByRole('dialog')).getByRole('button', { name: 'Recharger' })
      )
      expect(p.onReload).toHaveBeenCalled()
    })

    it('offers to reload after a conflict', () => {
      const p = renderFooter({ state: { kind: 'conflict' } })
      fireEvent.click(screen.getByRole('button', { name: 'Recharger' }))
      expect(p.onReload).toHaveBeenCalled()
    })
  })

  describe('a published ride', () => {
    it('says nothing changed, and offers neither discard nor publication', () => {
      renderFooter({ mode: 'edit', status: Status.PUBLISHED })
      expect(screen.getByTestId('sheet-footer-state').textContent).toBe('Aucune modification')
      expect((screen.getByTestId('sheet-discard') as HTMLButtonElement).disabled).toBe(true)
      expect((screen.getByTestId('sheet-publish') as HTMLButtonElement).disabled).toBe(true)
      expect(screen.queryByTestId('sheet-delete-draft')).toBeNull()
    })

    it('says the changes are not published, and publishes or drops them', () => {
      const p = renderFooter({ mode: 'edit', status: Status.PUBLISHED, dirty: true })
      expect(screen.getByTestId('sheet-footer-state').textContent).toBe(
        'Modifications non publiées'
      )
      expect(screen.getByTestId('sheet-publish').textContent).toBe('Publier les modifications')
      fireEvent.click(screen.getByTestId('sheet-publish'))
      fireEvent.click(screen.getByTestId('sheet-discard'))
      expect(p.onPublish).toHaveBeenCalled()
      expect(p.onDiscard).toHaveBeenCalled()
    })
  })

  describe('a published ride the form refuses', () => {
    it('says why the button is grey', () => {
      renderFooter({
        mode: 'edit',
        status: Status.PUBLISHED,
        dirty: true,
        valid: false,
        missing: ['dateTime'],
      })
      expect(screen.getByTestId('sheet-footer-state').textContent).toBe(
        "Il manque la date et l'heure pour enregistrer"
      )
    })
  })

  describe('a cancelled ride', () => {
    it('saves its changes without publishing anything', () => {
      renderFooter({ mode: 'edit', status: Status.CANCELLED, dirty: true })
      expect(screen.getByTestId('sheet-publish').textContent).toBe('Enregistrer les modifications')
    })
  })

  it('closes the sheet', () => {
    const p = renderFooter()
    fireEvent.click(screen.getByTestId('sheet-close'))
    expect(p.onClose).toHaveBeenCalled()
  })
})
