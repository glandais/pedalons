/* eslint-disable react-refresh/only-export-components -- the paint builders are exported for the tests */
import { Layer } from 'react-map-gl/maplibre'
import type { ExpressionSpecification, FilterSpecification } from 'maplibre-gl'
import {
  MAP_PALETTE,
  MAP_STROKE,
  MAP_STROKE_HEAT,
  MAP_STROKE_MASS,
  type MapTonePalette,
} from '@/lib/mapColors.generated'
import { useMapPalette } from '@/lib/mapPalette'

type Stroke = keyof typeof MAP_STROKE
/** The zoom-driven strokes: the map of every route, and a team's heat map. */
type TileStroke = 'mass' | 'heat'
type Color = string | ExpressionSpecification
type Dash = readonly [number, number]

const NO_TRANSITION = { duration: 0 } as const
/** The dash of a trace drawn dashed whose stroke has none of its own (`stroke.trackMuted.dash`). */
const DEFAULT_DASH: Dash = MAP_STROKE.trackMuted.dash

/** What a trace is made of: a stroke of the contract, or a zoom-driven one. */
interface Geometry {
  width: number | ExpressionSpecification
  /** Total width of the casing layer: the trace's width plus the casing on each side. */
  casingWidth: number | ExpressionSpecification
  dash?: Dash
}

/** How many of the team's rides and trips rode the route: the property the heat tile carries. */
const RIDES: ExpressionSpecification = ['get', 'rides']

/** The ride counts of the ramp's stops, the same in both tones (checked by the generator). */
const HEAT_RIDES = MAP_PALETTE.light.heat.map((stop) => stop.rides)

/** The colour of a route of the heat map: the ramp of the basemap's tone, read from its `rides`. */
export function heatColor(heat: MapTonePalette['heat']): ExpressionSpecification {
  return [
    'interpolate',
    ['linear'],
    RIDES,
    ...heat.flatMap(({ rides, color }) => [rides, color]),
  ] as unknown as ExpressionSpecification
}

/** The most ridden on top: where routes overlap, that is the one the map is about. */
export const HEAT_SORT_KEY = RIDES

function geometryOf(stroke: Stroke | TileStroke, selected?: boolean): Geometry {
  if (stroke === 'heat') {
    const { stops, casing } = MAP_STROKE_HEAT
    // One even step of width per stop of the ramp, so width and colour say the same thing.
    const at = (extra: number) =>
      [
        'interpolate',
        ['linear'],
        ['zoom'],
        ...stops.flatMap(([zoom, min, max]) => [
          zoom,
          [
            'interpolate',
            ['linear'],
            RIDES,
            ...HEAT_RIDES.flatMap((rides, i) => [
              rides,
              min + ((max - min) * i) / (HEAT_RIDES.length - 1) + extra,
            ]),
          ],
        ]),
      ] as unknown as ExpressionSpecification
    return { width: at(0), casingWidth: at(2 * casing) }
  }
  if (stroke === 'mass') {
    const { stops, casing } = MAP_STROKE_MASS
    const at = (extra: number) =>
      [
        'interpolate',
        ['linear'],
        ['zoom'],
        ...stops.flatMap(([zoom, width]) => [zoom, width + extra]),
      ] as ExpressionSpecification
    return { width: at(0), casingWidth: at(2 * casing) }
  }
  const s: { width: number; casing: number; dash?: Dash } =
    MAP_STROKE[selected ? 'trackSelected' : stroke]
  return { width: s.width, casingWidth: s.width + 2 * s.casing, dash: s.dash }
}

interface PaintOptions {
  stroke: Stroke | TileStroke
  selected?: boolean
  noTransition?: boolean
}

/** Paint of the casing layer: solid, opaque, the width of the trace plus the casing each side. */
export function casingPaint(casing: string, { stroke, selected, noTransition }: PaintOptions) {
  return {
    'line-color': casing,
    'line-width': geometryOf(stroke, selected).casingWidth,
    'line-opacity': 1,
    ...(noTransition && {
      'line-width-transition': NO_TRANSITION,
      'line-opacity-transition': NO_TRANSITION,
    }),
  }
}

/** `true` forces the dash, `false` a solid line; left out, the stroke's own dash (if any) applies. */
function isDashed(stroke: Stroke | TileStroke, selected: boolean | undefined, dashed?: boolean) {
  return dashed ?? !!geometryOf(stroke, selected).dash
}

