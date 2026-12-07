import { forwardRef, useContext, useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import Map, { NavigationControl, useMap } from 'react-map-gl/maplibre'
import type { MapProps, MapRef } from 'react-map-gl/maplibre'
import * as maplibregl from 'maplibre-gl'
import './setupMaplibreWorker'
import { Terrain3D } from './Terrain3D'
import { MapAttribution } from './MapAttribution'
import { MapScale } from './MapScale'
import { MapImages } from './MapImages'
import { MapStyleSwitcher, type MapStyleSwitcherProps } from './MapStyleSwitcher'
import { MapPanelContext, useMapPanelState } from './mapPanelState'
import { useMapZones } from './mapZones'
import { useMapStyle } from '@/hooks/useMapStyle'

/**
 * Every map control in this app belongs to one of two zones, in one visual language
 * (`mapZones.ts`, docs/LEDGER_*.md WEB-157): the camera column (search, zoom, « Me localiser »,
 * fullscreen) top-left, the display column (basemap panel, « Légende », « Masquer le tracé ») top-right — both
 * bottom-right, under the thumb, on a touch screen. The order within a column is fixed by
 * index.css, not by the mounting order. There is deliberately no per-map position prop — a control
 * that moves between pages is a control the visitor has to look for.
 */
type PedalonsMapProps = Omit<MapProps, 'mapLib' | 'mapStyle' | 'style'> &
  /** The traces the basemap panel lets the visitor show or hide, on a map that holds several. */
  Pick<MapStyleSwitcherProps, 'traces' | 'onTraceToggle'>

export const PedalonsMap = forwardRef<MapRef, PedalonsMapProps>(
  ({ children, traces, onTraceToggle, ...props }, ref) => {
    const { t } = useTranslation()
    // One open panel at a time across the control columns (basemap…). A page that has panels
    // outside the map as well (the planner's toolbar and bottom bar: profile, help) provides the
    // state higher up: the map then shares it.
    const ownPanelState = useMapPanelState()
    const panelState = useContext(MapPanelContext) ?? ownPanelState
    const {
      styleId,
      styles,
      terrainSource,
      setStyleId,
      style,
      terrain3d,
      setTerrain3d,
      hillshade,
      setHillshade,
      hillshadeMode,
      hillshadeBelow,
      lightInDark,
      setLightInDark,
      canForceLight,
    } = useMapStyle()

    // MapLibre's own controls (zoom, compass, fullscreen, geolocation) label themselves in English otherwise.
    // `locale` is a map *construction* option: switching language re-labels the next map to mount,
    // not one already on screen. Fine for tooltips, but don't read this as reactive.
    const locale = useMemo(
      () => ({
        'FullscreenControl.Enter': t('map.fullscreen.enter'),
        'FullscreenControl.Exit': t('map.fullscreen.exit'),
        'GeolocateControl.FindMyLocation': t('map.locate.find'),
        'GeolocateControl.LocationNotAvailable': t('map.locate.unavailable'),
        'NavigationControl.ZoomIn': t('map.zoomIn'),
        'NavigationControl.ZoomOut': t('map.zoomOut'),
        'NavigationControl.ResetBearing': t('map.resetBearing'),
        'Popup.Close': t('map.popup.close'),
      }),
      [t]
    )

    return (
      <MapPanelContext.Provider value={panelState}>
        <Map
          ref={ref}
          mapLib={maplibregl}
          mapStyle={style}
          locale={locale}
          // VersaTiles styles ask for the globe since their v6, the IGN and raster ones don't: without
          // this the projection would change with the basemap. Re-applied on every style load.
          projection="mercator"
          style={{ width: '100%', height: '100%' }}
          // Off as a map *option*, on as a child: `MapAttribution` has to rebuild the control when the
          // basemap changes, which the built-in one — constructed once with the map — cannot do.
          attributionControl={false}
          {...props}
        >
          <CameraNavigationControl />
          <RotationMarker />
          <MapAttribution />
          <MapScale />
          <Terrain3D
            source={terrainSource}
            terrain={terrain3d}
            hillshade={hillshade}
            mode={hillshadeMode}
            below={hillshadeBelow}
          />
          {/* Every trace on the site shows its direction (`routeArrowLayout`): the image is ready on
          every map rather than registered by each page that draws one. */}
          <MapImages />
          <MapStyleSwitcher
            styles={styles}
            currentStyleId={styleId}
            onStyleChange={setStyleId}
            terrain3d={terrain3d}
            hillshade={hillshade}
            hillshadeBuiltIn={hillshadeMode === 'NONE'}
            // No served elevation source, no relief controls: the switches would toggle nothing.
            onTerrain3DChange={terrainSource ? setTerrain3d : undefined}
            onHillshadeChange={terrainSource ? setHillshade : undefined}
            lightMap={lightInDark}
            onLightMapChange={canForceLight ? setLightInDark : undefined}
            traces={traces}
            onTraceToggle={onTraceToggle}
          />
          {children}
        </Map>
      </MapPanelContext.Provider>
    )
  }
)
PedalonsMap.displayName = 'PedalonsMap'

/** Zoom buttons and compass, at the head of the camera column (after the search, if any). */
function CameraNavigationControl() {
  const { camera } = useMapZones()
  return <NavigationControl position={camera} />
}

/**
 * Marks the map container `pdl-map-rotated` while the bearing is off north. On a touch screen
 * index.css hides the zoom buttons (pinch does it) and shows the compass only under that class:
 * six buttons did not fit above the elevation overlay of a phone-sized map. CSS rather than
 * unmounting `NavigationControl`, which would rebuild the control on every rotation.
 */
function RotationMarker() {
  const { current: mapRef } = useMap()

  useEffect(() => {
    if (!mapRef) return
    const map = mapRef.getMap()
    const update = () =>
      map.getContainer().classList.toggle('pdl-map-rotated', Math.round(map.getBearing()) !== 0)
    update()
    map.on('rotate', update)
    return () => {
      map.off('rotate', update)
    }
  }, [mapRef])

  return null
}
