import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClientProvider } from '@tanstack/react-query'
import { AxiosError } from 'axios'
import { MemoryRouter } from 'react-router-dom'
import { GpsServiceType } from '@/api/dto'
import type { PairedDeviceDto, UserDto } from '@/api/dto'
import { AXIOS_INSTANCE } from '@/lib/axiosInstance'
import { makeQueryClient } from '@/lib/queryClient'
import { useAuthStore } from '@/store/authStore'

vi.mock('react-i18next', async () => {
  const { frenchT } = await import('@/test/frenchT')
  return { useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }) }
})
const show = vi.hoisted(() => vi.fn())
vi.mock('@mantine/notifications', () => ({ notifications: { show } }))

import { DeviceVerifyPage } from './DeviceVerifyPage'
import { prefetchDeviceVerify } from './deviceVerifyData'

const DEVICES = '/api/users/me/devices'
const AUTHORIZED = 'Karoo autorisé sur votre compte.'
const READY = 'Votre Karoo est prêt'
const STEP = 'Dernière étape : associer Hammerhead'
const LINKED_ONLY = 'Compte Hammerhead associé'
const HOW_TO = /Si votre Karoo n'est pas encore associé/

const device = (type: PairedDeviceDto['type']): PairedDeviceDto => ({
  id: type,
  type,
  pairedAt: '2026-12-01T08:00:00Z',
})

const calls: string[] = []
/** What each read answers; `devices` may also fail, or never answer. */
let devices: PairedDeviceDto[] | 'error' | 'pending'
let hammerheadLinked: boolean
let hammerheadOffered: boolean

const user = (): UserDto => ({
  id: 'u1',
  email: 'camille@example.org',
  displayName: 'Camille',
  contactableByMembers: false,
  emailVerified: true,
  plannerQuota: { limit: 10, used: 0, resetsOn: '2027-01-01' },
  connectedServices: hammerheadLinked
    ? [
        {
          serviceType: GpsServiceType.HAMMERHEAD,
          displayName: 'Hammerhead',
          connectedAt: '2026-12-01T08:00:00Z',
          autoSync: false,
          autoSyncState: 'OFF',
          autoSyncRouteCount: 0,
        },
      ]
    : [],
})

