import { useTranslation } from 'react-i18next'
import { Paper, Stack, Title } from '@mantine/core'
import { AnalyticsPreference } from '@/components/analytics/AnalyticsPreference'
import { ErrorReportingPreference } from '@/components/feedback/ErrorReportingPreference'
import { LegalPage } from './LegalPage'

/** Anchor of the box, for links to the opposition (« /confidentialite#mesure-audience »). */
const ANALYTICS_ANCHOR = 'mesure-audience'
/** Same, for the automatic error reports (« /confidentialite#rapports-erreur »). */
const ERROR_REPORTS_ANCHOR = 'rapports-erreur'

/**
 * The privacy policy, with the opposition to the audience measurement and to the automatic error
 * reports above its text: the visitor without an account — most of the public pages' audience — has
 * no profile page to find them on (docs/LEDGER_*.md WEB-90, ISSUE-5). Rendered here, outside the Markdown: that text is also shown by the
 * mobile app, which measures nothing and would display a marker as is.
 */
export function PrivacyPolicyPage() {
  const { t } = useTranslation()
  return (
    <LegalPage
      type="privacy"
      beforeContent={
        <Stack>
          <Paper withBorder radius="md" p="md" id={ANALYTICS_ANCHOR}>
            <Stack gap="sm">
              <Title order={2} size="h4">
                {t('analytics.optOut.title')}
              </Title>
              <AnalyticsPreference />
            </Stack>
          </Paper>
          <Paper withBorder radius="md" p="md" id={ERROR_REPORTS_ANCHOR}>
            <Stack gap="sm">
              <Title order={2} size="h4">
                {t('profile.errorReports.title')}
              </Title>
              <ErrorReportingPreference />
            </Stack>
          </Paper>
        </Stack>
      }
    />
  )
}
