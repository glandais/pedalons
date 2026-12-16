import { useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { VisuallyHidden } from '@mantine/core'
import { useElementSize } from '@mantine/hooks'
import { useUnits } from '@/hooks/useUnits'
import { elevationAt, type ClimbSection, type SteepRamp } from '@/lib/climbSections'
import { slopeColor, useThemePalette } from '@/lib/mapPalette'

export const CLIMB_PROFILE_HEIGHT = 180
/** A section narrower than this (px) has its percentage written turned upright, in smaller type. */
export const MIN_LABEL_WIDTH = 28
/** Under this width (px) two upright labels would overlap: the percentage is left to the title. */
export const MIN_UPRIGHT_WIDTH = 11
const TOP = 26
const AXIS_FROM_BOTTOM = 46
const FLOOR = 8
const MIN_SPAN = 20
const SIDE = 4

const RAMP_MARK = '▲'
const BACKGROUND = 'var(--mantine-color-body)'

interface ProfilePoint {
  d: number
  z: number | undefined
}

interface ClimbProfileProps {
  points: readonly ProfilePoint[]
  sections: readonly ClimbSection[]
  ramps: readonly SteepRamp[]
  /** Foot and summit, m in the track's frame. */
  S: number
  E: number
  /** From the track's frame to the route's km (`ClimbRef.offset`): added to the labels alone. */
  offset?: number
}

/**
 * The profile of a climb alone (ledger WEB-339): one area per section, coloured by its grade on the
 * ramp of the map and the other profiles, the percentage written on it (colour alone does not say it,
 * to a colour-blind eye), the steep stretches marked under the axis. The curve is the track's
 * altitude; a climb without any is drawn from its sections' grades.
 */
export function ClimbProfile({ points, sections, ramps, S, E, offset = 0 }: ClimbProfileProps) {
  const { t } = useTranslation()
  const { distance, elevation, wholeGrade } = useUnits()
  const palette = useThemePalette()
  const { ref, width } = useElementSize()
  const height = CLIMB_PROFILE_HEIGHT

  // The altitude curve: the track's, or the sections' own grades chained from 0
  const curve = useMemo<{ d: number; z: number }[]>(() => {
    const known = points.filter((p): p is { d: number; z: number } => p.z !== undefined)
    if (known.length >= 2) return known
    const result = [{ d: S, z: 0 }]
    let z = 0
    for (const s of sections) {
      z += (s.grade * (s.to - s.from)) / 100
      result.push({ d: s.to, z })
    }
    return result
  }, [points, sections, S])

  const curveRead = useMemo(() => curve.map((p) => ({ ...p, lon: 0, lat: 0 })), [curve])
  const pointsRead = useMemo(() => points.map((p) => ({ ...p, lon: 0, lat: 0 })), [points])
  const zAt = useCallback((m: number) => elevationAt(curveRead, m) ?? 0, [curveRead])
  const footZ = elevationAt(pointsRead, S)
  const topZ = elevationAt(pointsRead, E)

  const L = E - S
  const baseline = height - AXIS_FROM_BOTTOM
  const left = SIDE
  const right = Math.max(left + 1, width - SIDE)
  const x = (m: number) => left + ((m - S) / L) * (right - left)
  const zs = curve.map((p) => p.z)
  const zMin = Math.min(...zs)
  const span = Math.max(Math.max(...zs) - zMin, MIN_SPAN)
  const y = (z: number) => baseline - FLOOR - ((z - zMin) / span) * (baseline - FLOOR - TOP)

  const area = (section: ClimbSection): string => {
    const inside = curve.filter((p) => p.d > section.from && p.d < section.to)
    const line = [
      { d: section.from, z: zAt(section.from) },
      ...inside,
      { d: section.to, z: zAt(section.to) },
    ]
    const path = line.map((p) => `${x(p.d).toFixed(1)},${y(p.z).toFixed(1)}`)
    return [
      `${x(section.from).toFixed(1)},${baseline}`,
      ...path,
      `${x(section.to).toFixed(1)},${baseline}`,
    ].join(' ')
  }

  const sectionText = (s: ClimbSection) =>
    t('routes.climbDetail.section', {
      from: distance(s.from + offset),
      to: distance(s.to + offset),
      grade: t('routes.climbDetail.sectionGrade', { grade: wholeGrade(s.grade) }),
    })

  return (
    <div ref={ref} style={{ width: '100%' }} data-testid="climb-profile">
      {width > 0 && L > 0 && (
        <svg
          width={width}
          height={height}
          aria-hidden
          style={{ display: 'block', overflow: 'visible' }}
        >
          {sections.map((s) => (
            <polygon
              key={`${s.from}-${s.to}`}
              data-testid="climb-section"
              points={area(s)}
              fill={slopeColor(palette, s.grade)}
              style={{ stroke: BACKGROUND, strokeWidth: 1 }}
            >
              <title>{sectionText(s)}</title>
            </polygon>
          ))}
          {sections.map((s) => {
            const px = ((s.to - s.from) / L) * (right - left)
            if (px < MIN_UPRIGHT_WIDTH) return null
            const upright = px < MIN_LABEL_WIDTH
            const mid = (s.from + s.to) / 2
            // Narrow: turned a quarter, reading upward from just above the curve
            const lx = x(mid)
            const ly = upright ? y(zAt(mid)) - 4 : Math.max(12, y(zAt(mid)) - 6)
            return (
              <text
                key={`${s.from}-${s.to}`}
                data-testid="climb-section-grade"
                data-upright={upright ? 'true' : undefined}
                x={lx}
                y={ly}
                transform={upright ? `rotate(-90 ${lx.toFixed(1)} ${ly.toFixed(1)})` : undefined}
                textAnchor={upright ? 'start' : 'middle'}
                dominantBaseline={upright ? 'central' : undefined}
                fontSize={upright ? 10 : 11}
                fontWeight={700}
                style={{
                  fill: 'var(--mantine-color-text)',
                  stroke: BACKGROUND,
                  strokeWidth: 3,
                  paintOrder: 'stroke',
                  strokeLinejoin: 'round',
                }}
              >
                {t('routes.climbDetail.sectionGrade', { grade: wholeGrade(s.grade) })}
              </text>
            )
          })}
          <line
            x1={left}
            x2={right}
            y1={baseline}
            y2={baseline}
            style={{ stroke: 'var(--mantine-color-default-border)' }}
          />
          {ramps.map((r) => {
            const color = slopeColor(palette, r.maxGrade)
            return (
              <g key={`${r.start}-${r.end}`} data-testid="climb-ramp">
                <rect
                  x={x(r.start)}
                  y={baseline + 3}
                  width={Math.max(2, x(r.end) - x(r.start))}
                  height={3}
                  fill={color}
                />
                <text
                  data-testid="climb-ramp-marker"
                  x={x(r.at)}
                  y={baseline + 18}
                  textAnchor="middle"
                  fontSize={11}
                  style={{ fill: color }}
                >
                  {RAMP_MARK}
                </text>
              </g>
            )
          })}
          <text
            x={left}
            y={height - 6}
            fontSize={11}
            textAnchor="start"
            style={{ fill: 'var(--mantine-color-dimmed)' }}
          >
            {distance(S + offset)}
            {footZ !== undefined && ` · ${elevation(footZ)}`}
          </text>
          <text
            x={right}
            y={height - 6}
            fontSize={11}
            textAnchor="end"
            style={{ fill: 'var(--mantine-color-dimmed)' }}
          >
            {distance(E + offset)}
            {topZ !== undefined && ` · ${elevation(topZ)}`}
          </text>
        </svg>
      )}
      <VisuallyHidden component="ul">
        {sections.map((s) => (
          <li key={`${s.from}-${s.to}`}>{sectionText(s)}</li>
        ))}
      </VisuallyHidden>
    </div>
  )
}
