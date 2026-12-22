import { Box, Text } from '@mantine/core'

interface TripProfileProps {
  /** One array of elevations per stage, in the trip's order, evenly spaced. */
  stages: readonly (readonly number[])[]
  /** The vertical scale, the same as the stage cards'. */
  min: number
  max: number
}

const HEIGHT = 64

/**
 * The stages end to end on one scale, each as wide as it is long, numbered and parted by a thin
 * line: `StageClimbsProfile` reduced to its silhouette, inert.
 */
export function TripProfile({ stages, min, max }: TripProfileProps) {
  return (
    <Box data-testid="demo-trip-profile" style={{ display: 'flex' }}>
      {stages.map((elevations, stage) => {
        const last = elevations.length - 1
        const line = elevations.map((e, i) => `${i},${HEIGHT - ((e - min) / (max - min)) * HEIGHT}`)
        return (
          <Box
            key={stage}
            style={{
              flex: `${last} 1 0`,
              minWidth: 0,
              borderLeft: stage > 0 ? '1px solid var(--mantine-color-default-border)' : undefined,
            }}
          >
            <Text size="xs" fw={700} ta="center">
              {stage + 1}
            </Text>
            <svg
              viewBox={`0 0 ${last} ${HEIGHT}`}
              width="100%"
              height={HEIGHT}
              preserveAspectRatio="none"
              style={{ display: 'block' }}
            >
              <polygon
                points={`0,${HEIGHT} ${line.join(' ')} ${last},${HEIGHT}`}
                style={{ fill: 'var(--mantine-color-default-hover)' }}
              />
              <polyline
                points={line.join(' ')}
                vectorEffect="non-scaling-stroke"
                style={{ fill: 'none', stroke: 'var(--mantine-color-dimmed)', strokeWidth: 1 }}
              />
            </svg>
          </Box>
        )
      })}
    </Box>
  )
}
