import { Fragment, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Mark, NavLink, Paper, Stack, Text } from '@mantine/core'
import { IconChevronRight, IconSearchOff } from '@tabler/icons-react'
import { EmptyState } from '@/components/common/EmptyState'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { paths } from '@/config/paths'
import { getCurrentLocale } from '@/config/locale-context'
import { searchHelp } from './helpSearch'

/**
 * The pages of the help that answer a query (docs/LEDGER_*.md WEB-370). Its own file, loaded by
 * `React.lazy` from `HelpHomePage`: the help's texts (about 220 kB of Markdown) come with it, not
 * with the home page.
 */
export function HelpSearchResults({
  query,
  onClear,
  onAnnounce,
}: {
  query: string
  onClear: () => void
  /** The sentence for the page's live region, which is mounted before the results are. */
  onAnnounce: (text: string) => void
}) {
  const { t } = useTranslation()
  const locale = getCurrentLocale()
  const results = searchHelp(query, locale, t)
  const summary =
    results.length > 0
      ? t('help.search.count', { count: results.length })
      : t('help.search.empty.title', { query: query.trim() })
  useEffect(() => {
    onAnnounce(summary)
  }, [summary, onAnnounce])

  return (
    <Stack gap="sm">
      {results.length > 0 && (
        <Text size="sm" c="dimmed">
          {summary}
        </Text>
      )}
      {results.length === 0 ? (
        <EmptyState
          variant="filtered"
          order={2}
          icon={<IconSearchOff size={48} />}
          title={t('help.search.empty.title', { query: query.trim() })}
          description={t('help.search.empty.description')}
          actions={
            <Button variant="default" onClick={onClear}>
              {t('common.clearSearch')}
            </Button>
          }
        />
      ) : (
        <Paper withBorder radius="md" style={{ overflow: 'hidden' }}>
          {results.map(({ page, section, excerpt }) => (
            <NavLink
              key={page.id}
              component={PrefetchLink}
              to={`${paths.helpPage(page.slugs[locale])}${section ? `#${section.anchor}` : ''}`}
              label={
                <Text component="span" fw={500}>
                  {t(`help.pages.${page.id}.title`)}
                </Text>
              }
              description={
                <>
                  {section && (
                    <Text
                      component="span"
                      display="block"
                      size="sm"
                      fw={500}
                      c="var(--mantine-color-text)"
                    >
                      {section.heading}
                    </Text>
                  )}
                  <Text component="span" display="block" size="sm" c="dimmed">
                    {excerpt.map((segment, i) =>
                      segment.match ? (
                        <Mark key={i}>{segment.text}</Mark>
                      ) : (
                        <Fragment key={i}>{segment.text}</Fragment>
                      )
                    )}
                  </Text>
                </>
              }
              rightSection={<IconChevronRight size={16} />}
              py="sm"
              mih={44}
            />
          ))}
        </Paper>
      )}
    </Stack>
  )
}
