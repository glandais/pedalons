import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { useElementSize } from '@mantine/hooks'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { useUnits } from '@/hooks/useUnits'
import { CLIMB_CATEGORY_COLORS } from '@/lib/badgeColors.generated'
import { multiTrackStroke, useThemePalette } from '@/lib/mapPalette'
import { withKeptScroll } from '@/lib/reveal'
import classes from './StageClimbsProfile.module.css'
import type { StageClimbProfile } from '@/lib/stageClimbProfile'
import { useClimbLabel } from '@/hooks/useClimbLabel'

const HEIGHT = 140
const SIDE = 4
const STRIP_Y = 4
const STRIP_H = 4
const LABEL_Y = 22
const TOP = 32
const BASELINE = HEIGHT - 30
const MARK_Y = BASELINE + 4
const MARK_H = 6
const MIN_SPAN = 100
const MIN_LABEL_WIDTH = 80

interface StageClimbsProfileProps {
  profile: StageClimbProfile
  /** A stage's title (`trips.stage.option`), by id. */
  stageTitle: (stageId: string) => string
  /** The index of a stage's trace colour among the map's (`indexByChildId` of `tripMapStages`). */
  trackIndexOf: (stageId: string) => number | undefined
  /** A stage's address opened on a climb. */
  climbTo: (stageSlug: string, number: number) => string
}

/**
 * The trip's stages end to end under their trace colour, each climb marked under the axis in its
 * category's colour (ledger WEB-340). A summary: it follows neither the pointer nor the map, and
 * shows no grade (the climb's detail does). A chart, so the theme's palette, not the basemap's. The
 * marks are mouse shortcuts to the cards' links just below: out of the tab order and the accessibility
 * tree.
 */
