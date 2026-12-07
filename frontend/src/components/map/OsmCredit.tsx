import { useTranslation } from 'react-i18next'
import { Anchor, Text } from '@mantine/core'

/** The credit the surface data owes OpenStreetMap, wherever that data shows. */
export function OsmCredit(props: { 'data-testid'?: string }) {
  const { t } = useTranslation()
  return (
    <Text size="xs" c="dimmed" {...props}>
      <Anchor
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noopener noreferrer"
        inherit
      >
        {t('routes.surface.attribution')}
      </Anchor>
    </Text>
  )
}
