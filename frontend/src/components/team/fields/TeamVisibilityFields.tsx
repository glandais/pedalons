import { useTranslation } from 'react-i18next'
import { Radio, Select, Stack, Text } from '@mantine/core'
import type { UseFormReturnType } from '@mantine/form'
import { Visibility, type TeamRequest } from '@/api/dto'

interface TeamVisibilityFieldsProps {
  form: UseFormReturnType<TeamRequest>
  disabled: boolean
  create: boolean
}

/** The team's admins always choose its visibility and how a public or unlisted team is joined
 * (docs/LEDGER_*.md API-228). */
export function TeamVisibilityFields({ form, disabled, create }: TeamVisibilityFieldsProps) {
  const { t } = useTranslation()
  return (
    <>
      <Select
        label={t('teams.create.form.visibility.label')}
        description={t('teams.create.form.visibility.hint')}
        data={[
          { value: Visibility.TEAM, label: t('visibility.team') },
          { value: Visibility.PUBLIC_UNLISTED, label: t('visibility.public_unlisted') },
          { value: Visibility.PUBLIC, label: t('visibility.public') },
        ]}
        allowDeselect={false}
        disabled={disabled}
        {...form.getInputProps('visibility')}
      />

      {form.values.visibility === Visibility.TEAM ? (
        <Text size="xs" c="dimmed" data-testid="team-private-hint">
          {t('teams.create.form.visibility.privateHint')}
        </Text>
      ) : (
        <Radio.Group
          label={t('teams.create.form.join.label')}
          value={(form.values.joinable ?? create) ? 'free' : 'request'}
          onChange={(value) => form.setFieldValue('joinable', value === 'free')}
          data-testid="team-joinable"
        >
          <Stack gap="xs" mt="xs">
            <Radio
              value="free"
              label={t('teams.create.form.join.free')}
              description={t('teams.create.form.join.freeHint')}
              disabled={disabled}
            />
            <Radio
              value="request"
              label={t('teams.create.form.join.request')}
              description={t('teams.create.form.join.requestHint')}
              disabled={disabled}
            />
          </Stack>
        </Radio.Group>
      )}
    </>
  )
}
