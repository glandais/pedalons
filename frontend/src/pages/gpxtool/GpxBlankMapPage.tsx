import { useTranslation } from 'react-i18next'
import { LocateControl } from '@/components/map/LocateControl'
import { IconArrowLeft } from '@tabler/icons-react'
import { ActionIcon, Box, Skeleton } from '@mantine/core'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { MapFullscreenControl } from '@/components/map/MapFullscreenControl'
import { MapFullscreenShell } from '@/components/map/MapFullscreenShell'
import { MapSearchControl } from '@/components/map/MapSearchControl'
import { PedalonsMap } from '@/components/map/PedalonsMap'
import { paths } from '@/config/paths'
import { useAuth } from '@/hooks/useAuth'
import { useBarePageTitle } from '@/hooks/useDocumentTitle'
import { useDefaultMapView } from '@/hooks/useDefaultMapView'
import { useMapViewParam } from '@/hooks/useMapViewParam'
import { useResolvedColorScheme } from '@/hooks/useResolvedColorScheme'

/**
 * A map with no track on it (`/outils-gpx/carte`): basemaps, relief and hillshade from
 * {@link PedalonsMap}, plus browser fullscreen and "where am I". Public — it reads nothing but
 * `/api/config`. Bare layout (no AppShell), so it owns its `document.title`, with the slim toolbar
 * of `RouteFullscreenView` minus the stats and the elevation strip.
 */
export function GpxBlankMapPage() {
  const { t } = useTranslation()
  // The tools' home asks for a sign-in: an anonymous visitor, who may open this map from a link, goes
  // back to the site's home instead (WEB-374)
  const { isAuthenticated } = useAuth()
  const colorScheme = useResolvedColorScheme()
  const defaultView = useDefaultMapView()
  // `?map=z/lat/lon` opens where a shared link or a reload left the map; the default otherwise.
  const { initialView: urlView, onMoveEnd } = useMapViewParam()
  // Still held until /api/config lands: without it the map has no style to paint.
  const initialViewState = defaultView && (urlView ?? defaultView)
  const title = t('gpxTools.blankMap.pageTitle')

  useBarePageTitle('gpx-tools-blank-map', {})

  return (
    <MapFullscreenShell
      titleAsHeading
      leading={
        <ActionIcon
          component={PrefetchLink}
          to={isAuthenticated ? paths.gpxTools() : paths.home()}
          variant="subtle"
          size="lg"
          aria-label={t('actions.back')}
        >
          <IconArrowLeft size={20} />
        </ActionIcon>
      }
      title={title}
    >
      <Box className={colorScheme === 'dark' ? 'dark' : undefined} h="100%">
        {!initialViewState ? (
          // /api/config hasn't said where to open yet: no map at an invented position.
          <Skeleton h="100%" w="100%" radius={0} />
        ) : (
          <PedalonsMap initialViewState={initialViewState} onMoveEnd={onMoveEnd}>
            <MapSearchControl />
            <MapFullscreenControl />
            <LocateControl trackUserLocation />
          </PedalonsMap>
        )}
      </Box>
    </MapFullscreenShell>
  )
}
