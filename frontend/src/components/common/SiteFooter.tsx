import { useId, type ReactNode } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Anchor, Box, Container, Text, UnstyledButton } from '@mantine/core'
import { useGetVersion } from '@/api/endpoints/server-version/server-version'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { getMainSite } from '@/config/appConfig'
import { paths } from '@/config/paths'
import { useAppName } from '@/hooks/useAppName'
import { openFeedback } from '@/lib/feedback/feedbackStore'
import classes from './SiteFooter.module.css'

/** The page's footer: the product, then its links under three headings (docs/LEDGER_*.md WEB-418, WEB-426). */
export function SiteFooter() {
  const { t } = useTranslation()
  const appName = useAppName()
  // On a team's own domain, the tagline gives way to the way back to the main site.
  const mainSite = getMainSite()
  // Fixed for the lifetime of the running server, so fetch it once and never revalidate.
  const { data: version } = useGetVersion({ query: { staleTime: Infinity } })

  return (
    <Box component="footer" className={classes.footer} px={{ base: 'xs', sm: 'md' }}>
      {/* Same box as the header and the page, so their left edges line up. */}
      <Container size="lg" px={0}>
        <div className={classes.top}>
          <div className={classes.brand}>
            <div className={classes.name}>
              <img src="/icon.svg" alt="" width={28} height={28} />
              <Text size="xl" fw={700} c="primary">
                {appName}
              </Text>
            </div>
            <Text size="sm" c="dimmed" maw={230}>
              {mainSite ? (
                <Trans
                  i18nKey="footer.teamSite"
                  components={{
                    mainLink: (
                      <Anchor href={mainSite.url} underline="always" inherit>
                        {mainSite.name}
                      </Anchor>
                    ),
                  }}
                />
              ) : (
                t('footer.tagline')
              )}
            </Text>
          </div>
          <div className={classes.sections}>
            <FooterSection title={t('footer.section.discover')}>
              <FooterLink to={paths.features()}>{t('footer.features')}</FooterLink>
              <FooterLink to={paths.apps()}>{t('footer.apps')}</FooterLink>
            </FooterSection>
            <FooterSection title={t('footer.section.support')}>
              <FooterLink to={paths.help()}>{t('footer.help')}</FooterLink>
              <FooterLink to={paths.support()}>{t('footer.support')}</FooterLink>
              <li>
                <UnstyledButton className={classes.link} onClick={() => openFeedback()}>
                  {t('feedback.menu')}
                </UnstyledButton>
              </li>
            </FooterSection>
            <FooterSection title={t('footer.section.legal')}>
              <FooterLink to={paths.privacy()}>{t('footer.privacy')}</FooterLink>
              <FooterLink to={paths.terms()}>{t('footer.terms')}</FooterLink>
            </FooterSection>
          </div>
        </div>
        <div className={classes.bottom}>
          <Text size="xs" c="dimmed">
            {t('footer.copyright', { year: new Date().getFullYear(), appName })}
          </Text>
          {version && (
            <Text size="xs" c="dimmed">
              {version.commit
                ? t('footer.version', { version: version.apiVersion, commit: version.commit })
                : t('footer.versionShort', { version: version.apiVersion })}
            </Text>
          )}
        </div>
      </Container>
    </Box>
  )
}

/** A heading and the links it names. */
function FooterSection({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <div className={classes.section}>
      <Text id={id} size="sm" fw={600} className={classes.heading}>
        {title}
      </Text>
      <ul aria-labelledby={id} className={classes.list}>
        {children}
      </ul>
    </div>
  )
}

function FooterLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <li>
      <Anchor component={PrefetchLink} to={to} className={classes.link}>
        {children}
      </Anchor>
    </li>
  )
}
