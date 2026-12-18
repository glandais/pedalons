import { Box, Text } from '@mantine/core'

interface ColorRampProps {
  /** Evenly spread colours, hexes of the palette. */
  colors: readonly string[]
  /** The casing of the tone the ramp is drawn in. */
  casing: string
  ticks: readonly { label: string; at: number }[]
  /** Where the cursor stands, 0 to 1; none when undefined. */
  position?: number
}

/** A ramp of colours and its stops in words: the colour never speaks alone. */
export function ColorRamp({ colors, casing, ticks, position }: ColorRampProps) {
  return (
    <Box data-testid="trace-ramp">
      <Box pos="relative" py={3} aria-hidden>
        <Box
          h={10}
          style={{
            borderRadius: 999,
            border: `1.5px solid ${casing}`,
            background: `linear-gradient(90deg, ${colors.join(', ')}) border-box`,
            boxShadow: '0 0 0 1px var(--mantine-color-default-border)',
          }}
        />
        {position !== undefined && (
          <Box
            data-testid="trace-ramp-cursor"
            pos="absolute"
            top={0}
            w={4}
            h={16}
            ml={-2}
            style={{
              left: `${position * 100}%`,
              borderRadius: 2,
              backgroundColor: 'var(--mantine-color-text)',
              boxShadow: '0 0 0 2px var(--mantine-color-body)',
            }}
          />
        )}
      </Box>
      <Box pos="relative" h={16}>
        {ticks.map(({ label, at }) => (
          <Text
            key={at}
            component="span"
            size="xs"
            lh="16px"
            pos="absolute"
            style={{
              left: `${at * 100}%`,
              transform: `translateX(${at === 0 ? 0 : at === 1 ? -100 : -50}%)`,
              whiteSpace: 'nowrap',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {label}
          </Text>
        ))}
      </Box>
    </Box>
  )
}
