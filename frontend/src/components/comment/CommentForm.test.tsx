import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { ErrorCode } from '@/api/dto'
import { ApiClientError } from '@/lib/apiError'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

import { CommentForm } from './CommentForm'

afterEach(cleanup)

const GENERIC = "Le commentaire n'a pas pu être envoyé. Votre texte est conservé, réessayez."

function setup(onSubmit: (content: string) => Promise<unknown>) {
  render(
    <MantineProvider>
      <CommentForm onSubmit={onSubmit} isLoading={false} />
    </MantineProvider>
  )
  const field = screen.getByRole<HTMLTextAreaElement>('textbox')
  const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Envoyer le commentaire' })
  return {
    field,
    button,
    type: (value: string) => fireEvent.change(field, { target: { value } }),
    send: () => fireEvent.click(button),
  }
}

/** An axios error, answered with this status and body, or never answered. */
function axiosError(status?: number, data?: unknown) {
  const config = {} as InternalAxiosRequestConfig
  return new AxiosError(
    'failed',
    undefined,
    config,
    null,
    status ? { status, statusText: '', headers: {}, config, data } : undefined
  )
}

const apiError = (status: number, code: ErrorCode) => new ApiClientError(status, { code })

/** The text typed stays until the comment is saved (docs/LEDGER_*.md WEB-384). */
describe('CommentForm', () => {
  it.each<[string, unknown, string]>([
    ['network down', axiosError(), 'Pas de connexion. Votre texte est conservé, réessayez.'],
    ['401', axiosError(401, { code: ErrorCode.UNAUTHORIZED }), GENERIC],
    ['500', apiError(500, ErrorCode.INTERNAL_ERROR), GENERIC],
    ['429 without a code', axiosError(429), GENERIC],
    [
      'refusal with a code',
      apiError(400, ErrorCode.CONTENT_REJECTED),
      'Ce texte contient un terme interdit sur la plateforme. Reformulez-le pour le publier.',
    ],
  ])('keeps the text and says why under the field (%s)', async (_, error, message) => {
    const { field, button, type, send } = setup(() => Promise.reject(error))
    type('Rendez-vous au parking')
    send()
    expect(await screen.findByText(message)).toBeTruthy()
    expect(field.value).toBe('Rendez-vous au parking')
    expect(button.disabled).toBe(false)
  })

  it('drops the error as soon as the text changes', async () => {
    const { type, send } = setup(() => Promise.reject(axiosError(500)))
    type('Bonjour')
    send()
    await screen.findByText(GENERIC)
    type('Bonjour à tout le monde')
    expect(screen.queryByText(GENERIC)).toBeNull()
  })

  it('empties the field once the comment is saved, not before', async () => {
    let saved!: () => void
    const onSubmit = vi.fn(() => new Promise<void>((resolve) => (saved = resolve)))
    const { field, type, send } = setup(onSubmit)
    type('  Bonjour  ')
    send()
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith('Bonjour'))
    expect(field.value).toBe('  Bonjour  ')
    saved()
    await waitFor(() => expect(field.value).toBe(''))
  })

  it('refuses more than 5,000 characters, and says so', async () => {
    const { button, type } = setup(vi.fn())
    type('a'.repeat(5001))
    expect(
      await screen.findByText('Le commentaire ne peut pas dépasser 5000 caractères.')
    ).toBeTruthy()
    expect(button.disabled).toBe(true)
  })

  it('refuses blank text', async () => {
    const { button, type } = setup(vi.fn())
    type('  \n ')
    expect(await screen.findByText('Le texte est vide.')).toBeTruthy()
    expect(button.disabled).toBe(true)
  })

  it('counts what is sent: 5,000 characters and trailing spaces go through', async () => {
    const onSubmit = vi.fn(() => Promise.resolve())
    const { type, send } = setup(onSubmit)
    type('a'.repeat(5000) + '   ')
    send()
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith('a'.repeat(5000)))
  })
})
