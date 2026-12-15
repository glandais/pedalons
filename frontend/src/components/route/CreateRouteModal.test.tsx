import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProfile, RouteGeneratorType, SurfaceType } from '@/api/dto'
import type { TeamDetailDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
vi.mock('@/api/endpoints/routes/routes', () => ({
  useCreateRoute: () => ({ mutateAsync: vi.fn(), isPending: false, error: null }),
}))
const editorProps = vi.hoisted(() => ({
  current: undefined as Record<string, unknown> | undefined,
}))
vi.mock('./RouteEditor', () => ({
  RouteEditor: (props: Record<string, unknown>) => {
    editorProps.current = props
    return null
  },
}))

import { CreateRouteModal } from './CreateRouteModal'

const team = { slug: 'team', defaultContentVisibility: 'TEAM' } as unknown as TeamDetailDto

function renderModal(props: Partial<React.ComponentProps<typeof CreateRouteModal>> = {}) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MantineProvider>
        <CreateRouteModal
          isOpen
          onClose={vi.fn()}
          onRouteCreated={vi.fn()}
          team={team}
          {...props}
        />
      </MantineProvider>
    </QueryClientProvider>
  )
  return editorProps.current as Record<string, unknown> & {
    initialValues: { surfaceType: SurfaceType }
  }
}

afterEach(() => {
  cleanup()
  editorProps.current = undefined
})

describe('CreateRouteModal', () => {
  it('keeps the editor actions in sight at the foot of the dialog (WEB-336)', () => {
    expect(renderModal().stickyActions).toBe(true)
  })

  it('relays the initial props to the editor', () => {
    const file = new File(['x'], 'a.gpx')
    const generated = { polyline: 'abc', type: RouteGeneratorType.GRAVEL, distanceM: 1000 }
    const props = renderModal({
      initialGpxFile: file,
      initialDraw: true,
      initialGenerated: generated,
      initialProfile: RouterProfile.MTB,
    })
    expect(props.initialGpxFile).toBe(file)
    expect(props.initialDraw).toBe(true)
    expect(props.initialGenerated).toBe(generated)
    expect(props.initialProfile).toBe(RouterProfile.MTB)
  })

  it('takes the surface from the generated route', () => {
    const props = renderModal({
      initialGenerated: { polyline: 'abc', type: RouteGeneratorType.GRAVEL, distanceM: 1 },
      initialSurfaceType: SurfaceType.MTB,
    })
    expect(props.initialValues.surfaceType).toBe(SurfaceType.GRAVEL)
  })

  it('takes initialSurfaceType without a generated route', () => {
    expect(renderModal({ initialSurfaceType: SurfaceType.MTB }).initialValues.surfaceType).toBe(
      SurfaceType.MTB
    )
  })

  it('defaults to ROAD', () => {
    expect(renderModal().initialValues.surfaceType).toBe(SurfaceType.ROAD)
  })
})
