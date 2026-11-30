import { useTranslation } from 'react-i18next'
import { ActionIcon, Button, Group, Slider, Stack, Text } from '@mantine/core'
import { IconMinus, IconPlus } from '@tabler/icons-react'
import { useUnits } from '@/hooks/useUnits'
import { isDeadZone, isOutOfRange, type RetouchBounds } from '@/lib/routeRetouch'

interface RetouchDistanceSliderProps {
  bounds: RetouchBounds
  /** The aimed distance in kilometres; undefined: the route's own length, nothing aimed yet. */
  targetKm: number | undefined
  onChange: (km: number) => void
}

/** The chips' changes, from the route's length (not from the target), in kilometres. */
const STEPS_KM = [-10, -5, 5, 10] as const

/** A tenth of a kilometre, the slider's and the engine's resolution. */
const tenth = (km: number) => Math.round(km * 10) / 10

/**
 * « Distance visée » as the app shows it (`route_retouch_page.dart`): − and + by a kilometre around
 * the value, a slider over the offer's range, and chips at ±5 and ±10 km from the route's length
 * (docs/LEDGER_*.md WEB-242).
 */
export function RetouchDistanceSlider({ bounds, targetKm, onChange }: RetouchDistanceSliderProps) {
  const { t } = useTranslation()
  const { distance } = useUnits()
  const target = targetKm ?? bounds.currentKm
  const set = (km: number) => onChange(tenth(km))
  const deadZone = targetKm !== undefined && isDeadZone(targetKm, bounds)
  const signed = (km: number) => `${km > 0 ? '+' : '−'}${distance(Math.abs(km) * 1000)}`
  const label = t('routeRetouch.resize.label')

  return (
    <Stack gap="xs" data-testid="retouch-distance-slider">
      <Text size="sm" fw={500}>
        {label}
      </Text>
      <Group gap="sm" wrap="nowrap">
        <ActionIcon
          variant="default"
          size="lg"
          aria-label={t('routeRetouch.resize.minus')}
          disabled={isOutOfRange(target - 1, bounds)}
          onClick={() => set(target - 1)}
          data-testid="retouch-distance-minus"
        >
          <IconMinus size={16} />
        </ActionIcon>
        <Text
          fz="xl"
          fw={600}
          ta="center"
          style={{ flex: 1 }}
          aria-live="polite"
          data-testid="retouch-distance-value"
        >
          {distance(target * 1000)}
        </Text>
        <ActionIcon
          variant="default"
          size="lg"
          aria-label={t('routeRetouch.resize.plus')}
          disabled={isOutOfRange(target + 1, bounds)}
          onClick={() => set(target + 1)}
          data-testid="retouch-distance-plus"
        >
          <IconPlus size={16} />
        </ActionIcon>
      </Group>
      <Slider
        value={Math.min(bounds.maxKm, Math.max(bounds.minKm, target))}
        min={bounds.minKm}
        max={bounds.maxKm}
        step={0.1}
        label={(km) => distance(km * 1000)}
        onChange={set}
        thumbLabel={label}
        data-testid="retouch-distance"
      />
      <Group gap="xs">
        {STEPS_KM.map((delta) => {
          const next = tenth(bounds.currentKm + delta)
          const ok = !isOutOfRange(next, bounds) && !isDeadZone(next, bounds)
          const selected = targetKm !== undefined && Math.abs(targetKm - next) < 0.05
          return (
            <Button
              key={delta}
              size="compact-sm"
              radius="xl"
              variant={selected ? 'filled' : 'default'}
              disabled={!ok}
              onClick={() => set(next)}
              data-testid={`retouch-distance-step-${delta}`}
            >
              {signed(delta)}
            </Button>
          )
        })}
      </Group>
      <Text size="xs" c={deadZone ? 'red' : 'dimmed'}>
        {deadZone
          ? t('routeRetouch.resize.deadZone', { min: distance(bounds.minChangeKm * 1000) })
          : t('routeRetouch.resize.help', {
              min: distance(bounds.minKm * 1000),
              max: distance(bounds.maxKm * 1000),
            })}
      </Text>
    </Stack>
  )
}
