import { useTranslation } from 'react-i18next'
import { Chip, Group, NumberInput, Text } from '@mantine/core'
import { Practice } from '@/api/dto'
import { useUnits } from '@/hooks/useUnits'
import { wholeDistanceText } from '@/utils/unitFormat'
import { MILE_M, type DistanceChoice } from './useDistanceChoice'

/**
 * The distance and practice filters of a panel where a team's route is chosen: the ride sheet's
 * (`RouteChoicePanel`) and the programme's (`ProgrammeRoutePanel`, docs/LEDGER_*.md WEB-254).
 */

const METRIC_CHOICES = [40, 60, 80, 100, 120]
const IMPERIAL_CHOICES = [25, 35, 50, 60, 75]
const PRACTICES = [Practice.ROAD, Practice.GRAVEL, Practice.MTB]

export function DistanceFilter({
  wanted,
  onChange,
}: {
  wanted: DistanceChoice
  /** The distance changed: the list goes back to its first page. */
  onChange: () => void
}) {
  const { t, i18n } = useTranslation()
  const { unitSystem, config } = useUnits()
  const imperial = config.distanceUnit === 'mi'
  const choices = imperial ? IMPERIAL_CHOICES : METRIC_CHOICES
  return (
    <>
      <Chip.Group
        multiple={false}
        value={wanted.choice}
        onChange={(v) => {
          wanted.setChoice(v)
          onChange()
        }}
      >
        <Group gap="xs" role="group" aria-label={t('rides.sheet.panel.distance')}>
          <Chip value="any" data-testid="sheet-panel-distance-any">
            {t('rides.sheet.panel.distanceAny')}
          </Chip>
          {choices.map((n) => (
            <Chip key={n} value={String(n)} data-testid={`sheet-panel-distance-${n}`}>
              {wholeDistanceText(n * (imperial ? MILE_M : 1000), unitSystem, i18n.language)}
            </Chip>
          ))}
          <Chip value="other" data-testid="sheet-panel-distance-other">
            {t('rides.sheet.panel.distanceOther')}
          </Chip>
        </Group>
      </Chip.Group>
      {wanted.choice === 'other' && (
        <NumberInput
          aria-label={t('rides.sheet.panel.distance')}
          value={wanted.otherValue}
          onChange={(v) => {
            wanted.setOtherValue(v)
            onChange()
          }}
          min={1}
          decimalScale={1}
          rightSection={<Text size="sm">{imperial ? 'mi' : 'km'}</Text>}
          rightSectionWidth={36}
          w={160}
          data-testid="sheet-panel-distance-input"
        />
      )}
    </>
  )
}

export function PracticeFilter({
  value,
  onChange,
}: {
  value: Practice[]
  onChange: (value: Practice[]) => void
}) {
  const { t } = useTranslation()
  return (
    <Chip.Group multiple value={value} onChange={(v) => onChange(v as Practice[])}>
      <Text size="sm" fw={500} id="sheet-panel-practice-label">
        {t('rides.sheet.panel.practice')}
      </Text>
      <Group gap="xs" role="group" aria-labelledby="sheet-panel-practice-label">
        {PRACTICES.map((p) => (
          <Chip key={p} value={p} data-testid={`sheet-panel-practice-${p}`}>
            {t(`practice.${p}`)}
          </Chip>
        ))}
      </Group>
    </Chip.Group>
  )
}
