import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, useLocation } from 'react-router-dom'
import fr from '@/locales/fr/common.json'

const catalogue = fr as Record<string, string>
vi.mock('react-i18next', async (importOriginal) => {
  const t = (key: string, options?: Record<string, unknown>) => {
    const count = options?.count
    const plural = typeof count === 'number' ? `${key}_${count === 1 ? 'one' : 'other'}` : key
    return (catalogue[plural] ?? catalogue[key] ?? key).replace(/\{\{(\w+)\}\}/g, (_, name) =>
      String(options?.[name])
    )
  }
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t, i18n: { language: 'fr' } }),
  }
})
vi.mock('@/config/locale-context', () => ({ getCurrentLocale: () => 'fr' }))
vi.mock('./HelpContact', () => ({ HelpContact: () => <p>contact</p> }))

import { HelpHomePage } from './HelpHomePage'

/** The help centre's search box (docs/LEDGER_*.md WEB-370): its state lives in the URL. */

function Where() {
  const { search } = useLocation()
  return <div data-testid="where">{search}</div>
}

const open = (path = '/aide') =>
  render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[path]}>
          <HelpHomePage />
          <Where />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )

afterEach(cleanup)

const box = () => screen.getByRole('searchbox', { name: "Rechercher dans l'aide" })

it('lies in a search landmark and shows the sections without a query', () => {
  open()
  expect(screen.getByRole('search', { name: "Recherche dans l'aide" })).toBeInTheDocument()
  expect(screen.getByRole('heading', { level: 2, name: 'Premiers pas' })).toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('')
})

it('shows results while typing, in the URL as ?q=', async () => {
  // The query is debounced, then the results chunk and the index load: on a loaded machine that
  // outlasts waitFor's one second, hence one generous wait per stage (WEB-375).
  const slow = { timeout: 10_000 }
  open()
  fireEvent.change(box(), { target: { value: 'karoo' } })
  // The count first: the sections' own links match the same name until the results replace them
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/\d+ résultats?/), slow)
  const link = screen.getAllByRole('link', { name: /Installer Pédalons sur un Karoo/ })[0]!
  expect(link).toHaveAttribute('href', '/aide/installer-sur-un-compteur')
  expect(screen.queryByRole('heading', { level: 2, name: 'Premiers pas' })).toBeNull()
  expect(link.querySelector('mark')).not.toBeNull()
  await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('?q=karoo'), slow)
  expect(screen.getByText('contact')).toBeInTheDocument()
}, 20_000)

it('reads ?q= on load and links to a section with its anchor', async () => {
  open('/aide?q=mot%20de%20passe%20oubli%C3%A9')
  expect(box()).toHaveValue('mot de passe oublié')
  const link = await screen.findByRole('link', { name: /Retrouver un mot de passe oublié/ })
  expect(link).toHaveAttribute(
    'href',
    expect.stringMatching(/#section-retrouver-un-mot-de-passe-oublie$/)
  )
})

it('says so when nothing matches, and clears to the sections', async () => {
  open('/aide?q=zzzzqqqq')
  expect(
    await screen.findByRole('heading', { level: 2, name: /Aucun résultat pour/ })
  ).toBeInTheDocument()
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/Aucun résultat pour/))
  fireEvent.click(screen.getAllByRole('button', { name: 'Effacer la recherche' }).at(-1)!)
  expect(await screen.findByRole('heading', { level: 2, name: 'Premiers pas' })).toBeInTheDocument()
  expect(box()).toHaveValue('')
  expect(box()).toHaveFocus()
  expect(screen.getByTestId('where')).toHaveTextContent('')
})

it('treats one character as no query', () => {
  open('/aide?q=a')
  expect(screen.getByRole('heading', { level: 2, name: 'Premiers pas' })).toBeInTheDocument()
})
