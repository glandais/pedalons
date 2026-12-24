import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import type { ReactNode } from 'react'
import type { NotificationPreferencesDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
const state = vi.hoisted(() => ({ data: undefined as NotificationPreferencesDto | undefined }))
vi.mock('@/api/endpoints/notifications/notifications', () => ({
  useGetMyNotificationPreferences: () => ({ data: state.data }),
}))
// The settings and the frame have their own tests: only the line under the title is read here.
vi.mock('@/components/profile/NotificationPreferences', () => ({
  NotificationPreferences: () => null,
}))
vi.mock('@/components/profile/ProfileShell', () => ({
  ProfileShell: ({ description }: { description?: ReactNode }) => <p>{description}</p>,
}))

import { ProfileNotificationsPage } from './ProfileNotificationsPage'

const TEAM = { teamSlug: 'a', teamName: 'Équipe A', muted: false }

function intro(data: Partial<NotificationPreferencesDto> | undefined): string {
  state.data = data && { channels: [], preferences: [], emailDigest: false, teams: [], ...data }
  const { container } = render(
    <MantineProvider>
      <MemoryRouter>
        <ProfileNotificationsPage />
      </MemoryRouter>
    </MantineProvider>
  )
  return container.querySelector('p')?.textContent ?? ''
}

describe('ProfileNotificationsPage introduction (WEB-415)', () => {
  afterEach(cleanup)

  it('names both channels when the server has both', () => {
    expect(intro({ channels: ['EMAIL', 'PUSH'] })).toContain('e-mails et notifications push')
  })

  it('names push alone, or e-mail alone', () => {
    const push = intro({ channels: ['PUSH'], teams: [TEAM] })
    expect(push).toContain('push')
    expect(push).not.toContain('e-mail')
    cleanup()
    const email = intro({ channels: ['EMAIL'] })
    expect(email).toContain('e-mails')
    expect(email).not.toContain('push')
  })

  it('speaks of the teams alone without a channel', () => {
    const text = intro({ teams: [TEAM] })
    expect(text).toContain("couper les annonces d'une équipe")
    expect(text).not.toMatch(/push|e-mail/)
  })

  it('says nothing while loading, nor when there is nothing to set', () => {
    expect(intro(undefined)).toBe('')
    cleanup()
    expect(intro({})).toBe('')
  })
})
