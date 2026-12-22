import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { UserExportEmailStatus, UserExportStatus, type UserExportDto } from '@/api/dto'
import { AXIOS_INSTANCE } from '@/lib/axiosInstance'

vi.mock('./useAuth', () => ({ useAuth: () => ({ isAuthenticated: true }) }))

import { useDataExport } from './useDataExport'

/** A READY export is read again while its mail is still to leave (docs/LEDGER_*.md WEB-399). */
let emailStatus: UserExportEmailStatus
let reads: number
const originalAdapter = AXIOS_INSTANCE.defaults.adapter

beforeEach(() => {
  vi.useFakeTimers()
  reads = 0
  emailStatus = UserExportEmailStatus.PENDING
  AXIOS_INSTANCE.defaults.adapter = async (config) => {
    reads += 1
    const data: UserExportDto = {
      id: 'e1',
      status: UserExportStatus.READY,
      requestedAt: '2026-12-01T10:00:00Z',
      emailStatus,
    }
    return { status: 200, statusText: '', headers: {}, config, data }
  }
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  AXIOS_INSTANCE.defaults.adapter = originalAdapter
})

const elapse = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

async function open() {
  const client = new QueryClient()
  const { result } = renderHook(() => useDataExport(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  })
  await elapse(0)
  return result
}

describe('useDataExport', () => {
  it.each([UserExportEmailStatus.SENT, UserExportEmailStatus.ABANDONED])(
    'reads again every 30 s while the mail is pending, and no more once %s',
    async (last) => {
      const result = await open()
      expect(reads).toBe(1)
      await elapse(29_000)
      expect(reads).toBe(1)
      await elapse(1_000)
      expect(reads).toBe(2)
      emailStatus = last
      await elapse(30_000)
      expect(reads).toBe(3)
      // React Query tells its observers on a timer of its own
      await elapse(1)
      expect(result.current.latestExport?.emailStatus).toBe(last)
      await elapse(600_000)
      expect(reads).toBe(3)
    }
  )
})
