import { memo, useEffect, useMemo, useRef } from 'react'
import { Outlet, useLocation, useNavigationType } from 'react-router-dom'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { useTranslation } from 'react-i18next'
import {
  AppShell,
  Group,
  Burger,
  Text,
  Button,
  Avatar,
  Menu,
  Container,
  Anchor,
  Stack,
  Divider,
  Box,
  UnstyledButton,
  Indicator,
  Badge,
} from '@mantine/core'
import { useDisclosure, useHeadroom } from '@mantine/hooks'
import {
  IconUser,
  IconChevronRight,
  IconLogout,
  IconShield,
  IconBell,
  IconMessageReport,
  IconDownload,
} from '@tabler/icons-react'
import { InstallBanner } from '@/components/install/InstallBanner'
import { InstallInstructionsModal } from '@/components/install/InstallInstructionsModal'
import { useInstallOffer } from '@/lib/install/useInstallOffer'
import { openFeedback } from '@/lib/feedback/feedbackStore'
import { logEntry } from '@/lib/feedback/clientLog'
import { useGetVersion } from '@/api/endpoints/server-version/server-version'
import { useAuth } from '../../hooks/useAuth'
import { useAppName } from '../../hooks/useAppName'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { usePageLabelStore } from '@/store/pageLabelStore'
import { useAuthStore, selectIsPlatformAdmin, SITE_SIGNED_OUT_KEY } from '@/store/authStore'
import { getMainSite } from '@/config/appConfig'
import { notifications } from '@mantine/notifications'
import { useBreadcrumb } from '../../hooks/useBreadcrumb'
import { useScrollRestoration } from '../../hooks/useScrollRestoration'
import { Breadcrumb } from './Breadcrumb'
import { ColorSchemeSwitcher } from './ColorSchemeSwitcher'
import { NotificationBell } from '@/components/notification/NotificationBell'
import { useUnreadNotificationCount } from '@/hooks/useNotifications'
import { LanguageSwitcher } from './LanguageSwitcher'
import { DrawerMainNav, HeaderMainNav } from './MainNav'
import { paths } from '@/config/paths'
import classes from './Layout.module.css'

/** Target of the skip link; the page's `<main>`. */
const MAIN_ID = 'main-content'

/**
 * The page, shielded from the layout's own re-renders: `useHeadroom` re-renders the layout on every
 * scroll event, which without this re-rendered the whole page each time — thousands of components
 * on a long route's page, 40 to 60 ms a frame. The outlet still follows navigations (its context).
 */
const PageOutlet = memo(function PageOutlet() {
  return <Outlet />
})

