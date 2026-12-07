import { Suspense, useEffect, useRef, useState } from 'react'
import { Box, Skeleton, useMantineTheme } from '@mantine/core'

/** The share of its box a phone has to show before the map is worth mounting. */
const PHONE_VISIBLE_SHARE = 0.5

/**
 * Mounts a detail page's map once it is on screen (docs/LEDGER_*.md WEB-96). MapLibre costs a
 * mid-range phone its longest main-thread tasks, and it used to pay them while the page was still
 * hydrating, for a map below the fold.
 *
 * Below md, where the page is stacked, « on screen » is half of the map, not its first pixel: the
 * top of a ride's map already shows at the bottom of a phone's first screen, so any intersection
 * would mount it at load. From md the first pixel is enough: a laptop shows a third of the map
 * beside the text, has the power to draw it, and a grey box there would look broken. Once mounted
 * it stays.
 *
 * `children` must be a `React.lazy` component, or its chunk loads with the page all the same.
 * Nothing is mounted on the server nor on the hydration render: both draw the placeholder, which
 * takes `height`, the mounted view's whole height, so that nothing shifts.
 */
export function DeferredMap({ height, children }: { height: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(false)
  const { md } = useMantineTheme().breakpoints

  useEffect(() => {
    const node = ref.current
    if (shown || !node) return
    const share = window.matchMedia(`(min-width: ${md})`).matches ? 0 : PHONE_VISIBLE_SHARE
    const observer = new IntersectionObserver(
      (entries) => {
        // `isIntersecting` is true from the first pixel, whatever the threshold: read the ratio too
        if (entries.some((e) => e.isIntersecting && e.intersectionRatio >= share)) setShown(true)
      },
      { threshold: share }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [shown, md])

  return (
    <Box ref={ref} data-testid="deferred-map">
      {shown ? (
        <Suspense fallback={<Skeleton height={height} radius="md" />}>{children}</Suspense>
      ) : (
        // Still: nothing is loading yet
        <Skeleton height={height} radius="md" animate={false} />
      )}
    </Box>
  )
}
