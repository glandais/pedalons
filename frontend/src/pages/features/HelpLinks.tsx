import { useTranslation } from 'react-i18next'
import { Anchor, Group, Text } from '@mantine/core'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { paths } from '@/config/paths'
import { getCurrentLocale } from '@/config/locale-context'
import { HELP_PAGES, isHelpPageAvailable, type HelpPage } from '@/pages/help/helpCatalog'

export type HelpPageId = HelpPage['id']

/** One line under a feature: the help pages that say how to do it, those this deployment has. */
export function HelpLinks({ pages, justify }: { pages: HelpPageId[]; justify?: 'center' }) {
  const { t } = useTranslation()
  const locale = getCurrentLocale()
  const shown = pages.flatMap((id) =>
    HELP_PAGES.filter((page) => page.id === id && isHelpPageAvailable(page))
  )
  if (shown.length === 0) return null
  return (
    <Group gap="2px 16px" justify={justify}>
      <Text size="sm" c="dimmed">
        {t('features.sectionHelp')}
      </Text>
      {shown.map((page) => (
        <Anchor
          key={page.id}
          component={PrefetchLink}
          to={paths.helpPage(page.slugs[locale])}
          size="sm"
          fw={500}
          className="features-help-link"
        >
          {t(`help.pages.${page.id}.title`)}
        </Anchor>
      ))}
    </Group>
  )
}
