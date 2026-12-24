import { useEffect, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { IconListDetails } from '@tabler/icons-react'
import { Anchor, Checkbox, Divider, Group, Stack, Text } from '@mantine/core'
import { WeatherStatus } from '@/api/dto'
import { WeatherStaleBadge } from '@/components/weather/WeatherStaleBadge'
import { useMediaMatch } from '@/hooks/useResponsive'
import { useUnits } from '@/hooks/useUnits'
import { useMapPalette } from '@/lib/mapPalette'
import {
  SURFACE_CLASS_LABEL_KEYS,
  isDashedClass,
  plannerSurfaceColors,
  presentSurfaceClasses,
} from '@/lib/plannerSurface'
import type { TraceLegendContent, WindLegendSubject } from '@/lib/traceLegend'
import {
  TRACK_CLASS_LABEL_KEYS,
  isDashedTrackClass,
  isTraffic,
  surfaceShares,
  trackClassColors,
} from '@/lib/trackSurface'
import { MapPanel } from './MapPanel'
import { useMapPanel } from './mapPanelState'
import { OsmCredit } from './OsmCredit'
import { TraceRamp } from './TraceRamp'
import { TraceSwatch } from './TraceSwatch'

const SPEED_DEFAULT_KEYS = {
  group: 'rides.weather.leg.speedDefault',
  stage: 'trips.weather.speedDefault',
  trip: 'trips.weather.map.speedDefault',
  track: 'gpxTools.weather.mapSpeedDefault',
} as const satisfies Record<WindLegendSubject, string>

const TITLE_KEYS = {
  grade: 'routes.surface.colorBy.grade',
  surface: 'routes.surface.colorBy.surface',
  wind: 'rides.weather.map.legend',
  difficulty: 'rides.weather.map.difficulty.legend',
} as const satisfies Record<Exclude<TraceLegendContent['mode'], 'retouch'>, string>

/** One colour of the line and its word. */
function LegendKey({
  color,
  dashed,
  children,
}: {
  color: string
  dashed?: boolean
  children: ReactNode
}) {
  return (
    <Group gap="xs" wrap="nowrap">
      <TraceSwatch color={color} dashed={dashed} variant="bar" size={22} thickness={6} />
      <Text size="xs">{children}</Text>
    </Group>
  )
}

/**
 * The whole legend of what colours a map's line (docs/LEDGER_*.md WEB-282), in the colours the line
 * has on the basemap on screen (ledger BRAND-12): the grade's and the equivalent grade's ramp, the
 * wind's with its lengths, the surface classes present, or the strokes of a retouch. The credits of the data shown close it —
 * on a fullscreen map it is the one place that holds them all.
 */
export function TraceLegend({ content }: { content: TraceLegendContent }) {
  const { t } = useTranslation()
  const { speed } = useUnits()
  const palette = useMapPalette()

  return (
    <Stack gap={6} data-testid="trace-legend" data-mode={content.mode}>
      {content.mode !== 'retouch' && (
        <Group gap="xs" justify="space-between">
          <Text size="sm" fw={600}>
            {t(TITLE_KEYS[content.mode])}
          </Text>
          {'leg' in content && content.leg.status === WeatherStatus.STALE && <WeatherStaleBadge />}
        </Group>
      )}
      {content.mode === 'retouch' ? (
        <>
          {content.kept && (
            <LegendKey color={palette.roles.track}>{t('routeRetouch.legend.kept')}</LegendKey>
          )}
          {content.changed && (
            <LegendKey color={palette.roles.trackChanged}>{t('routeRetouch.legend.new')}</LegendKey>
          )}
          <LegendKey color={palette.roles.trackMuted} dashed>
            {t(
              content.others
                ? 'routeRetouch.legend.originalAndOthers'
                : 'routeRetouch.legend.original'
            )}
          </LegendKey>
        </>
      ) : content.mode === 'surface' ? (
        <>
          {'planned' in content
            ? presentSurfaceClasses(content.planned).map((c) => (
                <LegendKey
                  key={c}
                  color={plannerSurfaceColors(palette)[c]}
                  dashed={isDashedClass(c)}
                >
                  {t(SURFACE_CLASS_LABEL_KEYS[c])}
                </LegendKey>
              ))
            : surfaceShares(content.tracks).map(({ surface }) => (
                <LegendKey
                  key={surface}
                  color={trackClassColors(palette)[surface]}
                  dashed={isDashedTrackClass(surface)}
                >
                  {t(TRACK_CLASS_LABEL_KEYS[surface])}
                </LegendKey>
              ))}
          {'tracks' in content &&
            surfaceShares(content.tracks).some((s) => isTraffic(s.surface)) && (
              <Text size="xs" c="dimmed">
                {t('routes.surface.trafficHint')}
              </Text>
            )}
          <OsmCredit />
        </>
      ) : (
        <TraceRamp content={content} palette={palette} />
      )}
      {'leg' in content && (
        <>
          {content.unknownWind && (
            <LegendKey color={palette.slope.neutral}>
              {t('rides.weather.relativeWindUnknown')}
            </LegendKey>
          )}
          <Text size="xs" c="dimmed">
            {t(
              content.mode === 'difficulty'
                ? 'rides.weather.map.difficulty.explain'
                : 'rides.weather.map.intensity'
            )}
          </Text>
          {content.leg.speedIsDefault && (
            <Text size="xs" c="dimmed">
              {t(SPEED_DEFAULT_KEYS[content.subject ?? 'group'], {
                speed: speed(content.leg.averageSpeed),
              })}
            </Text>
          )}
          {content.attribution && (
            <Text size="xs" c="dimmed">
              {t('rides.weather.attribution')}{' '}
              <Anchor
                href={content.attribution.url}
                target="_blank"
                rel="noopener noreferrer"
                inherit
              >
                {content.attribution.name}
              </Anchor>
            </Text>
          )}
        </>
      )}
    </Stack>
  )
}

/** A trace the visitor can show or hide on its own: a ride's route, a trip's stage. */
export interface TraceOption {
  id: string
  label: string
  /** Its length, metres. */
  distance: number
  /** What its sample shows, as a CSS background: the colour of its line, or the wind's ramp. */
  swatch: string
  /** The trace is drawn dashed on the map (a looped colour): its sample is too. */
  dashed?: boolean
  visible: boolean
}

/** The traces of a map that holds several, one checkbox each (docs/LEDGER_*.md WEB-283). */
export function TraceList({
  traces,
  onToggle,
}: {
  traces: readonly TraceOption[]
  onToggle: (id: string) => void
}) {
  const { t } = useTranslation()
  const { distance } = useUnits()
  return (
    <Stack gap="xs" role="group" aria-label={t('map.traces.title')} data-testid="trace-list">
      {traces.map((trace) => (
        <Checkbox
          key={trace.id}
          size="sm"
          checked={trace.visible}
          onChange={() => onToggle(trace.id)}
          styles={{ body: { alignItems: 'center' }, labelWrapper: { flex: 1, minWidth: 0 } }}
          label={
            <Group gap="xs" wrap="nowrap">
              <TraceSwatch
                color={trace.swatch}
                dashed={trace.dashed}
                variant="bar"
                size={22}
                thickness={6}
              />
              <Text size="sm" lineClamp={2} style={{ flex: 1 }}>
                {trace.label}
              </Text>
              <Text size="xs" c="dimmed" style={{ whiteSpace: 'nowrap' }}>
                {distance(trace.distance)}
              </Text>
            </Group>
          }
        />
      ))}
    </Stack>
  )
}

/** Room for the panel beside the traces, and a pointer for which it is not a sheet over the page. */
const OPEN_ON_ARRIVAL = '(pointer: fine) and (min-width: 48em)'

/** A layer of the map the panel switches on and off, under the legend (a route's climbs, WEB-339). */
export interface MapLayerOption {
  id: string
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}

interface TraceLegendControlProps {
  /** Layers that can be shown or hidden: one checkbox each, under the legend. */
  layers?: readonly MapLayerOption[]
  /** What colours the lines; none where each trace has its own colour. */
  content?: TraceLegendContent
  /**
   * The traces of a map that holds several. The panel is then the only place saying whose trace is
   * whose: it is open on arrival — except on a touch screen, where it is a sheet over the page, and
   * on a narrow window — and stays open while the map is used.
   */
  traces?: readonly TraceOption[]
  onTraceToggle?: (id: string) => void
  /**
   * The trace the colours are about, when the map has others (a ride's chosen group,
   * docs/LEDGER_*.md WEB-310): it is named above its colours and `traces` are the others, below. The
   * page already says which group is chosen: the panel waits for its button.
   */
  subject?: { label: string; distance: number }
  /**
   * The map has just zoomed on one stretch (an open climb, WEB-340): the panel, open since the
   * arrival, would cover it on a low map. It folds; its button opens it again.
   */
  focused?: boolean
}

/** The « Légende » button of a map's display column and its panel. */
export function TraceLegendControl({
  content,
  traces,
  onTraceToggle,
  subject,
  layers,
  focused = false,
}: TraceLegendControlProps) {
  const { t } = useTranslation()
  const { distance } = useUnits()
  const listed = !!traces && traces.length > 0 && !!onTraceToggle
  const several = listed && !subject && traces.length > 1
  const { setOpened, close } = useMapPanel('legend')
  const roomy = useMediaMatch(OPEN_ON_ARRIVAL)
  const arrived = useRef(false)
  useEffect(() => {
    if (arrived.current || !several || !roomy) return
    arrived.current = true
    setOpened(true)
  }, [several, roomy, setOpened])
  // Once per zoom: the panel opened again by its button stays
  const wasFocused = useRef(false)
  useEffect(() => {
    if (focused && !wasFocused.current) close()
    wasFocused.current = focused
  }, [focused, close])

  const hasLayers = !!layers && layers.length > 0
  if (!content && !listed && !hasLayers) return null
  return (
    <MapPanel
      id="legend"
      zone="display"
      slot="legend"
      label={t('map.legend.title')}
      title={t('map.legend.title')}
      icon={<IconListDetails size={20} />}
      width={300}
      stays={listed}
    >
      {subject && (
        <Group gap="xs" wrap="nowrap" mb="xs" data-testid="trace-subject">
          <Text size="sm" fw={600} lineClamp={2} style={{ flex: 1 }}>
            {subject.label}
          </Text>
          <Text size="xs" c="dimmed" style={{ whiteSpace: 'nowrap' }}>
            {distance(subject.distance)}
          </Text>
        </Group>
      )}
      {!subject && listed && <TraceList traces={traces} onToggle={onTraceToggle} />}
      {!subject && listed && content && <Divider my="sm" />}
      {content && <TraceLegend content={content} />}
      {subject && listed && (
        <>
          <Divider my="sm" />
          <Text size="sm" fw={600} mb="xs">
            {t('map.traces.others')}
          </Text>
          <TraceList traces={traces} onToggle={onTraceToggle} />
        </>
      )}
      {hasLayers && (
        <>
          {(content || listed) && <Divider my="sm" />}
          <Stack
            gap="xs"
            role="group"
            aria-label={t('map.layers.title')}
            data-testid="trace-layers"
          >
            {layers.map((layer) => (
              <Checkbox
                key={layer.id}
                size="xs"
                label={layer.label}
                checked={layer.checked}
                onChange={(event) => layer.onChange(event.currentTarget.checked)}
              />
            ))}
          </Stack>
        </>
      )}
    </MapPanel>
  )
}
