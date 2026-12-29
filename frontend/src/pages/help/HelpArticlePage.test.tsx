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
vi.mock('./helpContent', async (importOriginal) => {
  const { helpContent } = await importOriginal<typeof import('./helpContent')>()
  return { helpContent: vi.fn(helpContent) }
})
vi.mock('./HelpContact', () => ({ HelpContact: () => null }))

import { HelpArticlePage } from './HelpArticlePage'
import { useHelpView } from './helpCaptures'
import { helpContent } from './helpContent'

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
  expect(choices(container)).toEqual(['device', 'device', 'device', 'device'])
  const pictures = [...container.querySelectorAll('img')]
  const views = ['site', 'app', 'site', 'app', 'site', 'app', 'site', 'app']
  expect(pictures.map((image) => image.dataset.view)).toEqual(views)
  for (const image of pictures) {
    expect(image.alt).not.toBe('')
    expect(Number(image.getAttribute('width'))).toBeGreaterThan(0)
    expect(Number(image.getAttribute('height'))).toBeGreaterThan(0)
  }
})

it('shows the site’s picture to everyone when the app has none', () => {
  const { container } = open('/aide/suivre-l-agenda')
  // `calendar-feed` is the site's alone: no choice for it, shown whatever the device.
  expect(choices(container)).toEqual(['device'])
  const views = [...container.querySelectorAll('img')].map((image) => image.dataset.view)
  expect(views).toEqual(['site', 'app', 'site'])
})

it('keeps the side the reader chose on the next page', () => {
  const first = open('/aide/participer-a-une-sortie')
  fireEvent.click(screen.getByRole('radio', { name: 'help.view.app' }))
  expect(choices(first.container)).toEqual(['app', 'app', 'app', 'app'])
  first.unmount()
  expect(choices(open('/aide/inviter-des-membres').container)).toEqual(['app', 'app', 'app', 'app'])
})

it('offers no choice on a page without a capture', () => {
  vi.mocked(helpContent).mockReturnValueOnce('Du texte seul.')
  open('/aide/gerer-les-roles')
  expect(screen.getByText('Du texte seul.')).toBeInTheDocument()
  expect(screen.queryByRole('radiogroup')).toBeNull()
})

it('scrolls to the section named by the address, also coming from another help page', () => {
  const scrolled: string[] = []
  const original = Element.prototype.scrollIntoView
  Element.prototype.scrollIntoView = function (this: Element) {
    scrolled.push(this.id)
  }
  vi.mocked(helpContent).mockReturnValue('## Une étape\n\nTexte\n\n## Autre\n\nSuite')
  try {
    const first = open('/aide/participer-a-une-sortie#section-une-etape')
    expect(first.container.querySelector('h2')?.id).toBe('section-une-etape')
    expect(scrolled).toEqual(['section-une-etape'])
    first.unmount()
    open('/aide/inviter-des-membres#section-autre')
    expect(scrolled).toEqual(['section-une-etape', 'section-autre'])
  } finally {
    Element.prototype.scrollIntoView = original
    vi.mocked(helpContent).mockRestore()
  }
})