/** Paint of the trace layer; `dashed` adds the stroke's dash (or the muted one) to the line. */
export function tracePaint(
  color: Color,
  {
    stroke,
    selected,
    noTransition,
    dashed,
    dash: ownDash,
  }: PaintOptions & { dashed?: boolean; dash?: Dash }
) {
  const g = geometryOf(stroke, selected)
  const dash = isDashed(stroke, selected, dashed) ? (ownDash ?? g.dash ?? DEFAULT_DASH) : undefined
  return {
    'line-color': color,
    'line-width': g.width,
    'line-opacity': 1,
    ...(dash && { 'line-dasharray': [...dash] }),
    ...(noTransition && {
      'line-width-transition': NO_TRANSITION,
      'line-opacity-transition': NO_TRANSITION,
    }),
  }
}

/**
 * The gaps of a dashed trace, painted with the casing over a solid one: for a trace cut in pieces of
 * one colour each, whose dash would start again at every piece and read as a solid line
 * (docs/LEDGER_*.md WEB-298). Draw it over the whole, uncut line.
 */
export function dashGapPaint(casing: string, { stroke }: { stroke: Stroke }) {
  const g = geometryOf(stroke)
  const [drawn, gap] = g.dash ?? DEFAULT_DASH
  return { 'line-color': casing, 'line-width': g.width, 'line-dasharray': [gap, drawn] }
}

/** Combines a layer's own filter with another condition. */
function allOf(a: FilterSpecification | undefined, b: FilterSpecification): FilterSpecification {
  return a ? (['all', a, b] as FilterSpecification) : b
}

export interface TraceLayersProps {
  /** Id of the trace layer, kept as it was before the casing; the casing is `${id}-casing`. */
  id: string
  stroke: Stroke | TileStroke
  color: Color
  /** Orders the features of the layer: the highest is drawn last, over the others. */
  sortKey?: ExpressionSpecification
  /** Draw with the `trackSelected` geometry (a map with several traces). */
  selected?: boolean
  /**
   * `true`: the whole trace is dashed. A filter: the features it matches get a dashed layer of their
   * own (`${id}-dashed`) and leave the plain one. Either way the casing stays solid, so the gaps of a
   * dash show the casing and the trace stays one piece.
   */
  dashed?: boolean | FilterSpecification
  /** The dash of the features `dashed` filters, in place of the stroke's (`SURFACE_DASH`). */
  dash?: Dash
  filter?: FilterSpecification
  sourceLayer?: string
  /**
   * Set by the parent `<Source>`, which clones its direct children with it: a `<Layer>` nested in
   * this component would not get it otherwise, and MapLibre refuses a layer without a source.
   */
  source?: string
  visibility?: 'visible' | 'none'
  /** No fade: under the 3D terrain a transition would freeze halfway. */
  noTransition?: boolean
  /** Inserts the layers under this one (it must already exist): a halo under another trace. */
  beforeId?: string
}

/**
 * A trace of a map: a solid casing, then the trace over it. Render it inside a `<Source>`; nothing
 * else draws a trace line (ledger BRAND-12).
 */
export function TraceLayers({
  id,
  stroke,
  color,
  sortKey,
  selected,
  dashed,
  dash,
  filter,
  sourceLayer,
  source,
  visibility,
  noTransition,
  beforeId,
}: TraceLayersProps) {
  const palette = useMapPalette()
  const opts = { stroke, selected, noTransition }
  const common = {
    type: 'line' as const,
    ...(source && { source }),
    ...(sourceLayer && { 'source-layer': sourceLayer }),
    ...(beforeId && { beforeId }),
  }
  // MapLibre validates every key it is given: an undefined `visibility` or `filter` refuses the layer.
  const shared = {
    'line-join': 'round',
    ...(sortKey && { 'line-sort-key': sortKey }),
    ...(visibility && { visibility }),
  } as const
  const round = { 'line-cap': 'round', ...shared } as const
  const butt = { 'line-cap': 'butt', ...shared } as const
  const filterDashed = Array.isArray(dashed) ? (dashed as FilterSpecification) : undefined
  const whole = filterDashed ? false : isDashed(stroke, selected, dashed as boolean | undefined)
  const plainFilter = filterDashed
    ? allOf(filter, ['!', filterDashed] as FilterSpecification)
    : filter

  return (
    <>
      <Layer
        {...common}
        id={`${id}-casing`}
        {...(filter && { filter })}
        layout={round}
        paint={casingPaint(palette.casing, opts)}
      />
      <Layer
        {...common}
        id={id}
        {...(plainFilter && { filter: plainFilter })}
        layout={whole ? butt : round}
        paint={tracePaint(color, { ...opts, dashed: whole })}
      />
      {filterDashed && (
        <Layer
          {...common}
          id={`${id}-dashed`}
          filter={allOf(filter, filterDashed)}
          layout={butt}
          paint={tracePaint(color, { ...opts, dashed: true, dash })}
        />
      )}
    </>
  )
}
