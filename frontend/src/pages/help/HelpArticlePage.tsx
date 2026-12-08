import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'
import { Container, Divider, Stack, Title } from '@mantine/core'
import { MarkdownDisplay } from '@/components/common/MarkdownDisplay'
import { findMatchingRoute } from '@/config/routeUtils'
import { getCurrentLocale } from '@/config/locale-context'
import { HELP_PAGES } from './helpCatalog'
import { helpContent } from './helpContent'
import { captureIds } from './helpCaptures'
import { HelpCapture, HelpViewControl } from './HelpCapture'
import { HelpContact } from './HelpContact'

/** One page of the help centre: which one is the route's (`help-<id>`), in either language's URL. */
export function HelpArticlePage() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const routeId = findMatchingRoute(pathname)?.route.id
  const page = HELP_PAGES.find(({ id }) => `help-${id}` === routeId)
  if (!page) return null
  const markdown = helpContent(page.id, getCurrentLocale())

  return (
    <Container size="md" py="xl">
      <Stack gap="md">
        <Title order={1}>{t(`help.pages.${page.id}.title`)}</Title>
        {captureIds(markdown).length > 0 && <HelpViewControl />}
        <MarkdownDisplay
          markdown={markdown}
          routerLinks
          renderImage={(id, alt) => <HelpCapture id={id} alt={alt} />}
        />
        <Divider />
        <HelpContact />
      </Stack>
    </Container>
  )
}
