import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { getGetMeQueryKey, useUpdateMyPreferences } from '@/api/endpoints/users/users'
import { DEVICE_ZONE, TimezoneSelect } from '@/components/common/TimezoneSelect'
import { useBrowserTimezone } from '@/utils/timezones'

interface TimezonePreferenceProps {
  /** `UserDto.timezone` — null means the user never chose one, so « Fuseau de l'appareil » is
   * selected (the browser's own zone is what the effective-timezone resolution falls back to). */
  timezone: string | null | undefined
}

export function TimezonePreference({ timezone }: TimezonePreferenceProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const mutation = useUpdateMyPreferences()
  const fallbackZone = useBrowserTimezone()

  const handleChange = (value: string | null) => {
    if (!value) return
    // Partial PATCH: send only the field being changed, never the whole preference set. An empty
    // string clears the choice, back to the device's zone (API-258).
    mutation.mutate(
      { data: { timezone: value === DEVICE_ZONE ? '' : value } },
      { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() }) }
    )
  }

  return (
    <TimezoneSelect
      label={t('profile.preferences.timezone.label')}
      deviceLabel={t('profile.preferences.timezone.device')}
      description={
        timezone ? undefined : t('profile.preferences.timezone.deviceHint', { zone: fallbackZone })
      }
      value={timezone ?? DEVICE_ZONE}
      onChange={handleChange}
      disabled={mutation.isPending}
    />
  )
}
