import { Text } from '@mantine/core'
import { useTranslation } from 'react-i18next'
import type { RideTemplateDto } from '@/api/dto'

/** The departure time of a template's first group, by sort order. */
function firstGroupTime(template: RideTemplateDto): string | undefined {
  const first = [...template.groups].sort((a, b) => a.sortOrder - b.sortOrder)[0]
  return first?.time ? first.time.slice(0, 5) : undefined
}

/**
 * « 5 groupes · Départ 08:30 · Place du marché »: what tells two templates of the same name apart
 * where one is picked, « Sur quelle base » and « Programme de sorties » (docs/LEDGER_*.md WEB-411).
 */
export function RideTemplateFacts({ template }: { template: RideTemplateDto }) {
  const { t } = useTranslation()
  const time = firstGroupTime(template)
  return (
    <Text size="sm" c="dimmed">
      {[
        t('groups.groupCount', { count: template.groupCount }),
        time ? t('rides.base.templates.departure', { time }) : null,
        template.startPlace?.name ?? null,
      ]
        .filter(Boolean)
        .join(' · ')}
    </Text>
  )
}
