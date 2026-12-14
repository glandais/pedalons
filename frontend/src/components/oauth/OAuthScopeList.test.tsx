import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import type { OAuthScope } from '@/api/dto'

// Keys, not wording.
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'fr' } }),
}))
vi.mock('@/hooks/useAppName', () => ({ useAppName: () => 'Pédalons' }))

import { OAuthScopeList } from './OAuthScopeList'

function renderList(scopes: OAuthScope[], newScopes?: OAuthScope[]) {
  return render(
    <MantineProvider>
      <OAuthScopeList scopes={scopes} newScopes={newScopes} />
    </MantineProvider>
  )
}

describe('OAuthScopeList', () => {
  afterEach(cleanup)

  it('writes one line per scope, in the order received, with its title and description', () => {
    renderList(['READ', 'OPENID'])
    const lines = screen.getByTestId('oauth-scope-list').querySelectorAll('[data-scope]')
    expect(Array.from(lines).map((line) => line.getAttribute('data-scope'))).toEqual([
      'READ',
      'OPENID',
    ])
    expect(screen.getByText('oauth.scopes.READ.title')).toBeInTheDocument()
    expect(screen.getByText('oauth.scopes.OPENID.description')).toBeInTheDocument()
  })

  it('marks as new the scopes the consent lacks', () => {
    renderList(['READ', 'CONTENT'], ['CONTENT'])
    expect(screen.getAllByTestId('oauth-scope-new')).toHaveLength(1)
  })

  it('marks nothing when everything is new: there is no earlier consent to compare with', () => {
    renderList(['READ', 'CONTENT'], ['READ', 'CONTENT'])
    expect(screen.queryByTestId('oauth-scope-new')).toBeNull()
  })
})
