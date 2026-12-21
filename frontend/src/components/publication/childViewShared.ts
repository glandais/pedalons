import type { NavigateFunction } from 'react-router-dom'
import { multiTrackStroke, useMapPalette } from '@/lib/mapPalette'
import { withKeptScroll } from '@/lib/reveal'
import type { ColorByOption } from '@/components/route/ColorByControl'

/*
 * What a ride's page (its groups) and a trip's page (its stages) do the same way (WEB-374): the
 * stroke of a child's trace, and the push to a child's address for a layer asked on « Tous ». The
 * column that holds an open climb's detail is `ClimbColumnPanel`.
 */

/**
 * The stroke of each child's trace on the map: the map's own rule (R10), in the palette of the
 * basemap on screen. `indexes` is the child's index among the map's tracks.
 */
export function useTrackStrokeOf(indexes: ReadonlyMap<string, number>) {
  const palette = useMapPalette()
  return (childId: string) => {
    const index = indexes.get(childId)
    return index === undefined ? undefined : multiTrackStroke(palette, index)
  }
}

/**
 * « Tous »: a layer asked for goes to that child's address in this mode. A PUSH — « Tous » is the
 * publication's address —, the page where it was. `pathOf` says the address, `undefined` when no
 * child is in view.
 */
export function goToLayerOf(
  navigate: NavigateFunction,
  pathOf: (color: ColorByOption) => string | undefined
) {
  return (color: ColorByOption) => {
    const path = pathOf(color)
    if (!path) return
    void navigate(path, { state: withKeptScroll() })
  }
}
