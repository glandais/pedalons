import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'fr' } }),
}))
vi.mock('@/config/locale-context', () => ({ getCurrentLocale: () => 'fr' }))
vi.mock('./HelpContact', () => ({ HelpContact: () => null }))

import { HelpArticlePage } from './HelpArticlePage'
import { useHelpView } from './helpCaptures'

/** The captures of a help page, and « Site | Application » above it (docs/LEDGER_*.md WEB-293). */

const open = (path: string) =>
  render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[path]}>
          <HelpArticlePage />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )

const choices = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLElement>('[data-choice]')].map((e) => e.dataset.choice)

beforeEach(() => useHelpView.setState({ view: undefined }))
afterEach(cleanup)

it('holds both sides of every capture, with their size, and leaves the choice to the device', () => {
  const { container } = open('/aide/participer-a-une-sortie')
  expect(choices(container)).toEqual(['device', 'device'])
  const pictures = [...container.querySelectorAll('img')]
  expect(pictures.map((image) => image.dataset.view)).toEqual(['site', 'app', 'site', 'app'])
  for (const image of pictures) {
    expect(image.alt).not.toBe('')
    expect(Number(image.getAttribute('width'))).toBeGreaterThan(0)
    expect(Number(image.getAttribute('height'))).toBeGreaterThan(0)
  }
})

it('keeps the side the reader chose on the next page', () => {
  const first = open('/aide/participer-a-une-sortie')
  fireEvent.click(screen.getByRole('radio', { name: 'help.view.app' }))
  expect(choices(first.container)).toEqual(['app', 'app'])
  first.unmount()
  expect(choices(open('/aide/inviter-des-membres').container)).toEqual(['app', 'app'])
})

it('offers no choice on a page without a capture', () => {
  open('/aide/gerer-les-roles')
  expect(screen.queryByRole('radiogroup')).toBeNull()
})
