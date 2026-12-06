import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, renderHook, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ApiClientError } from '@/lib/apiError'
import { CALLER_RENDERED_ERROR_CODES } from '@/lib/apiError'
import { ErrorCode } from '@/api/dto'
import { routeInUseOf } from './routeInUse'
import { useRouteInUseRefusal } from './useRouteInUseRefusal'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const refusal = (details: Record<string, unknown>) =>
  new ApiClientError(409, { code: 'ROUTE_IN_USE', errorDetails: details } as never)

afterEach(cleanup)

describe('routeInUseOf', () => {
  it('reads the details of a ROUTE_IN_USE refusal', () => {
    const found = routeInUseOf(
      refusal({ type: 'ROUTE_IN_USE', rides: 2, trips: 0, stages: 1, usages: [], truncated: true })
    )
    expect(found).toMatchObject({ rides: 2, trips: 0, stages: 1, truncated: true })
  })

  it('tolerates an unreadable body and ignores other failures', () => {
    expect(routeInUseOf(refusal({}))).toMatchObject({ rides: 0, usages: [], truncated: false })
    expect(routeInUseOf(new Error('boom'))).toBeUndefined()
    expect(
      routeInUseOf(new ApiClientError(409, { code: 'ENTITY_NOT_DELETED' } as never))
    ).toBeUndefined()
  })

  it('is rendered by the caller, not by the generic toast', () => {
    expect(CALLER_RENDERED_ERROR_CODES.has(ErrorCode.ROUTE_IN_USE)).toBe(true)
    expect(CALLER_RENDERED_ERROR_CODES.has(ErrorCode.ENTITY_NOT_DELETED)).toBe(false)
  })
})

describe('useRouteInUseRefusal', () => {
  it('does not take another failure', () => {
    const { result } = renderHook(() => useRouteInUseRefusal('copains'), { wrapper: Wrapper })
    expect(result.current.offer(new Error('boom'))).toBe(false)
  })

  it('shows the counts alone when no usage is listed, and the cut of a long list', async () => {
    function Probe() {
      const refusalHandler = useRouteInUseRefusal('copains')
      return (
        <>
          <button
            type="button"
            onClick={() =>
              refusalHandler.offer(
                refusal({ rides: 3, trips: 0, stages: 2, usages: [], truncated: true })
              )
            }
          >
            go
          </button>
          {refusalHandler.dialog}
        </>
      )
    }
    render(<Probe />, { wrapper: Wrapper })
    act(() => screen.getByText('go').click())
    const blocked = await screen.findByTestId('route-purge-blocked')
    expect(blocked).toHaveTextContent('3 sorties, 2 étapes')
    expect(blocked).toHaveTextContent("et d'autres")
    expect(blocked.querySelectorAll('a')).toHaveLength(0)
  })

  it('names a stage under its trip', async () => {
    function Probe() {
      const refusalHandler = useRouteInUseRefusal('copains')
      return (
        <>
          <button
            type="button"
            onClick={() =>
              refusalHandler.offer(
                refusal({
                  rides: 0,
                  trips: 0,
                  stages: 1,
                  truncated: false,
                  usages: [
                    {
                      type: 'TRIP',
                      slug: 'tour',
                      name: 'Tour',
                      stageName: 'Jour 2',
                      deleted: false,
                    },
                  ],
                })
              )
            }
          >
            go
          </button>
          {refusalHandler.dialog}
        </>
      )
    }
    render(<Probe />, { wrapper: Wrapper })
    act(() => screen.getByText('go').click())
    expect(await screen.findByRole('link', { name: /Tour, étape « Jour 2 »/ })).toHaveAttribute(
      'href',
      '/teams/copains/trips/tour'
    )
  })
})

function Wrapper({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={new QueryClient()}>
      <MantineProvider>
        <MemoryRouter>{children}</MemoryRouter>
      </MantineProvider>
    </QueryClientProvider>
  )
}
