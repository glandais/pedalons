import { useTranslation } from 'react-i18next'
import type { MapLayerOption } from '@/components/map/TraceLegend'
import type { RouteClimbLayer } from '../RouteMapView'

/** The « Cols et montées » checkbox of a map's legend; none for a route without a climb. */
export function useClimbLegendLayers(layer?: RouteClimbLayer): MapLayerOption[] | undefined {
  const { t } = useTranslation()
  if (!layer || layer.refs.length === 0) return undefined
  return [
    {
      id: 'climbs',
      label: t('routes.climbLayer.label', { n: layer.refs.length }),
      checked: layer.visible,
      onChange: layer.onToggle,
    },
  ]
}
