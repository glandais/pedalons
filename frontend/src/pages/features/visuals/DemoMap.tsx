import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { Box } from '@mantine/core'
import { useTranslation } from 'react-i18next'
import { useGetConfig } from '@/api/endpoints/configuration/configuration'
import { resolveMapChoice, styleUrlFor } from '@/components/map/mapStyles'
import { useResolvedColorScheme } from '@/hooks/useResolvedColorScheme'

export type DemoMapScene = 'generator' | 'group' | 'weather'

// The map engine stays out of the page's own chunk: it loads once a map is near the viewport.
const DemoMapView = lazy(() => import('./DemoMapView').then((m) => ({ default: m.DemoMapView })))

/**
 * A real MapLibre map used as an illustration: no interaction, framed on its scene's route, the
 * basemap strictly following light/dark (the visitor's saved basemap is ignored on purpose). It
 * fills its parent (`pos="relative"` with a height). Until the box nears the viewport — and on the
 * server, in the tests — the ground colour stands in at the same size, so nothing shifts.
 */
export function DemoMap({ scene }: { scene: DemoMapScene }) {
  const ref = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)
  const { data: config } = useGetConfig()
  const dark = useResolvedColorScheme() === 'dark'
  const { i18n } = useTranslation()
  const basemap = resolveMapChoice(config?.mapStyles ?? [], null)
  const styleUrl = basemap ? styleUrlFor(basemap, dark, i18n.language) : undefined

  useEffect(() => {
    const node = ref.current
    if (near || !node || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true)
          observer.disconnect()
        }
      },
      { rootMargin: '200px 0px' }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [near])

  return (
    <Box
      ref={ref}
      pos="absolute"
      inset={0}
      aria-hidden
      // React 19 boolean: keeps the attribution links and anything else out of the tab order.
      {...{ inert: true }}
      data-testid="demo-map"
      data-scene={scene}
      bg="light-dark(var(--mantine-color-gray-1), var(--mantine-color-dark-6))"
      style={{ pointerEvents: 'none', overflow: 'hidden' }}
    >
      {near && basemap && styleUrl && (
        <Suspense fallback={null}>
          <DemoMapView
            scene={scene}
            styleUrl={styleUrl}
            attribution={basemap.attribution ?? undefined}
            dark={dark}
          />
        </Suspense>
      )}
    </Box>
  )
}