beforeEach(() => {
  calls.length = 0
  show.mockClear()
  devices = []
  hammerheadLinked = true
  hammerheadOffered = true
  AXIOS_INSTANCE.defaults.adapter = async (config) => {
    calls.push(`${config.method?.toUpperCase()} ${config.url}`)
    const answer = (data: unknown) => ({
      data,
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    })
    if (config.url === '/api/users/me') return answer(user())
    if (config.url === DEVICES) {
      if (devices === 'pending') return new Promise(() => {})
      if (devices === 'error') {
        throw new AxiosError('down', 'ERR_BAD_RESPONSE', config, null, {
          ...answer({ code: 'INTERNAL_ERROR', message: 'down' }),
          status: 500,
        })
      }
      return answer(devices)
    }
    if (config.url === '/api/gps/available') {
      return answer(hammerheadOffered ? [GpsServiceType.HAMMERHEAD] : [])
    }
    return answer({})
  }
  useAuthStore.setState({
    isInitialized: true,
    isAuthenticated: true,
    accessToken: 'at',
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  useAuthStore.setState({ isAuthenticated: false, accessToken: null, user: null })
})

function open(url: string) {
  useAuthStore.setState({ user: user() })
  return render(
    <QueryClientProvider client={makeQueryClient()}>
      <MantineProvider>
        <MemoryRouter initialEntries={[url]}>
          <DeviceVerifyPage />
        </MemoryRouter>
      </MantineProvider>
    </QueryClientProvider>
  )
}

const title = (name: string) => screen.findByRole('heading', { name })
const readsDevices = () => calls.filter((call) => call === `GET ${DEVICES}`).length

/** Neither sentence that would claim a Karoo. */
function claimsNoKaroo() {
  expect(screen.queryByText(READY)).toBeNull()
  expect(screen.queryByText(AUTHORIZED)).toBeNull()
}

describe('the Hammerhead step of a Karoo (docs/LEDGER_*.md MOB-285)', () => {
  it.each(['/karoo/hammerhead', '/karoo?gps_connected=hammerhead'])(
    '%s: says the Karoo is ready when one is paired',
    async (url) => {
      devices = [device('GARMIN'), device('KAROO')]
      open(url)

      expect(await title(READY)).toBeInTheDocument()
      expect(screen.queryByText(LINKED_ONLY)).toBeNull()
      expect(readsDevices()).toBe(1)
    }
  )

  it.each([
    ['no device', []],
    ['a Garmin and an application only', [device('GARMIN'), device('OTHER')]],
  ])('with %s, speaks of the Hammerhead account alone', async (_, list) => {
    devices = list
    open('/karoo?gps_connected=hammerhead')

    expect(await title(LINKED_ONLY)).toBeInTheDocument()
    expect(screen.getByText('Votre compte Hammerhead est associé à Pédalons.')).toBeInTheDocument()
    expect(screen.getByText(HOW_TO)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Voir les applications' })).toBeInTheDocument()
    claimsNoKaroo()
  })

  it('claims nothing about the Karoo when the list cannot be read, without a toast', async () => {
    devices = 'error'
    open('/karoo?gps_connected=hammerhead')

    expect(await title(LINKED_ONLY)).toBeInTheDocument()
    claimsNoKaroo()
    expect(readsDevices()).toBe(1)
    expect(show).not.toHaveBeenCalled()
  })

  it('waits for the list before saying anything', async () => {
    devices = 'pending'
    const { container } = open('/karoo?gps_connected=hammerhead')

    await waitFor(() => expect(readsDevices()).toBe(1))
    await waitFor(() => expect(calls).toContain('GET /api/gps/available'))
    expect(container.querySelector('.mantine-Loader-root')).not.toBeNull()
    expect(screen.queryByRole('heading')).toBeNull()
  })

  it('offers Hammerhead without « Karoo autorisé » when no Karoo is paired', async () => {
    hammerheadLinked = false
    open('/karoo/hammerhead')

    expect(await title(STEP)).toBeInTheDocument()
    claimsNoKaroo()
  })

  it('offers Hammerhead with « Karoo autorisé » when a Karoo is paired', async () => {
    hammerheadLinked = false
    devices = [device('KAROO')]
    open('/karoo/hammerhead')

    expect(await title(STEP)).toBeInTheDocument()
    expect(screen.getByText(AUTHORIZED)).toBeInTheDocument()
  })

  it('says a refusal at Hammerhead without claiming a Karoo', async () => {
    hammerheadLinked = false
    open('/karoo?gps_error=access_denied')

    expect(await title(STEP)).toBeInTheDocument()
    expect(screen.getByText(/Vous avez refusé l'accès chez Hammerhead/)).toBeInTheDocument()
    claimsNoKaroo()
  })

  it('does not say Hammerhead is linked when this server does not offer it', async () => {
    hammerheadLinked = false
    hammerheadOffered = false
    open('/karoo/hammerhead')

    expect(await title('Associer un Karoo')).toBeInTheDocument()
    expect(screen.getByText(HOW_TO)).toBeInTheDocument()
    expect(screen.queryByText(/compte Hammerhead est associé/)).toBeNull()
    claimsNoKaroo()
  })
})

describe('a code authorized on the page', () => {
  const verifyAnswers = (clientId: string, authorized: boolean) =>
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          userCode: 'ABC234',
          authorized,
          clientId,
          requestedAt: '2026-12-20T08:00:00Z',
        })
      )
    )

  // The Karoo enters the list only when it fetches its tokens (docs/LEDGER_*.md API-63): the page
  // knows better than the list, and must not read it.
  it.each([
    ['ready', true, READY],
    ['the Hammerhead step', false, STEP],
  ])('a Karoo goes on to %s without reading the devices', async (_, linked, expected) => {
    hammerheadLinked = linked
    verifyAnswers('karoo', false)
    open('/karoo?code=ABC234')
    fireEvent.click(await screen.findByRole('button', { name: 'Autoriser' }))

    expect(await title(expected)).toBeInTheDocument()
    if (!linked) expect(screen.getByText(AUTHORIZED)).toBeInTheDocument()
    expect(readsDevices()).toBe(0)
  })

  it('a code already authorized is a known Karoo too', async () => {
    verifyAnswers('karoo', true)
    open('/karoo?code=ABC234')

    expect(await title(READY)).toBeInTheDocument()
    expect(readsDevices()).toBe(0)
  })

  it('a Garmin ends on its own success', async () => {
    verifyAnswers('garmin', false)
    open('/garmin?code=ABC234')
    fireEvent.click(await screen.findByRole('button', { name: 'Autoriser' }))

    expect(await title('Connexion réussie !')).toBeInTheDocument()
    expect(readsDevices()).toBe(0)
  })
})

describe('prefetchDeviceVerify', () => {
  const prefetch = (url: string) =>
    prefetchDeviceVerify(makeQueryClient(), new URL(url, 'https://www.pedalons.fr'))

  it.each(['/karoo/hammerhead', '/karoo?gps_connected=hammerhead', '/karoo?gps_error=failed'])(
    '%s reads the paired devices',
    async (url) => {
      await prefetch(url)
      expect(readsDevices()).toBe(1)
    }
  )

  it.each(['/karoo?code=ABC234', '/karoo', '/garmin'])('%s does not', async (url) => {
    await prefetch(url)
    expect(calls).toEqual(['GET /api/gps/available'])
  })
})
