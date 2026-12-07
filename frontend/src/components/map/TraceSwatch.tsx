import { Box } from '@mantine/core'
import { useMapPalette } from '@/lib/mapPalette'

interface TraceSwatchProps {
  /** The trace's colour: a hex of the palette, in the tone of the basemap. */
  color: string
  /** The trace is drawn dashed (a looped colour of `multiTrack`, an unknown surface). */
  dashed?: boolean
  /** `bar`: a stretch of trace (a card's edge); `dot`: a legend pastille. */
  variant?: 'bar' | 'dot'
  /** Length of a `bar`, or diameter of a `dot`, in px. */
  size?: number
  /** Thickness of a `bar`, in px. */
  thickness?: number
  /** The casing around it, when the sample is not in the basemap's tone (a chart's, the theme's). */
  casing?: string
}

/**
 * A sample of a trace outside the map (legend pastille, bar of a group or stage card): the colour
 * the trace has on the basemap, edged with the colour of its casing so a pale one reads on a white
 * surface (ledger BRAND-12).
 */
export function TraceSwatch({
  color,
  dashed = false,
  variant = 'dot',
  size = 12,
  thickness = 6,
  casing: ownCasing,
}: TraceSwatchProps) {
  const palette = useMapPalette()
  const casing = ownCasing ?? palette.casing
  const bar = variant === 'bar'
  return (
    <Box
      component="span"
      aria-hidden
      data-trace-swatch={variant}
      data-dashed={dashed || undefined}
      style={{
        display: 'inline-block',
        flex: 'none',
        width: size,
        height: bar ? thickness : size,
        borderRadius: bar ? thickness : '50%',
        boxSizing: 'content-box',
        border: `1.5px solid ${casing}`,
        // The gaps of a dash show the casing, as on the map.
        background: dashed
          ? `repeating-linear-gradient(90deg, ${color} 0 4px, ${casing} 4px 6px)`
          : color,
      }}
    />
  )
}
