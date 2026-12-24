import { Text } from '@mantine/core'
import { useTranslation } from 'react-i18next'
import type { RideTemplateDto } from '@/api/dto'
import { templateDepartureTime } from '@/pages/ride/rideBase'

/**
 * « 5 groupes · Départ 08:30 · Place du marché »: what tells two templates of the same name apart
 * where one is picked, « Sur quelle base » and « Programme de sorties » (docs/LEDGER_*.md WEB-411).
 */
export function RideTemplateFacts({ template }: { template: RideTemplateDto }) {
  const { t } = useTranslation()
  const time = templateDepartureTime(template)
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