export function StageClimbsProfile({
  profile,
  stageTitle,
  trackIndexOf,
  climbTo,
}: StageClimbsProfileProps) {
  const { t } = useTranslation()
  const climbLabel = useClimbLabel()
  const { distance } = useUnits()
  const palette = useThemePalette()
  const { ref, width } = useElementSize()
  const clipId = `stage-label-${useId().replace(/:/g, '')}`
  const { stages, points, climbs, length } = profile

  const left = SIDE
  const right = Math.max(left + 1, width - SIDE)
  const x = (d: number) => left + (d / length) * (right - left)
  const zs = points.map((p) => p.z)
  const zMin = Math.min(...zs)
  const span = Math.max(Math.max(...zs) - zMin, MIN_SPAN)
  const y = (z: number) => BASELINE - 4 - ((z - zMin) / span) * (BASELINE - 4 - TOP)
  const ready = width > 0 && length > 0 && points.length > 1

  return (
    <div ref={ref} style={{ position: 'relative', width: '100%', height: HEIGHT }}>
      {ready && (
        <>
          <div
            role="img"
            aria-label={t('publication.climbs.profileLabel')}
            data-testid="trip-climbs-profile"
          >
            <svg
              width={width}
              height={HEIGHT}
              aria-hidden
              style={{ display: 'block', overflow: 'visible' }}
            >
              {stages.map((stage, i) => {
                const own = points.filter((p) => p.stage === i)
                if (own.length < 2) return null
                const line = own.map((p) => `${x(p.d).toFixed(1)},${y(p.z).toFixed(1)}`)
                const poly = [
                  `${x(own[0].d).toFixed(1)},${BASELINE}`,
                  ...line,
                  `${x(own[own.length - 1].d).toFixed(1)},${BASELINE}`,
                ].join(' ')
                return (
                  <polygon
                    key={stage.id}
                    points={poly}
                    style={{
                      fill: 'var(--mantine-color-default-hover)',
                      stroke: 'var(--mantine-color-dimmed)',
                      strokeWidth: 1,
                    }}
                  />
                )
              })}
              {stages.map((stage, i) => {
                const stroke = multiTrackStroke(palette, trackIndexOf(stage.id) ?? i)
                return (
                  <g key={stage.id}>
                    <line
                      x1={x(stage.from)}
                      x2={x(stage.to)}
                      y1={STRIP_Y + STRIP_H / 2}
                      y2={STRIP_Y + STRIP_H / 2}
                      stroke={stroke.color}
                      strokeWidth={STRIP_H}
                      strokeDasharray={stroke.dashed ? '6 4' : undefined}
                    >
                      <title>{stageTitle(stage.id)}</title>
                    </line>
                    {x(stage.to) - x(stage.from) > MIN_LABEL_WIDTH && (
                      <>
                        <clipPath id={`${clipId}-${i}`}>
                          <rect
                            x={x(stage.from)}
                            y={LABEL_Y - 14}
                            width={Math.max(0, x(stage.to) - x(stage.from) - 4)}
                            height={20}
                          />
                        </clipPath>
                        <text
                          x={x(stage.from) + 2}
                          y={LABEL_Y}
                          fontSize={12}
                          fontWeight={600}
                          clipPath={`url(#${clipId}-${i})`}
                          style={{ fill: 'var(--mantine-color-text)' }}
                        >
                          {stageTitle(stage.id)}
                        </text>
                      </>
                    )}
                  </g>
                )
              })}
              {stages.slice(1).map((stage) => (
                <line
                  key={stage.id}
                  x1={x(stage.from)}
                  x2={x(stage.from)}
                  y1={TOP - 6}
                  y2={BASELINE}
                  strokeDasharray="3 3"
                  style={{ stroke: 'var(--mantine-color-default-border)' }}
                />
              ))}
              <line
                x1={left}
                x2={right}
                y1={BASELINE}
                y2={BASELINE}
                style={{ stroke: 'var(--mantine-color-default-border)' }}
              />
              {climbs.map((c) => (
                <rect
                  key={`${c.stageId}-${c.ref.number}`}
                  data-testid="trip-climbs-mark-bar"
                  x={x(c.from)}
                  y={MARK_Y}
                  width={Math.max(3, x(c.to) - x(c.from))}
                  height={MARK_H}
                  rx={2}
                  style={{
                    fill: c.ref.climb.category
                      ? `var(--mantine-color-${CLIMB_CATEGORY_COLORS[c.ref.climb.category]}-filled)`
                      : 'var(--mantine-color-gray-filled)',
                  }}
                />
              ))}
              <text
                x={left}
                y={HEIGHT - 4}
                fontSize={11}
                textAnchor="start"
                style={{ fill: 'var(--mantine-color-dimmed)' }}
              >
                {distance(0)}
              </text>
              <text
                x={right}
                y={HEIGHT - 4}
                fontSize={11}
                textAnchor="end"
                style={{ fill: 'var(--mantine-color-dimmed)' }}
              >
                {distance(length)}
              </text>
            </svg>
          </div>
          {climbs.map((c) => {
            const w = Math.max(24, x(c.to) - x(c.from))
            const centre = (x(c.from) + x(c.to)) / 2
            const name = climbLabel(c.ref.climb, c.ref.number)
            return (
              <PrefetchLink
                key={`${c.stageId}-${c.ref.number}`}
                to={climbTo(c.stageSlug, c.ref.number)}
                state={withKeptScroll({ climbOrigin: 'list' })}
                title={t('publication.climbs.mark', { climb: name, stage: stageTitle(c.stageId) })}
                aria-hidden
                tabIndex={-1}
                className={classes.mark}
                data-testid="trip-climbs-mark"
                data-stage={c.stageSlug}
                data-climb={c.ref.number}
                style={{
                  position: 'absolute',
                  left: centre - w / 2,
                  top: MARK_Y - 8,
                  width: w,
                  height: 22,
                  background: 'transparent',
                }}
              />
            )
          })}
        </>
      )}
    </div>
  )
}
