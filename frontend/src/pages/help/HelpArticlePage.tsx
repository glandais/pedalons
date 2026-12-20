import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'
import { useScrollToAnchor } from '@/hooks/useScrollToAnchor'
import { Container, Divider, Stack, Title } from '@mantine/core'
import { MarkdownDisplay } from '@/components/common/MarkdownDisplay'
import { findMatchingRoute } from '@/config/routeUtils'
import { getMcpUrl } from '@/config/appConfig'
import { getCurrentLocale } from '@/config/locale-context'
import { HELP_PAGES, type HelpPage } from './helpCatalog'
import { helpContent } from './helpContent'
import { captureIds } from './helpCaptures'
import { HelpCapture, HelpViewControl } from './HelpCapture'
import { HelpContact } from './HelpContact'

/** One page of the help centre: which one is the route's (`help-<id>`), in either language's URL. */
export function HelpArticlePage() {
  const { pathname, hash } = useLocation()
  const routeId = findMatchingRoute(pathname)?.route.id
  const page = HELP_PAGES.find(({ id }) => `help-${id}` === routeId)
  if (!page) return null
  // Two pages share this component: a link from one to a section of the other (the search's) must
  // scroll once more, and the hook scrolls once per mount.
  return <HelpArticle key={`${page.id}${hash}`} page={page} />
}

function HelpArticle({ page }: { page: HelpPage }) {
  const { t } = useTranslation()
  const { hash } = useLocation()
  const markdown = helpContent(page.id, getCurrentLocale()).replaceAll(
    '{{mcpUrl}}',
    getMcpUrl() ?? ''
  )
  // The text is there from the first render; the captures have their sizes, so the settle window
  // is short (docs/LEDGER_*.md WEB-370).
  useScrollToAnchor(hash.slice(1), true, { settleMs: 1500 })

  return (
    <Container size="md" py="xl">
      <Stack gap="md">
        <Title order={1}>{t(`help.pages.${page.id}.title`)}</Title>
        {captureIds(markdown).length > 0 && <HelpViewControl />}
        <MarkdownDisplay
          markdown={markdown}
          routerLinks
          headingAnchors
          renderImage={(id, alt) => <HelpCapture id={id} alt={alt} />}
        />
        <Divider />
        <HelpContact />
      </Stack>
    </Container>
  )
}
