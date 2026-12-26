import { useTranslation } from 'react-i18next'
import type { UseFormReturnType } from '@mantine/form'
import type { TeamRequest } from '@/api/dto'
import { TimezoneSelect } from '../../common/TimezoneSelect'

interface TeamTimezoneFieldProps {
  form: UseFormReturnType<TeamRequest>
  disabled: boolean
}

export function TeamTimezoneField({ form, disabled }: TeamTimezoneFieldProps) {
  const { t } = useTranslation()
  return (
    <TimezoneSelect
      label={t('teams.create.form.timezone.label')}
      description={t('teams.create.form.timezone.hint')}
      value={form.values.timezone}
      onChange={(zone) => {
        if (zone) form.setFieldValue('timezone', zone)
      }}
      disabled={disabled}
      error={form.errors.timezone}
    />
  )
}
