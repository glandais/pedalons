import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import {
  useLocation,
  useNavigate,
  useNavigationType,
  useParams,
  useSearchParams,
} from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { multiTrackStroke, useMapPalette } from '@/lib/mapPalette'
import { IconTemplate, IconUsersGroup } from '@tabler/icons-react'
import { Alert, Container, Stack, Title, Box, Divider, Menu } from '@mantine/core'
import {
  allGroupsPath,
  leavesGroupPage,
  rideRouteSlugs,
  shownGroup,
  useRideDetailData,
} from './rideDetailData'
import {
  canLeaveFromGroupPage,
  canSwitchTo,
  groupAction,
  groupsRegisteredFirst,
  groupWindLeg,
  routeToCome,
  teamUsesRoutes,
} from './rideGroupData'
import { ReportTargetType, Status, type RideGroupDto } from '@/api/dto'
import { useAuth } from '../../hooks/useAuth'
import { EmptyState } from '../../components/common/EmptyState'
import { QueryStateBoundary } from '../../components/common/QueryStateBoundary'
import { DetailPageSkeleton } from '../../components/common/DetailPageSkeleton'
import { GroupJoinActions } from '../../components/ride/group/GroupJoinActions'
import { GroupWeatherTable } from '@/components/weather/GroupWeatherTable'
import { RideGroupCard } from '../../components/ride/RideGroupCard'
import { TeamContextBanner } from '../../components/team/TeamContextBanner'
import { rideMapRoutes, rideMapWinds, routeItemId } from './rideMapRoutes'

// Lazy load the map component (pulls in map-vendor ~1MB and chart-vendor ~150KB)
import { DepartureBlock } from '../../components/common/DepartureBlock'
import {
  groupLeavesAtOwnTime,
  registeredGroupOf,
  someGroupLeavesAtOwnTime,
} from '@/utils/groupStart'
import { CommentSection } from '../../components/comment'
import { paths } from '@/config/paths'
import { useRideGroupMembership } from '@/hooks/useRideGroupMembership'
import { ErrorBoundary } from '../../components/common/ErrorBoundary'
import { useCanonicalPath } from '../../hooks/useCanonicalPath'
import { GroupWeatherSection, RideWeatherSection } from '@/components/weather'
import { useWeatherFocus } from '@/components/publication/useWeatherFocus'
import { hasForecast } from '@/components/weather/weatherDisplay'
import { RideGroupPanel } from '@/components/ride/RideGroupPanel'
import { RideGroupBar } from '@/components/ride/group/RideGroupBar'
import { readUrlFilters } from '@/hooks/useUrlFilters'
import { GpsMenuButton } from '@/components/route/GpsMenuButton'
import { groupTitle } from '@/utils/groupTitle'
import { withKeptScroll } from '@/lib/reveal'
import { useUnits } from '@/hooks/useUnits'
import { RideOverviewMap } from '@/components/ride/RideOverviewMap'
import { GroupParticipantsSection } from '@/components/ride/group/GroupParticipantsSection'
import { RouteMapPanel, type RouteMapColorBy } from '@/components/route/RouteMapPanel'
import type { ColorByOption } from '@/components/route/ColorByControl'
import { GroupStats } from '@/components/ride/group/GroupStats'
import { useScrollToAnchor } from '@/hooks/useScrollToAnchor'
import {
  mapColorFiltersAlias,
  mapColorFiltersSchema,
  withMapColor,
} from '@/hooks/filters/mapColorFilters'
import { AccessAlerts } from '@/components/publication/AccessAlerts'
import { InstructionsBlock } from '@/components/publication/InstructionsBlock'
import { FactsStrip } from '@/components/publication/FactsStrip'
import { PlaceNotesInfo } from '@/components/common/PlaceNotesInfo'
import { PlacesLine } from '@/components/publication/PlacesLine'
import { SaveAsTemplateModal } from '@/components/ridetemplate/SaveAsTemplateModal'
import { PublicationHeader } from '@/components/publication/PublicationHeader'
import { rideFacts } from '@/components/publication/publicationFacts'
import { usePublicationStatusActions } from '@/components/publication/usePublicationStatusActions'

