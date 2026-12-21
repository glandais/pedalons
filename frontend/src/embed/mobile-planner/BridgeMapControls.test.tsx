import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { ErrorCode } from '@/api/dto'
import { ApiClientError } from '@/lib/apiError'
import { frenchT } from '@/test/frenchT'

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
}))

// No map: the control's container is put in the document as MapLibre would, once.
const boxes = vi.hoisted(() => ({ control: null as { onAdd: () => HTMLElement } | null }))
vi.mock('react-map-gl/maplibre', () => ({
  useMap: () => ({ current: undefined }),
  useControl: (create: () => { onAdd: () => HTMLElement }) => {
    if (!boxes.control) {
      boxes.control = create()
      document.body.appendChild(boxes.control.onAdd())
    }
    return boxes.control
  },
}))
vi.mock('maplibre-gl', () => ({ Marker: vi.fn() }))

const bridge = vi.hoisted(() => ({ searchPlaces: vi.fn(), resolvePlace: vi.fn() }))
vi.mock('./bridge', () => ({ ...bridge, onPosition: vi.fn(), post: vi.fn() }))

import { BridgeSearchControl } from './BridgeMapControls'

async function pickAnnecy() {
  render(<BridgeSearchControl />)
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'annecy' } })
  fireEvent.click(await screen.findByText('Annecy, France'))
}

describe('BridgeSearchControl, the position of the picked place refused', () => {
  beforeEach(() => {
    bridge.searchPlaces.mockResolvedValue([
      { id: 'whosonfirst:locality:101750851', displayName: 'Annecy, France' },
    ])
  })

  afterEach(() => {
    cleanup()
    boxes.control = null
    document.body.innerHTML = ''
    vi.clearAllMocks()
  })

  it('says the daily limit is reached, until the search is typed in again (API-313)', async () => {
    bridge.resolvePlace.mockRejectedValue(
      new ApiClientError(429, { code: ErrorCode.GEOCODING_DAILY_LIMIT_REACHED })
    )
    await pickAnnecy()

    expect(await screen.findByText(frenchT('map.search.dailyLimit'))).toBeInTheDocument()
    expect(screen.queryByText(frenchT('geocoder.resolveFailed'))).toBeNull()

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'an' } })
    expect(screen.queryByText(frenchT('map.search.dailyLimit'))).toBeNull()
  })

  it('keeps the general message for any other failure', async () => {
    bridge.resolvePlace.mockRejectedValue(
      new ApiClientError(503, { code: ErrorCode.GEOCODING_UNAVAILABLE })
    )
    await pickAnnecy()

    expect(await screen.findByText(frenchT('geocoder.resolveFailed'))).toBeInTheDocument()
    expect(screen.queryByText(frenchT('map.search.dailyLimit'))).toBeNull()
  })
})
