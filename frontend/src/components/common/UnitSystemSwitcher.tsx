import { useTranslation } from 'react-i18next'
import { SegmentedControl, Stack, Text } from '@mantine/core'
import { usePreferencesStore } from '../../store/preferencesStore'
import { useAuth } from '../../hooks/useAuth'
import { useMediaMatch } from '../../hooks/useResponsive'
import { UnitSystem } from '@/api/dto'

export function UnitSystemSwitcher() {
  const { t } = useTranslation()
  const unitSystem = usePreferencesStore((state) => state.unitSystem)
  const setUnitSystem = usePreferencesStore((state) => state.setUnitSystem)
  const { updateProfile, isUpdatingProfile } = useAuth()
  // Three long labels do not fit side by side on a phone: stacked there (docs/LEDGER_*.md API-103)
  const narrow = useMediaMatch('(max-width: 48em)')

  const handleChange = (value: string) => {
    const newUnitSystem = value as UnitSystem
    setUnitSystem(newUnitSystem)
    // Sync to server if authenticated
    updateProfile({ unitSystem: newUnitSystem })
  }

  return (
    <Stack gap="xs">
      <Text size="sm" fw={500}>
        {t('profile.preferences.unitSystem.label')}
      </Text>
      <SegmentedControl
        value={unitSystem}
        onChange={handleChange}
        disabled={isUpdatingProfile}
        orientation={narrow ? 'vertical' : 'horizontal'}
        fullWidth={narrow}
        data={[
          { value: 'METRIC', label: t('profile.preferences.unitSystem.metric') },
          { value: 'IMPERIAL', label: t('profile.preferences.unitSystem.imperial') },
          // Miles and feet, but °C and mm
          { value: 'UK', label: t('profile.preferences.unitSystem.uk') },
        ]}
      />
    </Stack>
  )
}