/** The map fills the visible height beside the column on md+ (`.detail-map--fill`, WEB-134); its
 *  skeleton takes the same height so nothing shifts when the map bundle arrives. */

/** The anchor of the weather block, as on a group's page: a former group link's `#meteo` lands here. */
const WEATHER_ANCHOR = 'meteo'

/** Below md the map, its profile and the pictures load above `#meteo` after the first scroll. */
const WEATHER_ANCHOR_SETTLE_MS = 4000

export function RideDetailPage() {
  const { t } = useTranslation()
  const { teamSlug, rideSlug, groupId } = useParams<{
    teamSlug: string
    rideSlug: string
    groupId?: string
  }>()
  const location = useLocation()
  const navigate = useNavigate()
  const navigationType = useNavigationType()
  const [searchParams] = useSearchParams()
  const { isAuthenticated } = useAuth()
  const { distance } = useUnits()
  // The hovered route, and the one chosen by a click on its trace — map item ids, one per distinct
  // route (`rideMapRoutes`). The choice stays lit on the map and on the cards of every group that
  // rides it, until a card's hover replaces it: the map stays on the last route hovered.
  const [highlightedItemId, setHighlightedItemId] = useState<string | null>(null)
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null)
  const litItemId = highlightedItemId ?? selectedItemId
  const [saveAsTemplate, setSaveAsTemplate] = useState(false)
  // A choice drops a hover the map may have left behind (it re-asserts its clicked trace on leave).
  const chooseItem = (itemId: string) => {
    setSelectedItemId(itemId)
    setHighlightedItemId(null)
  }

  // No `GET team` here: the ride embeds its team's summary, and the reader of a private team's
  // public ride by link does not get the team (docs/LEDGER_*.md WEB-166).
  const {
    team: teamQuery,
    ride: { data: ride, isLoading: isLoadingRide, error, refetch },
    weather,
    routesBySlug: groupRoutesBySlug,
    soloGroup: solo,
    soloLeg,
  } = useRideDetailData(teamSlug, rideSlug)

  const statusActions = usePublicationStatusActions(
    teamSlug!,
    'ride',
    ride ? { kind: 'ride', dto: ride } : null
  )
  // The group on screen when the reader joined, left or switched at the ride's bare URL: the view
  // stays where it was, whatever the registration now says (docs/LEDGER_*.md WEB-310).
  const [kept, setKept] = useState<{ rideSlug: string; groupId: string | null } | null>(null)
  const bareUrl = !groupId && searchParams.get('vue') !== 'tous'
  const keptHere = bareUrl && kept?.rideSlug === rideSlug ? kept : null
  const multiple = (ride?.groups?.length ?? 0) > 1
  // The group a ride of several shows: `undefined` is « Tous » (a ride of at most one group has none).
  const shown = keptHere
    ? multiple
      ? ride?.groups?.find((g) => g.id === keptHere.groupId)
      : undefined
    : shownGroup(ride, groupId, searchParams)
  // The page is no longer remounted by a choice: the card hovered when it was clicked is gone
  // without a `mouseleave`, so the hover goes with the view.
  const [hoverView, setHoverView] = useState(shown?.id)
  if (hoverView !== shown?.id) {
    setHoverView(shown?.id)
    setHighlightedItemId(null)
  }
  // The group drawn in full: a solo ride's, or the one chosen in the bar.
  const one = solo ?? shown
  const leg = solo ? soloLeg : weather.data?.legs.find((l) => !!shown && l.groupId === shown.id)
  // The map and its « Heure par heure » share their point (WEB-117).
  const weatherFocus = useWeatherFocus(one?.id, leg)
  const baseMembership = useRideGroupMembership(teamSlug!, rideSlug!)
  const groupError = baseMembership.error
  const keepView = () => {
    if (bareUrl) setKept({ rideSlug: rideSlug!, groupId: shown?.id ?? null })
  }
  // Joining, leaving and switching leave the view where it is: the registration changes at once
  // (optimistic), and the bare URL's view follows it.
  const membership = {
    ...baseMembership,
    join: (id: string) => {
      keepView()
      baseMembership.join(id)
    },
    leave: (id: string) => {
      keepView()
      baseMembership.leave(id)
    },
    switchTo: (id: string) => {
      keepView()
      baseMembership.switchTo(id)
    },
  }

  // One layer per distinct route, not per group: groups on the same route share its trace and its
  // colour, the bar in front of their names. Must be before early returns to maintain hook order.
  const {
    items: mapItems,
    itemIdByGroupId,
    indexByGroupId: trackIndexes,
  } = useMemo(() => rideMapRoutes(ride), [ride])
  const palette = useMapPalette()
  const trackStrokeOf = (groupId: string) => {
    const index = trackIndexes.get(groupId)
    return index === undefined ? undefined : multiTrackStroke(palette, index)
  }
  // The reader's group's wind, said by the profile's tooltip on « Tous » (WEB-178, WEB-310)
  const mapWinds = useMemo(
    () => rideMapWinds(ride, weather.data, itemIdByGroupId),
    [ride, weather.data, itemIdByGroupId]
  )
  // Hovering a group's card lights its whole route, so the cards of the groups that share it too.
  const hoverGroup = (groupId: string | null) => {
    const itemId = groupId ? (itemIdByGroupId.get(groupId) ?? null) : null
    setHighlightedItemId(itemId)
    if (itemId) setSelectedItemId(null)
  }
  const isGroupLit = (groupId: string) => !!litItemId && itemIdByGroupId.get(groupId) === litItemId

  const team = ride?.team
  // A group's address of a ride with at most one group (WEB-79): it is the ride's, the URL is
  // replaced — the page is already the right one, no skeleton. Not through `useCanonicalPath`, which
  // checks once: a ride read with two groups then refetched with one would stay on the group's URL.
  const leave = !!ride && !!groupId && leavesGroupPage(ride)
  const leaveTo = ride && leave ? paths.ride(teamSlug!, ride.slug) : undefined
  useEffect(() => {
    if (leaveTo) navigate(leaveTo + location.search + location.hash, { replace: true })
  }, [leaveTo, navigate, location.search, location.hash])
  useCanonicalPath(
    team && ride && !leave
      ? groupId
        ? paths.rideGroup(team.slug, ride.slug, groupId)
        : paths.ride(team.slug, ride.slug)
      : undefined
  )

  // A choice made here, « Tous » included (`keepScroll`: never an arrival, nor back and forward, which
  // `useScrollRestoration` restores), brings the screen to the bar when the bar is still further
  // down, and, to or from « Tous » — another column altogether —, when it is gone above the screen.
  // Between two groups read further down nothing moves: that is what lets two weathers be compared.
  // Coming from « Tous », the bare URL's entry is remembered as « Tous », so Retour brings the ride
  // back even after a registration.
  const barAnchor = useRef<HTMLDivElement>(null)
  const shownId = shown?.id
  const previousView = useRef({ key: location.key, shownId })
  const navState = location.state as { keepScroll?: boolean; scrollTo?: string } | null
  const chosenHere = navState?.keepScroll === true
  useEffect(() => {
    const was = previousView.current
    previousView.current = { key: location.key, shownId }
    if (was.key === location.key || navigationType === 'POP' || !chosenHere) return
    const changed = was.shownId !== shownId
    if (changed && !was.shownId && navigationType === 'PUSH' && bareUrl === false && rideSlug) {
      setKept({ rideSlug, groupId: null })
    }
    // A row of « Météo des groupes » leads to that group's « Météo du parcours », not to the bar.
    const target = navState?.scrollTo ? document.getElementById(navState.scrollTo) : null
    if (target) {
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      target.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' })
      return
    }
    const el = barAnchor.current
    if (!el) return
    const top = el.getBoundingClientRect().top
    const under = parseFloat(getComputedStyle(el).scrollMarginTop) || 0
    const withAll = changed && (!was.shownId || !shownId)
    if (top > under + 1 || (withAll && top < 0)) {
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      el.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' })
    }
  }, [location.key, shownId]) // eslint-disable-line react-hooks/exhaustive-deps -- the entry's type and state ride with the key

  // `#meteo`: a solo ride's former group link (WEB-79), or a shared one.
  useScrollToAnchor(WEATHER_ANCHOR, !!ride && !!team && !weather.isLoading, {
    settleMs: WEATHER_ANCHOR_SETTLE_MS,
  })

  if (isLoadingRide || error || !ride || !team) {
    return (
      <Container size="xl" py="xl">
        <QueryStateBoundary
          replacesPage
          isLoading={isLoadingRide}
          isError={!!error}
          error={error}
          isNotFound={!ride || !team}
          onRetry={() => void refetch()}
          skeleton={<DetailPageSkeleton />}
          notFound={{
            title: t('rides.detail.notFound.title'),
            message: t('rides.detail.notFound.message'),
            backTo: paths.team(teamSlug!),
            backLabel: t('rides.detail.notFound.backToRides'),
          }}
        >
          {null}
        </QueryStateBoundary>
      </Container>
    )
  }

  // What the reader may do, as the backend computes it (docs/LEDGER_*.md WEB-166, decision D7):
  // never re-derived from the team's visibility or the reader's role.
  const { permissions } = ride
  const canEdit = permissions.canEdit
  const canReadComments = !!permissions.canComment
  const canSeeParticipants = !!permissions.canSeeParticipants
  // What each group card offers is `groupAction(ride, group)`, from `canRegister` — exact on a
  // detail: published, the reader a member, not every group gone. A member already registered moves
  // group from the other cards (« Changer pour », API-171). `ride.full` is deliberately left out: each
  // card says « Complet » for its own group (docs/LEDGER_*.md WEB-167, R6).
  // Who belongs (the join banner, the group action): the reader who may see the participants — a
  // member, or a platform admin moderating.
  const isMember = canSeeParticipants
  // The member's own group heads the list, set apart from the others.
  const isRegisteredInGroup = !!ride.groups?.some((g) => g.id === ride.registeredGroupId)

  // A solo ride whose only group has a route: the group page's single-route map (WEB-79).
  const routeSlugs = rideRouteSlugs(ride)
  const soloRouteSlug = solo && routeSlugs.length === 1 ? routeSlugs[0] : undefined
  // Its Météo mode on that map (WEB-118, WEB-115)
  const oneWindLeg = groupWindLeg(ride, leg)
  // No map at all (no route): the left column takes the full width.
  const hasMap = !!soloRouteSlug || mapItems.length > 0

  // Where the bar leads: the group's address keeps the map's colour mode, `?q`, `?p` and `?vue` fall away.
  const { colorBy } = readUrlFilters(searchParams, {
    schema: mapColorFiltersSchema,
    alias: mapColorFiltersAlias,
  })
  const groupTo = (id: string) => withMapColor(paths.rideGroup(team.slug, ride.slug, id), colorBy)
  // « Tous » at the bare URL is `?vue=tous` for a reader whose group the bare URL shows — and right
  // after leaving, when it is the same address (WEB-310).
  const allTo =
    ride.registeredGroupId || keptHere
      ? allGroupsPath(team.slug, ride.slug)
      : paths.ride(team.slug, ride.slug)
  const groupNotFound = !!groupId && multiple && !shown

  // The group shown — else the reader's — beside the ride's departure when it leaves at a time of
  // its own (WEB-137).
  const departureGroup = shown ?? registeredGroupOf(ride)
  const ownTimeGroup =
    departureGroup && groupLeavesAtOwnTime(departureGroup.startAt, ride.dateTime)
      ? departureGroup
      : null

  // « GPS » in the header (R7, docs/LEDGER_*.md WEB-203). A solo ride's page is its group's page
  // (WEB-79): the group page's rule, as soon as there is a route, whoever reads and even once over
  // (WEB-286). A group chosen in the bar: its own — never another's, with or without a route. On
  // « Tous », the one the reader rides in, the ride neither cancelled nor over: otherwise there is no
  // telling which route to send. A group chosen in the bar has it beside its name (`RideGroupPanel`),
  // the header otherwise.
  const gpsGroup = one ?? ride.groups?.find((g) => groupAction(ride, g) === 'leave')
  const gpsRouteSlug = gpsGroup?.routeSlug
  const gpsGroupTitle = gpsGroup ? groupTitle(gpsGroup.name, t) : undefined
  const gpsButton = gpsGroup && gpsRouteSlug && (
    <GpsMenuButton
      teamSlug={teamSlug!}
      routeSlug={gpsRouteSlug}
      route={groupRoutesBySlug.get(gpsRouteSlug)}
      statuses={gpsGroup.gpsSyncStatuses}
      // Which group's route leaves, on « Tous » (a group's own panel, and a solo ride, say nothing)
      subtitle={
        one
          ? undefined
          : gpsGroup.distance !== undefined
            ? `${gpsGroupTitle} · ${distance(gpsGroup.distance)}`
            : gpsGroupTitle
      }
      size="sm"
    />
  )

  // The group whose layers the one map offers, to everyone who reads the ride (WEB-310): the one
  // chosen in the bar, else the reader's, else the first with a route.
  const withRoute = (g?: RideGroupDto) => (g?.routeSlug ? g : undefined)
  const layerGroupDto = shown
    ? withRoute(shown)
    : (withRoute(ride.groups?.find((g) => g.id === ride.registeredGroupId)) ??
      ride.groups?.find((g) => g.routeSlug))
  const layerRouteSlug = layerGroupDto?.routeSlug
  const layerGroup =
    layerGroupDto && layerRouteSlug
      ? {
          label: groupTitle(layerGroupDto.name, t),
          itemId: routeItemId(layerRouteSlug),
          route: groupRoutesBySlug.get(layerRouteSlug),
          leg: groupWindLeg(
            ride,
            weather.data?.legs.find((l) => l.groupId === layerGroupDto.id)
          ),
          fullscreenPath: (color: RouteMapColorBy) =>
            withMapColor(paths.rideGroupMap(team.slug, ride.slug, layerGroupDto.id), color),
        }
      : undefined
  // « Tous »: a layer asked for goes to that group's address in this mode. A PUSH — « Tous » is the
  // ride's address —, the page where it was.
  const goToLayer = (color: ColorByOption) => {
    if (!layerGroupDto) return
    void navigate(withMapColor(paths.rideGroup(team.slug, ride.slug, layerGroupDto.id), color), {
      state: withKeptScroll(),
    })
  }

  // « Rejoindre » or « Changer pour… » of the group chosen: stuck at the foot of a phone's screen, and
  // only there (WEB-310). « Complet » and the groups with no action stick nothing.
  const stuckAction = !!shown && (groupAction(ride, shown) === 'join' || canSwitchTo(ride, shown))

  const handleJoinGroup = membership.join
  const handleLeaveGroup = membership.leave

  const otherGroup =
    shown && ride.registeredGroupId && ride.registeredGroupId !== shown.id
      ? ride.groups?.find((g) => g.id === ride.registeredGroupId)
      : undefined

  return (
    <Container size="xl" py="xl">
      <Box className={multiple ? 'ride-groups-page' : undefined}>
        {/* Way back to the team: this page is not mounted inside TeamLayout */}
        <TeamContextBanner team={team} />

        <PublicationHeader
          kind="ride"
          publication={ride}
          reportTargetType={ReportTargetType.RIDE}
          statusActions={canEdit ? statusActions : null}
          editPath={paths.rideEdit(teamSlug!, rideSlug!)}
          editMenuItems={
            ride.status !== Status.DRAFT &&
            !ride.deleted && (
              <Menu.Item
                leftSection={<IconTemplate size={16} />}
                onClick={() => setSaveAsTemplate(true)}
              >
                {t('rides.saveAsTemplate.action')}
              </Menu.Item>
            )
          }
          gps={shown ? undefined : gpsButton}
        >
          {/* The departure, a primary piece of information: under the title, before everything the
            organiser wrote (docs/BRANDING.md §7.8, docs/LEDGER_*.md WEB-137). The reader's
            group's time when that group leaves at its own, the first departure under it (WEB-165). */}
          <Stack gap="sm">
            <DepartureBlock
              date={ride.dateTime}
              zone={ride.timezone}
              place={ride.startPlace}
              group={ownTimeGroup}
              placeAction={
                ride.startPlace && (
                  <PlaceNotesInfo
                    teamSlug={team.slug}
                    placeId={ride.startPlace.id}
                    placeName={ride.startPlace.name}
                    enabled={canEdit}
                  />
                )
              }
            />
            {/* The start place is in the departure block; the end place, when there is one, here. */}
            <PlacesLine
              end={ride.endPlace}
              endAction={
                ride.endPlace && (
                  <PlaceNotesInfo
                    teamSlug={team.slug}
                    placeId={ride.endPlace.id}
                    placeName={ride.endPlace.name}
                    enabled={canEdit}
                  />
                )
              }
            />
            <FactsStrip kind="ride" facts={rideFacts(ride)} />
          </Stack>
        </PublicationHeader>

        {saveAsTemplate && (
          <SaveAsTemplateModal
            opened
            teamSlug={teamSlug!}
            rideSlug={ride.slug}
            onClose={() => setSaveAsTemplate(false)}
          />
        )}

        {/* A group the ride no longer has (an old link, after an edit dropped it): all of them, said above the bar */}
        {groupNotFound && (
          <Alert
            color="yellow"
            variant="light"
            mb="md"
            title={t('rides.group.notFound.title')}
            data-testid="group-not-found"
          >
            {t('rides.group.notFound.description')}
          </Alert>
        )}

        {multiple && (
          <>
            <div ref={barAnchor} className="group-bar-anchor" />
            <RideGroupBar
              ride={ride}
              shownId={shown?.id}
              allTo={allTo}
              groupTo={groupTo}
              onGroupUrl={!!groupId}
              trackStrokeOf={trackStrokeOf}
            />
          </>
        )}

        {/* Variant A (docs/LEDGER_*.md WEB-134): the map in a column of its own, sticky on md+, so the
          organiser's free text, however long, never pushes it down. Stacked below md, map first. */}
        <Box
          className={hasMap ? 'detail-layout' : 'detail-layout detail-layout--no-map'}
          mb={{ base: 'md', sm: 'lg' }}
        >
          <Stack className="detail-side" gap="lg">
            {/* The organiser's instructions, only when there are some — under a chosen group's own block,
              which they would push far down a phone (WEB-310) */}
            {!shown && <InstructionsBlock media={ride.media} testId="ride-instructions" />}

            {/* Groups list — or, for a solo ride, its one group in full (WEB-79) */}
            <Box data-testid="ride-groups">
              {one ? (
                <Stack gap="md">
                  <RideGroupPanel
                    group={one}
                    solo={!!solo}
                    action={groupAction(ride, one)}
                    membership={membership}
                    canSwitch={!!shown && canSwitchTo(ride, shown)}
                    joinOnWideOnly={stuckAction}
                    canLeave={
                      solo ? groupAction(ride, one) === 'leave' : canLeaveFromGroupPage(ride, one)
                    }
                    elsewhere={
                      otherGroup
                        ? { name: otherGroup.name, to: groupTo(otherGroup.id), replace: !!groupId }
                        : undefined
                    }
                    // On the map the group's trace is graded, not a coloured one: the bar would match nothing.
                    trackStroke={one.routeSlug ? undefined : trackStrokeOf(one.id)}
                    gps={shown ? gpsButton : undefined}
                    error={groupError?.groupId === one.id ? groupError.message : undefined}
                  />
                  <GroupStats
                    ride={ride}
                    group={one}
                    arrival={leg && hasForecast(leg.status) ? leg.arrivalTime : undefined}
                    routeToCome={routeToCome(
                      ride,
                      one,
                      teamUsesRoutes(ride, teamQuery?.data?.enableRoutes)
                    )}
                  />
                  {shown && <InstructionsBlock media={ride.media} testId="ride-instructions" />}
                  <GroupParticipantsSection
                    key={one.id}
                    teamSlug={teamSlug!}
                    ride={ride}
                    group={one}
                    titleId="ride-participants-title"
                    canSeeParticipants={canSeeParticipants}
                  />
                </Stack>
              ) : (
                <>
                  <Title order={2} size="h4" mb="md">
                    {t('rides.detail.groups.title')}
                  </Title>
                  {ride.groups && ride.groups.length > 0 ? (
                    <Stack gap="sm">
                      {groupsRegisteredFirst(ride.groups, ride.registeredGroupId).map(
                        (group, index) => {
                          return (
                            <Fragment key={group.id}>
                              {index === 1 && isRegisteredInGroup && (
                                <Divider
                                  label={t('rides.detail.groups.others')}
                                  labelPosition="left"
                                  mt="xs"
                                />
                              )}
                              <RideGroupCard
                                group={group}
                                rideTimezone={ride.timezone}
                                rideDateTime={ride.dateTime}
                                showStartTime={someGroupLeavesAtOwnTime(ride.groups, ride.dateTime)}
                                teamSlug={teamSlug!}
                                teamName={ride.team.name}
                                rideSlug={ride.slug}
                                trackStroke={trackStrokeOf(group.id)}
                                weatherLeg={
                                  weather.data && hasForecast(weather.data.status)
                                    ? weather.data.legs.find((leg) => leg.groupId === group.id)
                                    : undefined
                                }
                                action={groupAction(ride, group)}
                                canSwitch={canSwitchTo(ride, group)}
                                canSeeParticipants={canSeeParticipants}
                                routeToCome={routeToCome(
                                  ride,
                                  group,
                                  teamUsesRoutes(ride, teamQuery?.data?.enableRoutes)
                                )}
                                onJoin={() => handleJoinGroup(group.id)}
                                onLeave={() => handleLeaveGroup(group.id)}
                                onSwitch={() => membership.switchTo(group.id)}
                                onHover={hoverGroup}
                                isHighlighted={isGroupLit(group.id)}
                                isLoading={membership.isPending}
                                error={
                                  groupError?.groupId === group.id ? groupError.message : undefined
                                }
                              />
                            </Fragment>
                          )
                        }
                      )}
                    </Stack>
                  ) : (
                    <EmptyState
                      icon={<IconUsersGroup size={48} />}
                      title={t('rides.detail.groups.emptyTitle')}
                      description={t('rides.detail.groups.empty')}
                    />
                  )}
                  {/* Everyone on the ride, under its groups — the solo ride's section, ride-wide. */}
                  {ride.groups && ride.groups.length > 0 && (
                    <Box mt="lg">
                      <GroupParticipantsSection
                        key="all"
                        teamSlug={teamSlug!}
                        ride={ride}
                        titleId="ride-participants-title"
                        canSeeParticipants={canSeeParticipants}
                      />
                    </Box>
                  )}
                </>
              )}
            </Box>
            {/* Weather at the meeting point; each group's route follows the group chosen in the bar (WEB-310).
              A solo ride has its group's « Météo du parcours » instead, full width below. */}
            {!one && (
              <Box
                id={WEATHER_ANCHOR}
                style={{
                  scrollMarginTop:
                    'calc(var(--app-shell-header-height) + var(--group-bar-height, 0px))',
                }}
              >
                <ErrorBoundary variant="inline">
                  <RideWeatherSection
                    ride={ride}
                    weather={weather.data}
                    isLoading={weather.isLoading}
                    isFetching={weather.isFetching}
                    onRetry={() => void weather.refetch()}
                    canEdit={canEdit}
                  />
                </ErrorBoundary>
              </Box>
            )}
          </Stack>

          {/* Map: the right column, sticky (via .detail-map); after the column in the DOM so focus and
            reading follow the visual order, moved first below md by the grid areas */}
          {hasMap && (
            <Box
              // Room under the map: --solo for the colour modes and the surface under it, on a solo
              // ride and on every view of a ride of several groups — « Tous » included, so the height
              // does not change from one view to the next (WEB-310).
              className={[
                'detail-map detail-map--fill',
                (soloRouteSlug || multiple) && 'detail-map--solo',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {soloRouteSlug ? (
                // A solo ride on one route: its group's map, its profile, its Météo mode, and its own
                // fullscreen map in the mode the line is in (WEB-118, WEB-117).
                <RouteMapPanel
                  teamSlug={teamSlug!}
                  routeSlug={soloRouteSlug}
                  route={groupRoutesBySlug.get(soloRouteSlug)}
                  leg={oneWindLeg}
                  attribution={oneWindLeg ? weather.data?.attribution : undefined}
                  timezone={ride.timezone}
                  // The point shared with the « Heure par heure » below, as on a group's page (WEB-117)
                  selectedCheckpoint={weatherFocus.open}
                  onSelectCheckpoint={weatherFocus.selectFromMap}
                  fullscreenPath={(color) =>
                    withMapColor(paths.rideMap(team.slug, ride.slug), color)
                  }
                  heightVariant="sticky"
                />
              ) : (
                // Several groups: one map, the same instance whatever the view (WEB-310)
                <RideOverviewMap
                  items={mapItems}
                  teamSlug={teamSlug!}
                  grouped={!!shown}
                  layerGroup={layerGroup}
                  onLayer={goToLayer}
                  attribution={weather.data?.attribution}
                  timezone={ride.timezone}
                  selectedCheckpoint={weatherFocus.open}
                  onSelectCheckpoint={weatherFocus.selectFromMap}
                  forecasts={mapWinds}
                  highlightedItemId={litItemId}
                  onItemHover={setHighlightedItemId}
                  selectedItemId={selectedItemId}
                  onItemSelect={chooseItem}
                />
              )}
            </Box>
          )}
        </Box>

        {/* The groups' weather side by side: full width under the column and the map, the column (440 px
          beside a map) is too narrow for the table's six columns (WEB-310). */}
        {!one && (
          <Box mb="lg">
            <ErrorBoundary variant="inline">
              <GroupWeatherTable
                ride={ride}
                weather={weather.data}
                groupTo={groupTo}
                trackStrokeOf={trackStrokeOf}
              />
            </ErrorBoundary>
          </Box>
        )}

        {/* A solo ride's page is its group's (WEB-79): its whole route weather, full width under the
          column and the map — its timeline needs the room —, before the comments. No « Météo au
          départ » then: the verdicts already give the departure. */}
        {one && (
          <Box
            id={WEATHER_ANCHOR}
            mb="lg"
            style={{
              scrollMarginTop:
                'calc(var(--app-shell-header-height) + var(--group-bar-height, 0px))',
            }}
          >
            <ErrorBoundary variant="inline">
              <GroupWeatherSection
                ride={ride}
                weather={weather.data}
                leg={leg}
                isLoading={weather.isLoading}
                isFetching={weather.isFetching}
                onRetry={() => void weather.refetch()}
                canEdit={canEdit}
                selection={weatherFocus.selection}
                onSelectionChange={weatherFocus.selectFromTable}
              />
            </ErrorBoundary>
          </Box>
        )}

        <Box mb="lg">
          <AccessAlerts
            kind="ride"
            teamSlug={teamSlug!}
            isAuthenticated={isAuthenticated}
            isMember={isMember}
            teamAccessible={team.accessible}
          />
        </Box>

        {/* Comments Section - only visible to team members */}
        {canReadComments && (
          <Box mt="lg">
            <CommentSection
              teamSlug={teamSlug!}
              teamName={team.name}
              entityType="rides"
              entitySlug={rideSlug!}
              isOrganizer={canEdit}
            />
          </Box>
        )}

        {statusActions.dialogs}

        {/* Last in the page, so that it never covers its end; a phone only (`.group-join-bar`) */}
        {shown && stuckAction && (
          <div className="group-join-bar" data-testid="group-join-bar">
            <GroupJoinActions
              action={groupAction(ride, shown)}
              group={shown}
              membership={membership}
              canSwitch={canSwitchTo(ride, shown)}
              fullWidth
            />
          </div>
        )}
      </Box>
    </Container>
  )
}
