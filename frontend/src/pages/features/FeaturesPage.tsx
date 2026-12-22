import type { MouseEvent, ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Anchor,
  Badge,
  Box,
  Button,
  Divider,
  Group,
  List,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  ThemeIcon,
  Title,
  type MantineColor,
} from '@mantine/core'
import {
  IconBike,
  IconCalendar,
  IconCalendarRepeat,
  IconCheck,
  IconCloudRain,
  IconDeviceMobile,
  IconMessageChatbot,
  IconMountain,
  IconNavigation,
  IconLock,
  IconLogin,
  IconMap2,
  IconNews,
  IconSparkles,
  IconTags,
  IconWind,
  type TablerIcon,
} from '@tabler/icons-react'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { RoleBadge } from '@/components/card/common'
import { useAuth } from '@/hooks/useAuth'
import { useGeneratorTeam } from './featuresData'
import { getMcpUrl, isSingleTeam } from '@/config/appConfig'
import { paths } from '@/config/paths'
import { PUBLICATION_TYPE_COLORS } from '@/lib/badgeColors.generated'
import type { TeamRole } from '@/api/dto'
import { FeatureSection, type FeatureSectionProps } from './FeatureSection'
import { RoutesChapter } from './RoutesChapter'
import { PlanSection } from './PlanSection'
import { HelpLinks } from './HelpLinks'
import { AppsVisual } from './visuals/AppsVisual'
import { TripVisual } from './visuals/TripVisual'
import { DevicesVisual } from './visuals/DevicesVisual'
import { WeatherVisual } from './visuals/WeatherVisual'
import { GroupPageVisual } from './visuals/GroupPageVisual'

type Section = Omit<FeatureSectionProps, 'reverse'> & { chip: string }

/**
 * Jump to a section without a hash navigation: React Router would read the hash change as a POP
 * and hand it to useScrollRestoration (the skip link in Layout does the same for the same reason).
 * The hash is still written, by replaceState, so the address bar can be shared.
 */
function jumpTo(event: MouseEvent<HTMLAnchorElement>, id: string) {
  const target = document.getElementById(id)
  if (!target) return
  event.preventDefault()
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
  window.history.replaceState(window.history.state, '', `#${id}`)
}

/**
 * The features page (`/fonctionnalites`, `/features`): a static presentation of the product, for
 * visitors first. Server-rendered, no API call — every illustration is a presentational component
 * fed with fictional demo content from the translations.
 */
