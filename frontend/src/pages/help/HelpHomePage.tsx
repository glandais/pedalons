import { useTranslation } from 'react-i18next'
import { Container, NavLink, Paper, Stack, Text, Title } from '@mantine/core'
import { IconChevronRight } from '@tabler/icons-react'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { paths } from '@/config/paths'
import { getCurrentLocale } from '@/config/locale-context'
import { HELP_PAGES, HELP_SECTIONS } from './helpCatalog'
import { HelpContact } from './HelpContact'

/** « Aide »: the pages of the help centre by section. A section without a page is not shown. */
export function HelpHomePage() {
  const { t } = useTranslation()
  const locale = getCurrentLocale()

  return (
    <Container size="md" py="xl">
      <Stack gap="xl">
        <Title order={1}>{t('help.title')}</Title>
        {HELP_SECTIONS.map((section) => {
          const pages = HELP_PAGES.filter((page) => page.section === section)
          if (pages.length === 0) return null
          return (
            <Stack key={section} gap="sm">
              <Title order={2} size="h3">
                {t(`help.sections.${section}`)}
              </Title>
              <Paper withBorder radius="md" style={{ overflow: 'hidden' }}>
                {pages.map((page) => (
                  <NavLink
                    key={page.id}
                    component={PrefetchLink}
                    to={paths.helpPage(page.slugs[locale])}
                    label={
                      <Text component="span" fw={500}>
                        {t(`help.pages.${page.id}.title`)}
                      </Text>
                    }
                    description={t(`help.pages.${page.id}.summary`)}
                    rightSection={<IconChevronRight size={16} />}
                    py="sm"
                    mih={44}
                  />
                ))}
              </Paper>
            </Stack>
          )
        })}
        <HelpContact />
      </Stack>
    </Container>
  )
}
