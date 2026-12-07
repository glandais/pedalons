import { useTranslation } from 'react-i18next'
import { Anchor, Text } from '@mantine/core'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { paths } from '@/config/paths'

/** The way out of the help centre for a question it does not answer. */
export function HelpContact() {
  const { t } = useTranslation()
  return (
    <Text size="sm" c="dimmed">
      {t('help.contact.question')}{' '}
      <Anchor component={PrefetchLink} to={paths.support()} inherit>
        {t('help.contact.link')}
      </Anchor>
    </Text>
  )
}
