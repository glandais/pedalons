import { useTranslation } from 'react-i18next'
import { Select } from '@mantine/core'
import { Practice } from '@/api/dto'

const PRACTICES: readonly string[] = Object.values(Practice)

/** A group's practice, optional: clearing it leaves the group without one (docs/LEDGER_*.md WEB-232). */
export function PracticeSelect({
  value,
  onChange,
  withHint = false,
  'data-testid': testId,
}: {
  value: Practice | undefined
  onChange: (practice: Practice | undefined) => void
  /** Shows rides.create.form.groups.practice.hint: the ride form only. */
  withHint?: boolean
  'data-testid'?: string
}) {
  const { t } = useTranslation()
  return (
    <Select
      label={t('rides.create.form.groups.practice.label')}
      placeholder={t('rides.create.form.groups.practice.placeholder')}
      description={withHint ? t('rides.create.form.groups.practice.hint') : undefined}
      data={Object.values(Practice).map((p) => ({ value: p, label: t(`practice.${p}`) }))}
      value={value ?? null}
      onChange={(v) => onChange(v && PRACTICES.includes(v) ? (v as Practice) : undefined)}
      clearable
      allowDeselect
      data-testid={testId}
    />
  )
}