export function Layout() {
  const { t } = useTranslation()
  const { user, isAuthenticated, logout } = useAuth()
  const appName = useAppName()
  const isPlatformAdmin = useAuthStore(selectIsPlatformAdmin)
  // On a team's own domain the platform's administration lives on the main site only.
  const mainSite = getMainSite()
  const { items: breadcrumbItems, showBackLink, title } = useBreadcrumb()
  const [opened, { toggle, close }] = useDisclosure(false)
  // The bell is desktop-only: below `sm` the burger and the drawer carry the unread count.
  const unreadCount = useUnreadNotificationCount()
  const location = useLocation()
  const { pathname } = location
  const navigationType = useNavigationType()
  // Fixed for the lifetime of the running server, so fetch it once and never revalidate.
  const { data: version } = useGetVersion({ query: { staleTime: Infinity } })
  // Null until hydrated, and whenever there is nothing to install (already installed, or a
  // browser with neither a prompt nor home-screen instructions). The entry leads to the apps page,
  // which lays out every app (the site installed, the mobile app…) rather than picking one.
  const { offer: installOffer } = useInstallOffer({ withStore: true })

  // Mounted before the effect below so its cleanup records the scroll position
  // while the outgoing route is still on screen.
  useScrollRestoration()

  // Signed out of a team's own domain: the main site's session stays open, which matters on a
  // shared computer (docs/LEDGER_*.md API-269, WEB-317). Written by `authStore.logout`.
  useEffect(() => {
    if (!mainSite) return
    let flagged = false
    try {
      flagged = sessionStorage.getItem(SITE_SIGNED_OUT_KEY) === '1'
      sessionStorage.removeItem(SITE_SIGNED_OUT_KEY)
    } catch {
      return
    }
    if (!flagged) return
    notifications.show({
      id: 'site-signed-out',
      message: (
        <>
          {t('auth.central.signedOutHere', { mainName: mainSite.name })}{' '}
          <Anchor href={mainSite.url} inherit>
            {t('auth.central.openMain', { mainName: mainSite.name })}
          </Anchor>
        </>
      ),
      autoClose: false,
    })
  }, [mainSite, t])

  // Navigations, in the bug-report log: the path only.
  useEffect(() => {
    logEntry('INFO', 'navigation', pathname)
  }, [pathname])

  // An object since Mantine 9, no longer a boolean: `!` on it never collapsed the header
  // (docs/LEDGER_*.md WEB-311).
  const { pinned } = useHeadroom({ fixedAt: 120 })
  // Scroll to top when entering a new route. POP is left to useScrollRestoration,
  // and REPLACE (a filter edit) must not move the page at all. A PUSH that only changes the query
  // (the ride form's base screen, then the sheet) starts a new screen too when its state says so
  // (`withScrollToTop`). Run after useScrollRestoration banked the outgoing position.
  const lastPath = useRef<string | null>(null)
  useEffect(() => {
    const pathChanged = lastPath.current !== pathname
    lastPath.current = pathname
    const state = location.state as { scrollToTop?: boolean; keepScroll?: boolean } | null
    const asked = state?.scrollToTop === true
    // `keepScroll` (`withKeptScroll`): the path changes, the screen does not — a ride's group bar
    // (docs/LEDGER_*.md WEB-310).
    // … unless the link names a section already on screen: the page below scrolled to it in this
    // same commit, before this effect (the help's search, docs/LEDGER_*.md WEB-370).
    const anchored = location.hash.length > 1 && document.getElementById(location.hash.slice(1))
    if (navigationType === 'PUSH' && (asked || (pathChanged && !state?.keepScroll)) && !anchored) {
      window.scrollTo(0, 0)
    }
  }, [location.key, pathname, navigationType]) // eslint-disable-line react-hooks/exhaustive-deps -- `location.state` rides with the key

  // The tab's title follows the route, the same computation as the server's
  // … unless the page names the step it shows (the sign-in card: « Création de compte »)
  const stepLabel = usePageLabelStore((state) => state.label)
  const stepTitle = useMemo(() => (stepLabel ? { label: stepLabel } : title), [stepLabel, title])
  useDocumentTitle(stepTitle)

  // Close mobile menu on Escape key
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && opened) {
        close()
      }
    }

    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [opened, close])

  return (
    <AppShell
      // `offset: false`: folding the header must not move the page. With the default offset, Mantine
      // drops `--app-shell-header-offset` to 0 and the main's padding with it, so the whole page
      // jumped 60 px up under the reader (docs/LEDGER_*.md WEB-311). The main keeps the header's
      // height instead, and what sticks under the header follows `--pdl-header-offset`.
      header={{ height: { base: 56, sm: 60 }, collapsed: !pinned, offset: false }}
      style={{ '--pdl-header-offset': pinned ? 'var(--app-shell-header-height)' : '0px' }}
      navbar={{ width: 300, breakpoint: 'sm', collapsed: { desktop: true, mobile: !opened } }}
      padding={{ base: 'xs', sm: 'md' }}
    >
      {/* The href alone would work, but through a hash change React Router reads as a POP
          navigation (and useScrollRestoration with it); focusing the target directly doesn't. */}
      <a
        href={`#${MAIN_ID}`}
        className={classes.skipLink}
        onClick={(event) => {
          event.preventDefault()
          document.getElementById(MAIN_ID)?.focus()
        }}
      >
        {t('nav.skipToContent')}
      </a>
      <AppShell.Header>
        {/* Same box as the page below: AppShell's padding around a padding-free container, so the
            site's name lines up with the breadcrumb and the page title at every width. */}
        <Box px={{ base: 'xs', sm: 'md' }} h="100%">
          <Container size="lg" px={0} h="100%">
            <Group h="100%" justify="space-between" wrap="nowrap">
              <Anchor component={PrefetchLink} to="/" underline="never">
                <Text size="xl" fw={700} c="primary">
                  {appName}
                </Text>
              </Anchor>

              <HeaderMainNav />

              {/* Desktop controls */}
              <Group gap="sm" visibleFrom="sm" wrap="nowrap">
                <ColorSchemeSwitcher />
                <LanguageSwitcher />
                {isAuthenticated && <NotificationBell />}
                {isAuthenticated ? (
                  <Menu shadow="md" width={200}>
                    <Menu.Target>
                      <UnstyledButton>
                        <Group gap="xs">
                          <Avatar
                            src={user?.avatarUrl}
                            alt={user?.displayName}
                            radius="xl"
                            size="sm"
                            color="primary"
                          >
                            {user?.displayName?.charAt(0).toUpperCase()}
                          </Avatar>
                          {/* Capped so a long name cannot push the main navigation out. */}
                          <Text size="sm" visibleFrom="md" maw={160} truncate>
                            {user?.displayName}
                          </Text>
                        </Group>
                      </UnstyledButton>
                    </Menu.Target>
                    <Menu.Dropdown>
                      <Menu.Item
                        leftSection={<IconUser size={14} />}
                        component={PrefetchLink}
                        to={paths.profile()}
                      >
                        {t('nav.profile')}
                      </Menu.Item>
                      <Menu.Item
                        leftSection={<IconBell size={14} />}
                        component={PrefetchLink}
                        to={paths.notifications()}
                      >
                        {t('notifications.title')}
                      </Menu.Item>
                      <Menu.Item
                        leftSection={<IconMessageReport size={14} />}
                        onClick={() => openFeedback()}
                      >
                        {t('feedback.menu')}
                      </Menu.Item>
                      {installOffer && (
                        <Menu.Item
                          leftSection={<IconDownload size={14} />}
                          component={PrefetchLink}
                          to={paths.apps()}
                        >
                          {t('install.menu')}
                        </Menu.Item>
                      )}
                      {isPlatformAdmin &&
                        (mainSite ? (
                          <Menu.Item
                            leftSection={<IconShield size={14} />}
                            component="a"
                            href={mainSite.url + paths.admin()}
                          >
                            {t('nav.admin')}
                          </Menu.Item>
                        ) : (
                          <Menu.Item
                            leftSection={<IconShield size={14} />}
                            component={PrefetchLink}
                            to={paths.admin()}
                          >
                            {t('nav.admin')}
                          </Menu.Item>
                        ))}
                      <Menu.Divider />
                      <Menu.Item
                        leftSection={<IconLogout size={14} />}
                        onClick={logout}
                        color="danger"
                      >
                        {t('nav.signOut')}
                      </Menu.Item>
                    </Menu.Dropdown>
                  </Menu>
                ) : (
                  <Button component={PrefetchLink} to={paths.login()} state={{ from: location }}>
                    {t('nav.signIn')}
                  </Button>
                )}
              </Group>

              {/* Mobile burger */}
              <Indicator
                hiddenFrom="sm"
                disabled={opened || unreadCount === 0}
                size={10}
                color="danger"
                offset={4}
              >
                <Burger
                  opened={opened}
                  onClick={toggle}
                  size="sm"
                  aria-label={opened ? t('nav.closeMenu') : t('nav.openMenu')}
                />
              </Indicator>
            </Group>
          </Container>
        </Box>
      </AppShell.Header>

      {/* Mobile Navigation */}
      {/* The account and its notifications first, which the burger's dot announces; what is set once
          (installing, theme, language) after, and signing out last (docs/LEDGER_*.md WEB-358). It
          scrolls: on a short phone the last entries would sit past its edge. Under the header by
          hand, since `offset: false` above leaves it at the top of the screen, over the burger that
          closes it. */}
      <AppShell.Navbar
        p="md"
        style={{
          overflowY: 'auto',
          top: 'var(--pdl-header-offset)',
          height: 'calc(100dvh - var(--pdl-header-offset))',
        }}
      >
        <Stack>
          <DrawerMainNav onNavigate={close} />
          <Divider />
          {isAuthenticated ? (
            <>
              {/* Says it is a link: an avatar and a name alone read as a label, not as the way
                  to the profile (the drawer has no other). */}
              <UnstyledButton component={PrefetchLink} to={paths.profile()} onClick={close}>
                <Group wrap="nowrap">
                  <Avatar
                    src={user?.avatarUrl}
                    alt={user?.displayName}
                    radius="xl"
                    size="md"
                    color="primary"
                  >
                    {user?.displayName?.charAt(0).toUpperCase()}
                  </Avatar>
                  <Box style={{ flex: 1, minWidth: 0 }}>
                    <Text size="sm" fw={500} truncate>
                      {user?.displayName}
                    </Text>
                    <Text size="xs" c="dimmed">
                      {t('nav.viewProfile')}
                    </Text>
                  </Box>
                  <IconChevronRight size={16} color="var(--mantine-color-dimmed)" />
                </Group>
              </UnstyledButton>
              <Button
                variant="subtle"
                leftSection={<IconBell size={16} />}
                component={PrefetchLink}
                to={paths.notifications()}
                onClick={close}
                rightSection={
                  unreadCount > 0 && (
                    <Badge
                      size="sm"
                      color="danger"
                      circle={unreadCount < 10}
                      aria-label={t('notifications.bell.ariaLabelUnread', { count: unreadCount })}
                    >
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </Badge>
                  )
                }
              >
                {t('notifications.title')}
              </Button>
              {isPlatformAdmin &&
                (mainSite ? (
                  <Button
                    variant="subtle"
                    leftSection={<IconShield size={16} />}
                    component="a"
                    href={mainSite.url + paths.admin()}
                    onClick={close}
                  >
                    {t('nav.admin')}
                  </Button>
                ) : (
                  <Button
                    variant="subtle"
                    leftSection={<IconShield size={16} />}
                    component={PrefetchLink}
                    to={paths.admin()}
                    onClick={close}
                  >
                    {t('nav.admin')}
                  </Button>
                ))}
              <Button
                variant="subtle"
                leftSection={<IconMessageReport size={16} />}
                onClick={() => {
                  close()
                  openFeedback()
                }}
              >
                {t('feedback.menu')}
              </Button>
            </>
          ) : (
            <Button
              component={PrefetchLink}
              to={paths.login()}
              state={{ from: location }}
              onClick={close}
            >
              {t('nav.signIn')}
            </Button>
          )}
          {installOffer && (
            <Button
              variant="light"
              leftSection={<IconDownload size={16} />}
              component={PrefetchLink}
              to={paths.apps()}
              onClick={close}
            >
              {t('install.menu')}
            </Button>
          )}
          <Divider />
          <Group gap="sm" wrap="nowrap">
            <ColorSchemeSwitcher />
            <LanguageSwitcher />
          </Group>
          {isAuthenticated && (
            <>
              <Divider />
              <Button
                variant="subtle"
                color="danger"
                leftSection={<IconLogout size={16} />}
                onClick={() => {
                  logout()
                  close()
                }}
              >
                {t('nav.signOut')}
              </Button>
            </>
          )}
        </Stack>
      </AppShell.Navbar>

      <AppShell.Main
        id={MAIN_ID}
        tabIndex={-1}
        className={classes.main}
        style={{ paddingTop: 'calc(var(--app-shell-header-height) + var(--app-shell-padding))' }}
      >
        <Container size="lg" px={0}>
          <InstallBanner />
          <Breadcrumb items={breadcrumbItems} showBackLink={showBackLink} />
          <PageOutlet />
        </Container>
      </AppShell.Main>

      <Box
        component="footer"
        py="xl"
        style={{ borderTop: '1px solid var(--mantine-color-default-border)' }}
      >
        <Container size="lg">
          <Group justify="center" gap="xs" wrap="wrap">
            <Text c="dimmed" size="sm">
              {t('footer.copyright', { year: new Date().getFullYear(), appName })}
            </Text>
            <Text c="dimmed" size="sm">
              ·
            </Text>
            <Anchor component={PrefetchLink} to={paths.features()} c="dimmed" size="sm">
              {t('footer.features')}
            </Anchor>
            <Text c="dimmed" size="sm">
              ·
            </Text>
            <Anchor component={PrefetchLink} to={paths.apps()} c="dimmed" size="sm">
              {t('footer.apps')}
            </Anchor>
            <Text c="dimmed" size="sm">
              ·
            </Text>
            <Anchor component={PrefetchLink} to={paths.privacy()} c="dimmed" size="sm">
              {t('footer.privacy')}
            </Anchor>
            <Text c="dimmed" size="sm">
              ·
            </Text>
            <Anchor component={PrefetchLink} to={paths.terms()} c="dimmed" size="sm">
              {t('footer.terms')}
            </Anchor>
            <Text c="dimmed" size="sm">
              ·
            </Text>
            <Anchor component={PrefetchLink} to={paths.help()} c="dimmed" size="sm">
              {t('help.title')}
            </Anchor>
            <Text c="dimmed" size="sm">
              ·
            </Text>
            <Anchor component={PrefetchLink} to={paths.support()} c="dimmed" size="sm">
              {t('footer.support')}
            </Anchor>
            <Text c="dimmed" size="sm">
              ·
            </Text>
            <Anchor
              component="button"
              type="button"
              c="dimmed"
              size="sm"
              onClick={() => openFeedback()}
            >
              {t('feedback.menu')}
            </Anchor>
            {version && (
              <>
                <Text c="dimmed" size="sm">
                  ·
                </Text>
                <Text c="dimmed" size="sm">
                  {version.commit
                    ? t('footer.version', {
                        version: version.apiVersion,
                        commit: version.commit,
                      })
                    : t('footer.versionShort', { version: version.apiVersion })}
                </Text>
              </>
            )}
          </Group>
        </Container>
      </Box>
      <InstallInstructionsModal />
    </AppShell>
  )
}
