import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (key: string) => key }),
}))

import { ConfirmDialog } from './ConfirmDialog'

describe('ConfirmDialog', () => {
  it('names its cross, which closes it (WEB-287)', async () => {
    const onClose = vi.fn()
    const onConfirm = vi.fn()
    render(
      <MantineProvider>
        <ConfirmDialog
          isOpen
          onClose={onClose}
          onConfirm={onConfirm}
          title="Supprimer"
          message="Vraiment ?"
        />
      </MantineProvider>
    )
    fireEvent.click(await screen.findByRole('button', { name: 'aria.closeDialog' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onConfirm).not.toHaveBeenCalled()
  })
})