export function FeaturesPage() {
  const { t } = useTranslation()
  const { isAuthenticated } = useAuth()
  const location = useLocation()
  const singleTeam = isSingleTeam()
  const hasMcp = getMcpUrl() !== null
  const { team: generatorTeam, isPending: teamPending } = useGeneratorTeam()
  const heroHasButton = !isAuthenticated || teamPending || !!generatorTeam || !singleTeam

  const rides: Section = {
    id: 'rides',
    color: PUBLICATION_TYPE_COLORS.RIDE,
    icon: IconBike,
    chip: t('features.rides.eyebrow'),
    eyebrow: t('features.rides.eyebrow'),
    title: t('features.rides.title'),
    lead: t('features.rides.lead'),
    points: [
      t('features.rides.point1'),
      t('features.rides.point2'),
      t('features.rides.point3'),
      t('features.rides.point4'),
      t('features.rides.point5'),
    ],
    visual: <GroupPageVisual />,
    helpPages: ['join-ride', 'create-ride', 'ride-program'],
  }
  const weather: Section = {
    id: 'weather',
    // Weather has no business colour of its own (contracts/brand-colors.yaml): a sky tint.
    color: 'cyan',
    icon: IconCloudRain,
    chip: t('features.weather.eyebrow'),
    eyebrow: t('features.weather.eyebrow'),
    title: t('features.weather.title'),
    lead: t('features.weather.lead'),
    points: [
      t('features.weather.point1'),
      t('features.weather.point2'),
      t('features.weather.point3'),
      t('features.weather.point4'),
      t('features.weather.point5'),
    ],
    visual: <WeatherVisual />,
    helpPages: ['ride-weather'],
  }
  const devices: Section = {
    id: 'devices',
    color: 'primary',
    icon: IconNavigation,
    chip: t('features.devices.eyebrow'),
    eyebrow: t('features.devices.eyebrow'),
    title: t('features.devices.title'),
    lead: t('features.devices.lead'),
    points: [
      t('features.devices.point1'),
      t('features.devices.point2'),
      t('features.devices.point3'),
      t('features.devices.point4'),
    ],
    visual: <DevicesVisual />,
    helpPages: ['send-to-gps'],
  }
  const trips: Section = {
    id: 'trips',
    color: PUBLICATION_TYPE_COLORS.TRIP,
    icon: IconMap2,
    chip: t('features.trips.eyebrow'),
    eyebrow: t('features.trips.eyebrow'),
    title: t('features.trips.title'),
    lead: t('features.trips.lead'),
    points: [t('features.trips.point1'), t('features.trips.point2'), t('features.trips.point3')],
    visual: <TripVisual />,
    helpPages: ['join-trip', 'organize-trip'],
  }
  const apps: Section = {
    id: 'apps',
    color: 'primary',
    icon: IconDeviceMobile,
    chip: t('features.apps.eyebrow'),
    eyebrow: t('features.apps.eyebrow'),
    title: t('features.apps.title'),
    lead: t('features.apps.lead'),
    points: [
      t('features.apps.point1'),
      t('features.apps.point2'),
      t('features.apps.point3'),
      t('features.apps.point4'),
    ],
    visual: <AppsVisual />,
    action: (
      <Button variant="light" component={PrefetchLink} to={paths.apps()}>
        {t('features.apps.link')}
      </Button>
    ),
    helpPages: ['install-app', 'device-apps'],
  }

  // The jump chips, in page order; « routes », « more », « roles » and « plan » are not
  // FeatureSections. A single-team site has no plan to choose: nobody creates a team there.
  const chips = [
    { id: 'rides', label: rides.chip },
    { id: 'routes', label: t('features.routes.eyebrow') },
    { id: 'weather', label: weather.chip },
    { id: 'devices', label: devices.chip },
    { id: 'trips', label: trips.chip },
    { id: 'apps', label: apps.chip },
    { id: 'more', label: t('features.more.eyebrow') },
    { id: 'roles', label: t('features.roles.chip') },
    ...(singleTeam ? [] : [{ id: 'plan', label: t('features.plan.eyebrow') }]),
  ]

  const news: { id: string; icon: TablerIcon; title: string; text: string }[] = [
    {
      id: 'rides',
      icon: IconCalendarRepeat,
      title: t('features.news.program.title'),
      text: t('features.news.program.text'),
    },
    {
      id: 'routes',
      icon: IconMountain,
      title: t('features.news.climbs.title'),
      text: t('features.news.climbs.text'),
    },
    {
      id: 'weather',
      icon: IconWind,
      title: t('features.news.difficulty.title'),
      text: t('features.news.difficulty.text'),
    },
    // The assistants only where an MCP server runs (docs/LEDGER_*.md WEB-381).
    hasMcp
      ? {
          id: 'more',
          icon: IconMessageChatbot,
          title: t('features.news.ai.title'),
          text: t('features.news.ai.text'),
        }
      : {
          id: 'trips',
          icon: IconMap2,
          title: t('features.news.stages.title'),
          text: t('features.news.stages.text'),
        },
  ]

  const more: {
    icon: TablerIcon
    color?: MantineColor
    title: string
    text: string
    help?: ReactNode
  }[] = [
    {
      icon: IconNews,
      color: PUBLICATION_TYPE_COLORS.POST,
      title: t('features.more.posts.title'),
      text: t('features.more.posts.text'),
    },
    {
      icon: IconTags,
      color: 'orange',
      title: t('features.more.ads.title'),
      text: t('features.more.ads.text'),
    },
    {
      icon: IconCalendar,
      color: 'primary',
      title: t('features.more.calendar.title'),
      text: t('features.more.calendar.text'),
    },
    {
      icon: IconLock,
      title: t('features.more.privacy.title'),
      text: t('features.more.privacy.text'),
    },
    ...(hasMcp
      ? [
          {
            icon: IconMessageChatbot,
            color: 'primary',
            title: t('features.more.ai.title'),
            text: t('features.more.ai.text'),
            help: <HelpLinks pages={['ai-assistants']} />,
          },
        ]
      : []),
  ]

  const roles: { role: TeamRole; title: string; points: string[] }[] = [
    {
      role: 'MEMBER',
      title: t('features.roles.member.title'),
      points: [
        t('features.roles.member.point1'),
        t('features.roles.member.point2'),
        t('features.roles.member.point3'),
      ],
    },
    {
      role: 'ORGANIZER',
      title: t('features.roles.organizer.title'),
      points: [
        t('features.roles.organizer.point1'),
        t('features.roles.organizer.point2'),
        t('features.roles.organizer.point3'),
      ],
    },
    {
      role: 'ADMIN',
      title: t('features.roles.admin.title'),
      points: [
        t('features.roles.admin.point1'),
        t('features.roles.admin.point2'),
        t('features.roles.admin.point3'),
      ],
    },
  ]

  // Sign-up and sign-in both go through the login page; sign-up opens it on its register step.
  const signInLink = { component: PrefetchLink, to: paths.login(), state: { from: location } }
  const signUpLink = {
    component: PrefetchLink,
    to: paths.login(),
    state: { from: location, mode: 'register' },
  }

  return (
    <Stack gap={0} pb={{ base: 0, sm: 'xl' }}>
      {/* Hero */}
      <section aria-labelledby="features-hero-title" className="features-hero">
        <Stack align="center" ta="center" gap="lg" maw={880} mx="auto">
          <Badge variant="light" size="sm">
            {t('features.hero.eyebrow')}
          </Badge>
          <Title
            order={1}
            id="features-hero-title"
            fz={{ base: 30, sm: 48 }}
            lh={{ base: 1.15, sm: 1.1 }}
            c="var(--mantine-color-bright)"
          >
            {t('features.hero.title')}
          </Title>
          <Text size="lg" maw={640} c="var(--mantine-primary-color-light-color)">
            {t('features.hero.subtitle')}
          </Text>
          {!isAuthenticated && singleTeam ? (
            <Group justify="center" gap="sm" visibleFrom="sm">
              <Button size="md" {...signUpLink}>
                {t('features.cta.signUp')}
              </Button>
              <Button
                size="md"
                variant="default"
                leftSection={<IconLogin size={18} />}
                {...signInLink}
              >
                {t('features.cta.signIn')}
              </Button>
            </Group>
          ) : (
            <Group justify="center" gap="sm" mih={heroHasButton ? 42 : undefined}>
              {isAuthenticated && teamPending ? null : isAuthenticated ? (
                <>
                  {generatorTeam && (
                    <Button
                      size="md"
                      component={PrefetchLink}
                      to={paths.routeGenerate(generatorTeam.slug)}
                      leftSection={<IconSparkles size={18} />}
                    >
                      {t('features.cta.generate')}
                    </Button>
                  )}
                  {!singleTeam && (
                    <Button
                      size="md"
                      variant={generatorTeam ? 'default' : 'filled'}
                      component={PrefetchLink}
                      to={paths.teams()}
                    >
                      {t('features.cta.browseTeams')}
                    </Button>
                  )}
                </>
              ) : (
                <>
                  {/* Signing in is in the header and the phone bar. The route's guard sends a
                      visitor to sign in, then back here (docs/LEDGER_*.md WEB-381). */}
                  <Button size="md" component={PrefetchLink} to={paths.teamsNew()}>
                    {t('features.cta.createTeam')}
                  </Button>
                  <Button size="md" variant="default" component={PrefetchLink} to={paths.teams()}>
                    {t('features.cta.browseTeams')}
                  </Button>
                </>
              )}
            </Group>
          )}
          <nav aria-label={t('features.jump.label')} className="features-chips">
            {chips.map((chip) => (
              <a
                key={chip.id}
                href={`#${chip.id}`}
                className="features-chip"
                onClick={(event) => jumpTo(event, chip.id)}
              >
                {chip.label}
              </a>
            ))}
          </nav>
          <Stack gap="sm" align="stretch" ta="left" mt="md" w="100%" miw={0}>
            <Group gap="sm" wrap="nowrap" justify="center">
              <Divider style={{ flex: '1 1 40px', maxWidth: 120 }} />
              <Title
                order={2}
                size="sm"
                tt="uppercase"
                style={{
                  letterSpacing: 0.4,
                  color: 'var(--mantine-primary-color-light-color)',
                }}
              >
                {t('features.news.title')}
              </Title>
              <Divider style={{ flex: '1 1 40px', maxWidth: 120 }} />
            </Group>
            <div className="features-news-row">
              {news.map((item) => {
                const Icon: TablerIcon = item.icon
                return (
                  <Paper
                    key={item.title}
                    component="a"
                    href={`#${item.id}`}
                    onClick={(event: MouseEvent<HTMLAnchorElement>) => jumpTo(event, item.id)}
                    withBorder
                    radius="md"
                    p="md"
                    className="features-news"
                  >
                    <Stack gap="xs">
                      <ThemeIcon variant="light" size={36} radius="md">
                        <Icon size={20} />
                      </ThemeIcon>
                      <Text fw={700}>{item.title}</Text>
                      <Text size="sm" c="dimmed">
                        {item.text}
                      </Text>
                    </Stack>
                  </Paper>
                )
              })}
            </div>
          </Stack>
        </Stack>
      </section>

      {/* Features */}
      <Box px={{ base: 'xs', sm: 'md' }}>
        <FeatureSection {...rides} />
        <RoutesChapter />
        <FeatureSection {...weather} reverse />
        <FeatureSection {...devices} />
        <FeatureSection {...trips} reverse />
        <FeatureSection {...apps} />

        {/* And also */}
        <section id="more" aria-labelledby="more-title" className="features-section">
          <Stack gap="lg">
            <Stack gap="xs" align="center" ta="center">
              <Text
                size="sm"
                fw={700}
                tt="uppercase"
                style={{ letterSpacing: 0.4, color: 'var(--mantine-primary-color-light-color)' }}
              >
                {t('features.more.eyebrow')}
              </Text>
              <Title order={2} id="more-title">
                {t('features.more.title')}
              </Title>
              <Text size="lg" c="dimmed" maw={600}>
                {t('features.more.subtitle')}
              </Text>
            </Stack>
            <div className="features-more" data-count={more.length}>
              {more.map(({ icon: Icon, color, title, text, help }) => (
                <Paper key={title} withBorder radius="md" p="lg">
                  <Stack gap="xs">
                    <ThemeIcon
                      variant={color ? 'light' : 'default'}
                      color={color}
                      size={36}
                      radius="md"
                    >
                      <Icon size={20} />
                    </ThemeIcon>
                    <Title order={3} size="h4">
                      {title}
                    </Title>
                    <Text size="sm" c="dimmed">
                      {text}
                    </Text>
                    {help}
                  </Stack>
                </Paper>
              ))}
            </div>
          </Stack>
        </section>

        {/* Roles */}
        <section id="roles" aria-labelledby="features-roles-title" className="features-section">
          <Stack gap="lg">
            <Stack gap="xs" align="center" ta="center">
              <Title order={2} id="features-roles-title">
                {t('features.roles.title')}
              </Title>
              <Text size="lg" c="dimmed" maw={600}>
                {t('features.roles.subtitle')}
              </Text>
            </Stack>
            <SimpleGrid cols={{ base: 1, md: 3 }} spacing="lg">
              {roles.map((role) => (
                <Paper key={role.role} withBorder radius="lg" p="lg">
                  <Stack gap="sm">
                    <Box>
                      <RoleBadge role={role.role}>
                        {t(`roles.${role.role satisfies 'MEMBER' | 'ORGANIZER' | 'ADMIN'}`)}
                      </RoleBadge>
                    </Box>
                    <Title order={3}>{role.title}</Title>
                    <List
                      spacing="xs"
                      icon={
                        <ThemeIcon variant="light" size={22} radius="xl">
                          <IconCheck size={14} />
                        </ThemeIcon>
                      }
                    >
                      {role.points.map((point) => (
                        <List.Item key={point}>{point}</List.Item>
                      ))}
                    </List>
                  </Stack>
                </Paper>
              ))}
            </SimpleGrid>
          </Stack>
        </section>

        {!singleTeam && <PlanSection />}

        <Text ta="center" pb="xl">
          {t('features.help.question')}{' '}
          <Anchor component={PrefetchLink} to={paths.help()} fw={500}>
            {t('features.help.link')}
          </Anchor>
        </Text>

        {/* Final call to action */}
        <Box
          component="section"
          aria-labelledby="features-final-title"
          className="features-final-cta"
        >
          <Group justify="space-between" align="center" gap="lg">
            <Stack gap={6} style={{ flex: '999 1 320px' }}>
              <Title order={2} id="features-final-title" c="white">
                {t('features.final.title')}
              </Title>
              <Text size="lg" c="white" opacity={0.85}>
                {isAuthenticated
                  ? t('features.final.subtitleMember')
                  : singleTeam
                    ? t('features.final.subtitleSingleTeam')
                    : t('features.final.subtitle')}
              </Text>
            </Stack>
            <Group gap="sm">
              {isAuthenticated ? (
                <Button size="md" variant="white" component={PrefetchLink} to={paths.home()}>
                  {t('features.cta.backToFeed')}
                </Button>
              ) : (
                <Button size="md" variant="white" {...signUpLink}>
                  {t('features.cta.signUp')}
                </Button>
              )}
              {!singleTeam && (
                <Button
                  size="md"
                  variant="outline"
                  color="white"
                  component={PrefetchLink}
                  to={paths.teams()}
                >
                  {t('features.cta.browseTeams')}
                </Button>
              )}
            </Group>
          </Group>
        </Box>
      </Box>

      {/* Phone, visitors only: the two entry points stay at hand. */}
      {!isAuthenticated && (
        <Box hiddenFrom="sm" className="features-sticky-bar">
          <SimpleGrid cols={2} spacing="sm">
            <Button {...signUpLink}>{t('features.cta.signUp')}</Button>
            <Button variant="default" {...signInLink}>
              {t('features.cta.signIn')}
            </Button>
          </SimpleGrid>
        </Box>
      )}
    </Stack>
  )
}
