import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Marker, Source } from 'react-map-gl/maplibre'
import { Badge, UnstyledButton } from '@mantine/core'
import type { TrackDto } from '@/api/dto'
import { TraceLayers } from '@/components/map/TraceLayers'
import { BADGE_VARIANTS, CLIMB_CATEGORY_COLORS } from '@/lib/badgeColors.generated'
import { climbPoints, pointAt, type ClimbRef } from '@/lib/climbSections'
import { useMapPalette } from '@/lib/mapPalette'
import { ROUTE_CASING_LAYER } from './climbLayers'
import { useClimbLabel } from '@/hooks/useClimbLabel'

interface ClimbLayerProps {
  tracks: readonly TrackDto[]
  refs: readonly ClimbRef[]
  /** The layer is on (the Légende's checkbox). The open climb is drawn whatever. */
  visible: boolean
  open: number | null
  onOpen: (number: number) => void
  /** The layer the halos go under; the route's own casing when left out. */
  beforeId?: string
}

/**
 * A route's climbs on its map (WEB-339): a thick halo under the line of each, and a badge at its
 * summit, the category or, without one, the number. A press on either opens the climb's detail.
 * Render inside the map, after the route's own line, whose casing the halos go under.
 */
export function ClimbLayer({
  tracks,
  refs,
  visible,
  open,
  onOpen,
  beforeId = ROUTE_CASING_LAYER,
}: ClimbLayerProps) {
  const { t } = useTranslation()
  const climbLabel = useClimbLabel()
  const palette = useMapPalette()

  // The geometry of every climb, once per route: opening or closing one only filters it
  const geometry = useMemo(
    () =>
      refs
        .map((ref) => {
          const track = tracks[ref.trackIndex]
          const points = track
            ? climbPoints(track, ref.climb.startDistance, ref.climb.endDistance)
            : []
          return { ref, points, summit: pointAt(points, ref.climb.endDistance) }
        })
        .filter((item) => item.points.length > 1),
    [refs, tracks]
  )
  const drawn = useMemo(
    () => geometry.filter(({ ref }) => visible || ref.number === open),
    [geometry, visible, open]
  )

  const data = useMemo(
    () => ({
      type: 'FeatureCollection' as const,
      features: drawn.map(({ ref, points }) => ({
        type: 'Feature' as const,
        properties: { number: ref.number, selected: ref.number === open },
        geometry: {
          type: 'LineString' as const,
          coordinates: points.map((p) => [p.lon, p.lat]),
        },
      })),
    }),
    [drawn, open]
  )

  return (
    <>
      <Source id="route-climbs" type="geojson" data={data}>
        <TraceLayers
          id="route-climbs"
          stroke="climb"
          color={palette.roles.climb}
          filter={['!', ['get', 'selected']]}
          beforeId={beforeId}
        />
        <TraceLayers
          id="route-climbs-selected"
          stroke="climbSelected"
          color={palette.roles.climbSelected}
          filter={['get', 'selected']}
          beforeId={beforeId}
        />
      </Source>
      {drawn.map(({ ref, summit }) => {
        if (!summit) return null
        const name = climbLabel(ref.climb, ref.number)
        const category = ref.climb.category
        return (
          <Marker
            key={ref.number}
            longitude={summit[0]}
            latitude={summit[1]}
            anchor="bottom"
            style={{ zIndex: ref.number === open ? 2 : 1 }}
          >
            <UnstyledButton
              aria-label={t('routes.climbDetail.open', { name })}
              aria-current={ref.number === open ? 'true' : undefined}
              data-testid="route-climb-badge"
              data-climb={ref.number}
              onClick={(event) => {
                event.stopPropagation()
                onOpen(ref.number)
              }}
              style={{ display: 'block', cursor: 'pointer' }}
            >
              <Badge
                size={ref.number === open ? 'md' : 'sm'}
                color={category ? CLIMB_CATEGORY_COLORS[category] : 'gray'}
                variant={category ? BADGE_VARIANTS.ClimbCategory : 'filled'}
                style={{
                  cursor: 'pointer',
                  boxShadow: 'var(--mantine-shadow-md)',
                  border: `2px solid ${palette.casing}`,
                }}
              >
                {category
                  ? t(
                      `routes.climbCategoryShort.${category satisfies 'HC' | 'CAT1' | 'CAT2' | 'CAT3' | 'CAT4'}`
                    )
                  : ref.number}
              </Badge>
            </UnstyledButton>
          </Marker>
        )
      })}
    </>
  )
}
