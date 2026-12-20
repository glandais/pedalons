import { lazy, Suspense, useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Box,
  Container,
  NavLink,
  Paper,
  Skeleton,
  Stack,
  Text,
  Title,
  VisuallyHidden,
} from '@mantine/core'
import { IconChevronRight } from '@tabler/icons-react'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { SearchInput } from '@/components/common/SearchInput'
import { paths } from '@/config/paths'
import { getCurrentLocale } from '@/config/locale-context'
import { helpFilterOptions } from '@/hooks/filters/helpFilters'
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch'
import { useUrlFilters } from '@/hooks/useUrlFilters'
import { availableHelpPages, HELP_SECTIONS } from './helpCatalog'
import { HelpContact } from './HelpContact'
import { isHelpQuery } from './helpQuery'

// The help's texts weigh about 220 kB: they come with the results, not with the home page
// (docs/LEDGER_*.md WEB-370). The server renders the chunk's result like any lazy page.
const loadResults = () => import('./HelpSearchResults')
const HelpSearchResults = lazy(() => loadResults().then((m) => ({ default: m.HelpSearchResults })))

/** « Aide »: the pages of the help centre by section. A section without a page is not shown. */
export function HelpHomePage() {
  const { t } = useTranslation()
  const locale = getCurrentLocale()
  const { filters, setFilters } = useUrlFilters(helpFilterOptions)
  const commitSearch = useCallback(
    (value: string) => setFilters({ search: value || undefined }),
    [setFilters]
  )
  const [search, setSearch] = useDebouncedSearch(filters.search ?? '', commitSearch)
  const clearSearch = () => {
    setSearch('')
    setFilters({ search: undefined })
    // The button leaves with the results: the focus goes back to the box, not to the page's top.
    document.getElementById('help-search')?.focus()
  }
  const [announcement, setAnnouncement] = useState('')
  const query = filters.search ?? ''
  const searching = isHelpQuery(query)

  return (
    <Container size="md" py="xl">
      <Stack gap="xl">
        <Title order={1}>{t('help.title')}</Title>
        <Box role="search" aria-label={t('help.search.landmark')} onFocusCapture={loadResultsOnce}>
          <SearchInput
            id="help-search"
            fullWidth
            value={search}
            onChange={setSearch}
            placeholder={t('help.search.placeholder')}
            label={t('help.search.label')}
          />
        </Box>
        {/* Mounted before the results, or a reader would not announce the first sentence. */}
        <VisuallyHidden role="status" aria-live="polite">
          {searching ? announcement : ''}
        </VisuallyHidden>
        {searching ? (
          <Suspense fallback={<Skeleton height={120} radius="md" />}>
            <HelpSearchResults query={query} onClear={clearSearch} onAnnounce={setAnnouncement} />
          </Suspense>
        ) : (
          HELP_SECTIONS.map((section) => {
            const pages = availableHelpPages().filter((page) => page.section === section)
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
          })
        )}
        <HelpContact />
      </Stack>
    </Container>
  )
}

/** Warms the results' chunk when the box gets focus: it is there by the time a letter is typed. */
function loadResultsOnce() {
  // A failed fetch is reported by the render's own import, not as a rejection nobody handles.
  loadResults().catch(() => {})
}
