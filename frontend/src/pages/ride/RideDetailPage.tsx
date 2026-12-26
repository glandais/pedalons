import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useNavigationType,
  useParams,
  useSearchParams,
} from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { IconCopy, IconMessage, IconTemplate, IconUsersGroup } from '@tabler/icons-react'
import { Alert, Container, Stack, Title, Box, Divider, Menu } from '@mantine/core'
import {
  allGroupsPath,
  leavesGroupPage,
  showsStories,
  rideRouteSlugs,
  shownGroup,
  useRideDetailData,
  useRideStories,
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
import { ReportTargetType, Status, type RideDto, type RideGroupDto } from '@/api/dto'
import { useAuth } from '../../hooks/useAuth'
import { hasRides } from '@/lib/teamModules'
import { EmptyState } from '../../components/common/EmptyState'
import { QueryStateBoundary } from '../../components/common/QueryStateBoundary'
import { DetailPageSkeleton } from '../../components/common/DetailPageSkeleton'
import { ChooseGroupBar } from '../../components/ride/group/ChooseGroupBar'
import { GroupJoinActions } from '../../components/ride/group/GroupJoinActions'
import { ChildClimbsTable } from '@/components/publication/ChildClimbsTable'
import { GroupWeatherTable } from '@/components/weather/GroupWeatherTable'
import { DraftRideWeather } from '@/components/ride/DraftRideWeather'
import { RideGroupCard } from '../../components/ride/RideGroupCard'
import { TeamContextBanner } from '../../components/team/TeamContextBanner'
import { rideMapRoutes, rideMapWinds, routeItemId } from './rideMapRoutes'

// Lazy load the map component (pulls in map-vendor ~1MB and chart-vendor ~150KB)
import { DepartureBlock } from '../../components/common/DepartureBlock'
import {
  firstDeparture,
  groupLeavesAtOwnTime,
  registeredGroupOf,
  someGroupLeavesAtOwnTime,
} from '@/utils/groupStart'
import { CommentSection } from '../../components/comment'
import { DiscussionButton } from '@/components/messaging/DiscussionButton'
import { RideDiscussion } from '@/components/messaging/RideDiscussion'
import { paths } from '@/config/paths'
import { useRideGroupMembership } from '@/hooks/useRideGroupMembership'
import { ErrorBoundary } from '../../components/common/ErrorBoundary'
import { useCanonicalPath } from '../../hooks/useCanonicalPath'
import { GroupWeatherSection, RideWeatherSection } from '@/components/weather'
import {
  CHILD_WEATHER_ANCHOR,
  useWeatherFocus,
  WEATHER_ANCHOR_SETTLE_MS,
} from '@/components/publication/useWeatherFocus'
import { CHILD_VIEW_SCROLL_MARGIN, useChildView } from '@/components/publication/useChildView'
import { useTraceHighlight } from '@/components/publication/useTraceHighlight'
import { hasForecast } from '@/components/weather/weatherDisplay'
import { RideGroupPanel } from '@/components/ride/RideGroupPanel'
import { RideGroupBar } from '@/components/ride/group/RideGroupBar'
import { readUrlFilters } from '@/hooks/useUrlFilters'
import { GpsMenuButton } from '@/components/route/GpsMenuButton'
import { groupTitle } from '@/utils/groupTitle'
import { useUnits } from '@/hooks/useUnits'
import { RideOverviewMap } from '@/components/ride/RideOverviewMap'
import { GroupParticipantsSection } from '@/components/ride/group/GroupParticipantsSection'
import { RouteMapPanel, type RouteMapColorBy } from '@/components/route/RouteMapPanel'
import { useClimbView } from '@/hooks/useClimbView'
import { withClimb } from '@/hooks/filters/climbFilters'
import { ClimbList } from '@/components/route/climbs/ClimbList'
import { PUBLICATION_COLUMN_WIDE } from '@/components/route/climbs/ClimbPanel'
import { goToLayerOf, useTrackStrokeOf } from '@/components/publication/childViewShared'
import { ClimbColumnPanel } from '@/components/publication/ClimbColumnPanel'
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
import { RideMessageModal } from '@/components/ride/RideMessageModal'
import { RollCallButton } from '@/components/ride/rollcall/RollCallButton'
import { RollCallModal } from '@/components/ride/rollcall/RollCallModal'
import { RollCallPending } from '@/components/ride/rollcall/RollCallPending'
import { useRollCallSync } from '@/components/ride/rollcall/useRollCall'
import { RideStories, type StoryEdit } from '@/components/ride/story/RideStories'
import { RideStoryModal } from '@/components/ride/story/RideStoryModal'
import { peopleToWarn } from '@/utils/rideRemoval'
import { PublicationHeader } from '@/components/publication/PublicationHeader'
import { rideFacts } from '@/components/publication/publicationFacts'
import { usePublicationStatusActions } from '@/components/publication/usePublicationStatusActions'
import { readState } from '@/lib/listQuery'

/** The map fills the visible height beside the column on md+ (`.detail-map--fill`, WEB-134); its
 *  skeleton takes the same height so nothing shifts when the map bundle arrives. */

/**
 * A dialog held above the page's loader and error states, so that a background read that fails, or
 * a ride deleted or renamed meanwhile, never drops it. It goes when the reader leaves (Back, a
 * link), not on a replaced address (the ride's new slug).
 */
function useHeldDialog<T>(): [T | null, (value: T | null) => void] {
  const location = useLocation()
  const navigationType = useNavigationType()
  const [held, setHeld] = useState<{ value: T; at: string } | null>(null)
  if (held && held.at !== location.key) {
    setHeld(navigationType === 'REPLACE' ? { ...held, at: location.key } : null)
  }
  return [held?.value ?? null, (value) => setHeld(value && { value, at: location.key })]
}

/**
 * The ride's page, and the two dialogs held above it: « Après la sortie » (docs/LEDGER_*.md
 * API-347, what is typed, guarded by the dialog itself) and the roll call (API-348).
 */
export function RideDetailPage() {
  const { teamSlug, rideSlug } = useParams<{ teamSlug: string; rideSlug: string }>()
  const [editing, setEditing] = useHeldDialog<StoryEdit>()
  const [calling, setCalling] = useHeldDialog<{ ride: RideDto; group: RideGroupDto }>()

  return (
    <>
      <RideDetailContent
        onEditStory={setEditing}
        onRollCall={(ride, group) => setCalling({ ride, group })}
      />
      {calling && (
        <RollCallModal
          key={calling.group.id}
          teamSlug={teamSlug!}
          rideSlug={rideSlug!}
          ride={calling.ride}
          group={calling.group}
          onClose={() => setCalling(null)}
        />
      )}
      {editing && (
        <RideStoryModal
          teamSlug={teamSlug!}
          rideSlug={rideSlug!}
          group={editing.group}
          story={editing.story}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}

function RideDetailContent({
  onEditStory,
  onRollCall,
}: {
  onEditStory: (edit: StoryEdit) => void
  onRollCall: (ride: RideDto, group: RideGroupDto) => void
}) {
  const { t } = useTranslation()
  const { teamSlug, rideSlug, groupId } = useParams<{
    teamSlug: string
    rideSlug: string
    groupId?: string
  }>()
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { isAuthenticated } = useAuth()
  const { distance } = useUnits()
  const [saveAsTemplate, setSaveAsTemplate] = useState(false)
  const [writing, setWriting] = useState(false)

  // The page never waits for `GET team`: the ride embeds its team's summary, and the reader of a
  // private team's public ride by link does not get the team (docs/LEDGER_*.md WEB-166). The team
  // counts only when the ride is refused: one that switched rides or routes off refuses them all, and
  // the reader goes back to the team (WEB-332).
  const {
    team: teamQuery,
    ride: rideQuery,
    weather,
    routesBySlug: groupRoutesBySlug,
    soloGroup: solo,
    soloLeg,
  } = useRideDetailData(teamSlug, rideSlug)
  const { data: ride, error, refetch } = rideQuery
  const rideRead = readState(rideQuery)
  const stories = useRideStories(teamSlug, rideSlug, ride)
  // Ticks made without a network wait for this page (API-348); the lists themselves are read by
  // the dialog alone.
  const rollCall = useRollCallSync(teamSlug!, rideSlug!, ride?.groups?.map((g) => g.id) ?? [])

  const statusActions = usePublicationStatusActions(
    teamSlug!,
    'ride',
    ride ? { kind: 'ride', dto: ride } : null
  )
  // The group a ride of several shows (`undefined` is « Tous »), and the view kept after an action
  // (docs/LEDGER_*.md WEB-328, WEB-310).
  const bareUrl = !groupId && searchParams.get('vue') !== 'tous'
  const view = useChildView({
    parentKey: rideSlug,
    children: ride?.groups,
    bareUrl,
    fromAddress: shownGroup(ride, groupId, searchParams),
  })
  const shown = view.shown
  const multiple = view.multiple
  // The group drawn in full: a solo ride's, or the one chosen in the bar.
  const one = solo ?? shown
  const leg = solo ? soloLeg : weather.data?.legs.find((l) => !!shown && l.groupId === shown.id)
  // The map and its « Heure par heure » share their point (WEB-117).
  const weatherFocus = useWeatherFocus(one?.id, leg)
  const baseMembership = useRideGroupMembership(teamSlug!, rideSlug!)
  const groupError = baseMembership.error
  // Joining, leaving and switching leave the view where it is: the registration changes at once
  // (optimistic), and the bare URL's view follows it.
  const membership = {
    ...baseMembership,
    join: (id: string) => {
      view.keep()
      baseMembership.join(id)
    },
    leave: (id: string) => {
      view.keep()
      baseMembership.leave(id)
    },
    switchTo: (id: string) => {
      view.keep()
      baseMembership.switchTo(id)
    },
  }

  // One layer per distinct route, not per group: groups on the same route share its trace and its
  // colour, the bar in front of their names. Must be before early returns to maintain hook order.
  const {
    items: mapItems,
    itemIdByChildId: itemIdByGroupId,
    indexByChildId: trackIndexes,
  } = useMemo(() => rideMapRoutes(ride), [ride])
  const trackStrokeOf = useTrackStrokeOf(trackIndexes)
  // The reader's group's wind, said by the profile's tooltip on « Tous » (WEB-178, WEB-310)
  const mapWinds = useMemo(
    () => rideMapWinds(ride, weather.data, itemIdByGroupId),
    [ride, weather.data, itemIdByGroupId]
  )
  // The hovered route and the one chosen by a click on its trace, one map item per distinct route;
  // a group's hover goes with the view (docs/LEDGER_*.md WEB-328, WEB-310).
  const highlight = useTraceHighlight((id) => itemIdByGroupId.get(id), shown?.id)

  const { colorBy } = readUrlFilters(searchParams, {
    schema: mapColorFiltersSchema,
    alias: mapColorFiltersAlias,
  })

  // The climbs of the route in view (WEB-340): the group chosen in the bar, or the solo ride's. None
  // on « Tous », where `?montee` is ignored. On the bare address of a reader whose group it shows,
  // opening a climb goes to that group's address, or the link would mean another group's climb.
  const climbRoute = one?.routeSlug ? groupRoutesBySlug.get(one.routeSlug) : undefined
  const mapBoxRef = useRef<HTMLDivElement>(null)
  const sideRef = useRef<HTMLDivElement>(null)
  const groupsTitleRef = useRef<HTMLHeadingElement>(null)
  const groupCardsRef = useRef<HTMLDivElement>(null)
  const climbs = useClimbView({
    tracks: climbRoute?.tracks,
    distance: climbRoute?.distance,
    wideQuery: PUBLICATION_COLUMN_WIDE,
    mapBoxRef,
    sideRef,
    openAt:
      !groupId && shown
        ? (n) =>
            withClimb(withMapColor(paths.rideGroup(teamSlug!, rideSlug!, shown.id), colorBy), n)
        : undefined,
  })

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

  // `#meteo`: a solo ride's former group link (WEB-79), or a shared one.
  useScrollToAnchor(CHILD_WEATHER_ANCHOR, !!ride && !!team && !weather.isLoading, {
    settleMs: WEATHER_ANCHOR_SETTLE_MS,
  })

  if (teamQuery.data && !hasRides(teamQuery.data)) {
    return <Navigate to={paths.team(teamSlug!)} replace />
  }

  if (rideRead.isLoading || rideRead.isError || !ride || !team) {
    return (
      <Container size="xl" py="xl">
        <QueryStateBoundary
          replacesPage
          isLoading={rideRead.isLoading || (!!error && teamQuery.isLoading)}
          isError={rideRead.isError}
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
  // Undefined until the team is read: neither the discussion nor the comments, rather than one then the other.
  const messaging = teamQuery.data && !!teamQuery.data.messagingEnabled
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
  const groupTo = (id: string) => withMapColor(paths.rideGroup(team.slug, ride.slug, id), colorBy)
  // « Tous » at the bare URL is `?vue=tous` for a reader whose group the bare URL shows — and right
  // after leaving, when it is the same address (WEB-310).
  const allTo =
    ride.registeredGroupId || view.kept
      ? allGroupsPath(team.slug, ride.slug)
      : paths.ride(team.slug, ride.slug)
  const groupNotFound = !!groupId && multiple && !shown

  // The ride's departure is its first group's (WEB-404). The group shown — else the reader's — is
  // named beside it when it leaves later (WEB-137).
  const rideStart = firstDeparture(ride)
  const departureGroup = shown ?? registeredGroupOf(ride)
  const ownTimeGroup =
    departureGroup && groupLeavesAtOwnTime(departureGroup.startAt, rideStart)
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
  const goToLayer = goToLayerOf(navigate, (color) =>
    layerGroupDto
      ? withMapColor(paths.rideGroup(team.slug, ride.slug, layerGroupDto.id), color)
      : undefined
  )

  // « Rejoindre » or « Changer pour… » of the group chosen: stuck at the foot of a phone's screen, and
  // only there (WEB-310). « Complet » and the groups with no action stick nothing.
  const stuckAction = !!shown && (groupAction(ride, shown) === 'join' || canSwitchTo(ride, shown))
  // « Tous », for a reader in no group who may join at least one: the way down to the cards, stuck in
  // the same place (WEB-407). The cards' own rule, so it never promises what they refuse.
  const chooseGroup =
    multiple &&
    !shown &&
    !isRegisteredInGroup &&
    !!ride.groups?.some((g) => groupAction(ride, g) === 'join')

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
              <>
                {/* A published ride with people registered in a group still to leave (NOTIF-33) */}
                {canEdit && peopleToWarn(ride) > 0 && (
                  <Menu.Item
                    leftSection={<IconMessage size={16} />}
                    onClick={() => setWriting(true)}
                  >
                    {t('rides.message.action')}
                  </Menu.Item>
                )}
                {teamQuery.data?.permissions?.canCreateRide && (
                  <Menu.Item
                    component={Link}
                    to={`${paths.rideNew(team.slug)}?from=${encodeURIComponent(ride.slug)}`}
                    leftSection={<IconCopy size={16} />}
                  >
                    {t('rides.redo.action')}
                  </Menu.Item>
                )}
                <Menu.Item
                  leftSection={<IconTemplate size={16} />}
                  onClick={() => setSaveAsTemplate(true)}
                >
                  {t('rides.saveAsTemplate.action')}
                </Menu.Item>
              </>
            )
          }
          gps={shown ? undefined : gpsButton}
        >
          {/* The departure, a primary piece of information: under the title, before everything the
            organiser wrote (docs/BRANDING.md §7.8, docs/LEDGER_*.md WEB-137). The reader's
            group's time when that group leaves at its own, the first departure under it (WEB-165). */}
          <Stack gap="sm">
            <DepartureBlock
              date={rideStart}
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
            {canReadComments && messaging && (
              <DiscussionButton teamSlug={teamSlug!} rideSlug={rideSlug!} shownId={shown?.id} />
            )}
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

        {writing && (
          <RideMessageModal teamSlug={teamSlug!} ride={ride} onClose={() => setWriting(false)} />
        )}

        <RollCallPending
          pending={rollCall.pending}
          inMemory={rollCall.inMemory}
          onSend={rollCall.sendNow}
        />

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
            <div ref={view.barAnchor} className="group-bar-anchor" />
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
          <Stack
            ref={sideRef}
            className="detail-side"
            gap="lg"
            style={{ scrollMarginTop: CHILD_VIEW_SCROLL_MARGIN }}
          >
            <ClimbColumnPanel climbs={climbs} tracks={climbRoute?.tracks} />
            {!(climbs.wide && climbs.openRef) && (
              <>
                {/* After the ride, at the head of the column: the group in view's, or each group's */}
                <ErrorBoundary variant="inline">
                  <RideStories
                    teamSlug={teamSlug!}
                    ride={ride}
                    groupId={one?.id}
                    stories={stories}
                    enabled={showsStories(ride)}
                    onEdit={onEditStory}
                  />
                </ErrorBoundary>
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
                          solo
                            ? groupAction(ride, one) === 'leave'
                            : canLeaveFromGroupPage(ride, one)
                        }
                        elsewhere={
                          otherGroup
                            ? {
                                name: otherGroup.name,
                                to: groupTo(otherGroup.id),
                                replace: !!groupId,
                              }
                            : undefined
                        }
                        gps={shown ? gpsButton : undefined}
                        rollCall={
                          <RollCallButton group={one} onOpen={() => onRollCall(ride, one)} />
                        }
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
                      <ClimbList
                        refs={climbs.refs}
                        open={climbs.open}
                        onOpen={climbs.openFromList}
                        sectionRef={climbs.listRef}
                        scrollMarginTop={CHILD_VIEW_SCROLL_MARGIN}
                      />
                    </Stack>
                  ) : (
                    <>
                      <Title
                        ref={groupsTitleRef}
                        // Takes the focus from « Choisir un groupe » (WEB-407), never from the keyboard
                        tabIndex={-1}
                        order={2}
                        size="h4"
                        mb="md"
                        style={{ scrollMarginTop: CHILD_VIEW_SCROLL_MARGIN, outline: 'none' }}
                      >
                        {t('rides.detail.groups.title')}
                      </Title>
                      {ride.groups && ride.groups.length > 0 ? (
                        <Stack gap="sm" ref={groupCardsRef}>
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
                                    rideDateTime={rideStart}
                                    showStartTime={someGroupLeavesAtOwnTime(ride.groups, rideStart)}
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
                                    onHover={highlight.hoverChild}
                                    isHighlighted={highlight.isChildLit(group.id)}
                                    isLoading={membership.isPending}
                                    error={
                                      groupError?.groupId === group.id
                                        ? groupError.message
                                        : undefined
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
                {/* A draft has no forecast of its own: the form's, at the departure (WEB-371) */}
                {ride.status === Status.DRAFT && canEdit && (
                  <ErrorBoundary variant="inline">
                    <DraftRideWeather
                      ride={ride}
                      teamSlug={teamSlug!}
                      routesBySlug={groupRoutesBySlug}
                    />
                  </ErrorBoundary>
                )}
                {/* Weather at the meeting point; each group's route follows the group chosen in the bar (WEB-310).
              A solo ride has its group's « Météo du parcours » instead, full width below. */}
                {!one && (
                  <Box
                    id={CHILD_WEATHER_ANCHOR}
                    style={{
                      scrollMarginTop: CHILD_VIEW_SCROLL_MARGIN,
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
              </>
            )}
          </Stack>

          {/* Map: the right column, sticky (via .detail-map); after the column in the DOM so focus and
            reading follow the visual order, moved first below md by the grid areas */}
          {hasMap && (
            <Box
              ref={mapBoxRef}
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
                  climbLayer={climbs.layer}
                  focus={climbs.focus}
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
                  highlightedItemId={highlight.litItemId}
                  onItemHover={highlight.hoverItem}
                  selectedItemId={highlight.selectedItemId}
                  onItemSelect={highlight.chooseItem}
                  climbs={shown ? { layer: climbs.layer, focus: climbs.focus } : undefined}
                />
              )}
            </Box>
          )}
        </Box>

        {/* « Tous »: the climbs of each group's route, one column each (docs/LEDGER_*.md WEB-340) */}
        {multiple && !shown && (
          <Box mb="lg">
            <ErrorBoundary variant="inline">
              <ChildClimbsTable
                ride={ride}
                routesBySlug={groupRoutesBySlug}
                teamSlug={team.slug}
                groupTo={groupTo}
                trackStrokeOf={trackStrokeOf}
              />
            </ErrorBoundary>
          </Box>
        )}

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
            id={CHILD_WEATHER_ANCHOR}
            mb="lg"
            style={{
              scrollMarginTop: CHILD_VIEW_SCROLL_MARGIN,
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

        {/* The discussion takes the place of the comments in a team that has messaging (MSG-2); neither
          until the team says which. Members only, both. */}
        {canReadComments && messaging && (
          <Box mt="lg">
            <ErrorBoundary variant="inline">
              <RideDiscussion
                teamSlug={teamSlug!}
                ride={ride}
                shown={shown}
                joinActions={
                  stuckAction && (
                    <GroupJoinActions
                      action={groupAction(ride, shown)}
                      group={shown}
                      membership={membership}
                      canSwitch={canSwitchTo(ride, shown)}
                    />
                  )
                }
              />
            </ErrorBoundary>
          </Box>
        )}
        {canReadComments && messaging === false && (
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
        {chooseGroup && <ChooseGroupBar headingRef={groupsTitleRef} cardsRef={groupCardsRef} />}
      </Box>
    </Container>
  )
}
