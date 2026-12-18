import { useMemo, useRef } from 'react'
import { useNavigate, useParams, useSearchParams, Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { paths } from '../../config/paths'
import { Alert, Badge, Box, Button, Container, Stack, Title, Text } from '@mantine/core'
import { soloTripRoute, useTripDetailData } from './tripDetailData'
import { ReportTargetType, Status, type TripStageDto } from '@/api/dto'
import { useAuth } from '../../hooks/useAuth'
import { QueryStateBoundary } from '../../components/common/QueryStateBoundary'
import { DetailPageSkeleton } from '../../components/common/DetailPageSkeleton'
import { TripStageCard } from '../../components/trip/TripStageCard'
import { multiTrackStroke, useMapPalette } from '@/lib/mapPalette'
import { TeamContextBanner } from '../../components/team/TeamContextBanner'

import { GpsMenuButton } from '../../components/route/GpsMenuButton'
import { formatPublicationSpan } from '../../utils/publicationTiming'
import { useEffectiveTimezone } from '../../utils/dateFormat'
import { DepartureBlock } from '../../components/common/DepartureBlock'
import { PlaceNotesInfo } from '@/components/common/PlaceNotesInfo'
import { TripStageBar } from '@/components/trip/TripStageBar'
import { TRIP_COMMENTS_ANCHOR, TripThreadLinks } from '@/components/trip/TripThreadLinks'
import { ChildPanel } from '@/components/publication/ChildPanel'
import { PlacesLine } from '@/components/publication/PlacesLine'
import { useClimbView } from '@/hooks/useClimbView'
import { ClimbDetail } from '@/components/route/climbs/ClimbDetail'
import { ClimbList } from '@/components/route/climbs/ClimbList'
import { ClimbPanel, PUBLICATION_COLUMN_WIDE } from '@/components/route/climbs/ClimbPanel'
import { StatsCard } from '@/components/publication/StatsCard'
import { CHILD_VIEW_SCROLL_MARGIN, useChildView } from '@/components/publication/useChildView'
import { hasForecast } from '@/components/weather/weatherDisplay'
import { CommentSection } from '../../components/comment'
import { useScrollToAnchor } from '../../hooks/useScrollToAnchor'
import {
  CHILD_WEATHER_ANCHOR,
  WEATHER_ANCHOR_SETTLE_MS,
  useWeatherFocus,
} from '@/components/publication/useWeatherFocus'
import { tripMapStages } from './tripMapStages'
import { tripLayerStage } from './tripLayerStage'
import { useTraceHighlight } from '@/components/publication/useTraceHighlight'
import { useCanonicalPath } from '../../hooks/useCanonicalPath'
import { TripOverviewMap } from '@/components/trip/TripOverviewMap'
import { withKeptScroll } from '@/lib/reveal'
import type { ColorByOption } from '@/components/route/ColorByControl'
import type { RouteMapColorBy } from '@/components/route/RouteMapPanel'
import { RouteMapPanel } from '@/components/route/RouteMapPanel'
import {
  mapColorFiltersAlias,
  mapColorFiltersSchema,
  withMapColor,
} from '@/hooks/filters/mapColorFilters'
import { readUrlFilters } from '@/hooks/useUrlFilters'
import { ErrorBoundary } from '@/components/common/ErrorBoundary'
import { RouteWeatherSection } from '@/components/weather/RouteWeatherSection'
import { StageClimbsOverview } from '@/components/publication/StageClimbsOverview'
import { StageWeatherTable } from '@/components/weather/StageWeatherTable'
import { soloTripWindLeg, stageWindLeg, tripOffersWind } from '@/lib/tripWeatherOnMap'
import { useTripMembership } from '@/hooks/useTripMembership'
import { AccessAlerts } from '@/components/publication/AccessAlerts'
import { InstructionsBlock } from '@/components/publication/InstructionsBlock'
import { ParticipantsSection } from '@/components/publication/ParticipantsSection'
import { FactsStrip } from '@/components/publication/FactsStrip'
import { PublicationHeader } from '@/components/publication/PublicationHeader'
import { tripFacts } from '@/components/publication/publicationFacts'
import { usePublicationStatusActions } from '@/components/publication/usePublicationStatusActions'

export function TripDetailPage() {
  const { t, i18n } = useTranslation()
  // The fallback zone of the span for a trip whose zone this browser lacks (API-60).
  const { timezone: readerZone } = useEffectiveTimezone()
  const { teamSlug, tripSlug, stageSlug } = useParams<{
    teamSlug: string
    tripSlug: string
    stageSlug?: string
  }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { isAuthenticated, user } = useAuth()
  const {
    team: teamQuery,
    trip: tripQuery,
    weather: weatherQuery,
    routesBySlug,
    stageRoute,
  } = useTripDetailData(teamSlug, tripSlug, stageSlug)
  const { data: trip, isLoading: isLoadingTrip, error, refetch } = tripQuery
  // The page draws as soon as the trip is read, from its embedded team summary (docs/LEDGER_*.md
  // WEB-166, WEB-326). The team itself is read only when the trip read fails: a team that switched
  // trips or routes off refuses the trip, and the member goes back to the team (WEB-230).
  const { data: fullTeam, isLoading: isLoadingTeam } = teamQuery
  const team = trip?.team

  const statusActions = usePublicationStatusActions(
    teamSlug!,
    'trip',
    trip ? { kind: 'trip', dto: trip } : null
  )
  const membership = useTripMembership(teamSlug!, tripSlug!)

  // The stage shown (`undefined` is « Tous »): the address's, never a reader's — one joins a trip,
  // not a stage, so there is no arrival rule and no `keep()`; a lone stage too, at its own address
  // (docs/LEDGER_*.md WEB-329, WEB-310).
  const view = useChildView({
    parentKey: tripSlug,
    children: trip?.stages,
    bareUrl: !stageSlug,
    fromAddress: stageSlug ? trip?.stages?.find((s) => s.slug === stageSlug) : undefined,
  })
  const shownStage = view.shown
  // The hovered stage, and the one chosen by a click on its trace — lit on the map and on its card
  // until a card's hover replaces it, as on a ride; the hover goes with the view (WEB-155, WEB-328).
  const highlight = useTraceHighlight((id) => itemIdByChildId.get(id), shownStage?.id)

  useCanonicalPath(
    team && trip
      ? stageSlug
        ? paths.stage(team.slug, trip.slug, stageSlug)
        : paths.trip(team.slug, trip.slug)
      : undefined
  )

  // One layer per stage that has a route (the trip's own route only without stages, WEB-329); a
  // stable reference so hovering a stage (which re-renders this page) doesn't re-trigger the map's
  // route-loading effect — that would refetch every route and refit the map on each hover.
  const {
    items: mapItems,
    itemIdByChildId,
    indexByChildId: trackIndexes,
  } = useMemo(() => tripMapStages(trip), [trip])
  // The stroke of each stage's trace on the map: the map's own rule (R10), in the palette of the
  // basemap on screen.
  const palette = useMapPalette()
  const trackStrokeOf = (stageId: string) => {
    const index = trackIndexes.get(stageId)
    return index === undefined ? undefined : multiTrackStroke(palette, index)
  }

  // One leg in all: the trip's only stage, or the trip's own route without stages.
  const stageCount = trip?.stages?.length ?? 0
  const onlyStage = stageCount === 1 ? trip?.stages[0] : undefined
  const singleLeg =
    stageCount <= 1 && weatherQuery.data?.stages.length === 1
      ? weatherQuery.data.stages[0]
      : undefined
  // The bare address of such a trip unrolls that leg's weather, read or not: a failed read says so and
  // offers a retry, as a solo ride and the stage's own address do (docs/LEDGER_*.md WEB-343).
  const ownsWeather = stageCount === 1 || (stageCount === 0 && (!!trip?.routeSlug || !!singleLeg))
  // A trip of one stage with a route, or riding its own route without stages, is drawn as a solo
  // ride is (WEB-79): the lone route's map, its profile and layers, its own fullscreen map.
  const solo = soloTripRoute(trip)
  // The map and its « Heure par heure » share their point (WEB-117).
  const stageWeather = shownStage
    ? weatherQuery.data?.stages.find((w) => w.stageId === shownStage.id)
    : undefined
  const leg = shownStage ? stageWeather?.leg : singleLeg?.leg
  const weatherFocus = useWeatherFocus(shownStage?.id ?? onlyStage?.id ?? trip?.id, leg)

  // The climbs of the route in view (WEB-340): the stage's, else a lone route's. A stage is shown by
  // its address only, so the link needs no rewriting. The bulk read first, which the map draws the
  // halos, badges and zoom from: the numbers and the geometry must come from the same read (the
  // stage's own read, re-read by the change channel, may be ahead of it for a moment).
  const climbRoute = shownStage
    ? shownStage.route?.slug
      ? (routesBySlug.get(shownStage.route.slug) ?? stageRoute.data)
      : undefined
    : solo
      ? routesBySlug.get(solo.routeSlug)
      : undefined
  const mapBoxRef = useRef<HTMLDivElement>(null)
  const sideRef = useRef<HTMLDivElement>(null)
  const climbs = useClimbView({
    tracks: climbRoute?.tracks,
    distance: climbRoute?.distance,
    wideQuery: PUBLICATION_COLUMN_WIDE,
    mapBoxRef,
    sideRef,
  })

  // `#meteo`: a stage's view, and a trip of one stage (or none), unroll their weather below the map;
  // the link to it (a card, the app, `…/etapes/{slug}#meteo`) lands once the trip is read and the
  // weather no longer loads. « Tous » of several stages has no anchor: its table is hidden on a
  // phone, so the table's rows lead to the stage's (WEB-325, WEB-329). A row carries no hash: it
  // reaches the stage's `#meteo` through `useChildView` (`state.scrollTo`), not through this hook.
  useScrollToAnchor(CHILD_WEATHER_ANCHOR, !!trip && !!team && !weatherQuery.isLoading, {
    settleMs: WEATHER_ANCHOR_SETTLE_MS,
  })

  if (fullTeam && (!fullTeam.enableTrips || !fullTeam.enableRoutes)) {
    return <Navigate to={paths.team(teamSlug!)} replace />
  }

  if (isLoadingTrip || (!!error && isLoadingTeam) || error || !trip || !team) {
    return (
      <Container size="xl" py="xl">
        <QueryStateBoundary
          replacesPage
          isLoading={isLoadingTrip || (!!error && isLoadingTeam)}
          isError={!!error}
          error={error}
          isNotFound={!trip}
          onRetry={() => void refetch()}
          skeleton={<DetailPageSkeleton />}
          notFound={{
            title: t('trips.detail.notFound.title'),
            message: t('trips.detail.notFound.message'),
            backTo: paths.team(teamSlug!),
            backLabel: t('trips.detail.notFound.backToTrips'),
          }}
        >
          {null}
        </QueryStateBoundary>
      </Container>
    )
  }

  // The backend's answers for this trip (docs/LEDGER_*.md WEB-166, decision D7).
  const { permissions } = trip
  const canEdit = permissions.canEdit
  const canReadComments = !!permissions.canComment
  const isMember = !!permissions.canSeeParticipants
  // Told by the server: `participants` is only a preview of the first few (ledger API-12).
  const hasJoined = !!user && trip.registered
  // Not once it is over: the server refuses it (TRIP_FINISHED, docs/LEDGER_*.md API-161), as a ride
  // that has left (RIDE_PAST). Leaving stays open, but for a cancelled trip: the server refuses it
  // (docs/LEDGER_*.md WEB-323), as a ride's.
  // `canRegister` is exact on a detail: a member, the trip published and not finished.
  const canJoinTrip = !!permissions.canRegister && !hasJoined
  const canLeaveTrip = hasJoined && trip.status !== Status.CANCELLED
  // The stage's bar and its addresses: the map's colour mode is kept, `?q`, `?p` fall away.
  const { colorBy } = readUrlFilters(searchParams, {
    schema: mapColorFiltersSchema,
    alias: mapColorFiltersAlias,
  })
  const stageTo = (s: TripStageDto) =>
    withMapColor(paths.stage(team.slug, trip.slug, s.slug), colorBy)
  const allTo = paths.trip(team.slug, trip.slug)
  // A stage the trip no longer has (an old link, after an edit dropped it): all of them, said above the bar
  const stageNotFound = !!stageSlug && !shownStage
  const stages = trip.stages ?? []
  const stageRouteSlug = shownStage?.route?.slug
  // A trip of several stages draws one map whatever the view (WEB-310, WEB-329); a lone route (no
  // stage, or one) keeps the solo ride's map (WEB-324). Its Météo mode by the stage's own rule
  // (WEB-118).
  const lone = view.multiple
    ? undefined
    : shownStage
      ? stageRouteSlug
        ? {
            routeSlug: stageRouteSlug,
            stage: shownStage,
            route: stageRoute.data ?? routesBySlug.get(stageRouteSlug),
            leg: stageWindLeg(trip, weatherQuery.data, shownStage.id),
          }
        : undefined
      : solo
        ? {
            routeSlug: solo.routeSlug,
            stage: solo.stage,
            route: routesBySlug.get(solo.routeSlug),
            leg: soloTripWindLeg(trip, weatherQuery.data),
          }
        : undefined
  // The stage whose layers the one map offers on « Tous » (WEB-329): today's, else the first with a route.
  const layerStageDto = tripLayerStage(trip, shownStage)
  const layerRouteSlug = layerStageDto?.route?.slug
  const layerStage =
    layerStageDto && layerRouteSlug
      ? {
          label: layerStageDto.name,
          itemId: layerStageDto.id,
          // The stage shown: its own read, which the change channel reads again (WEB-329), the bulk meanwhile
          route: (shownStage ? stageRoute.data : undefined) ?? routesBySlug.get(layerRouteSlug),
          leg: stageWindLeg(trip, weatherQuery.data, layerStageDto.id),
          fullscreenPath: (color: RouteMapColorBy) =>
            withMapColor(paths.stageMap(team.slug, trip.slug, layerStageDto.slug), color),
        }
      : undefined
  // « Tous »: a layer asked for opens that stage in this mode. A PUSH — « Tous » is the trip's address.
  const goToLayer = (color: ColorByOption) => {
    if (!layerStageDto) return
    void navigate(withMapColor(paths.stage(team.slug, trip.slug, layerStageDto.slug), color), {
      state: withKeptScroll(),
    })
  }
  const overview = view.multiple && mapItems.length > 0
  const hasMap = !!lone || overview

  // The thread on screen: the stage's own in its view, the trip's on « Tous » (WEB-329).
  const thread = shownStage
    ? {
        entityType: 'stages' as const,
        entitySlug: shownStage.slug,
        canRead: !!shownStage.permissions.canComment,
        isOrganizer: shownStage.permissions.canEdit,
      }
    : {
        entityType: 'trips' as const,
        entitySlug: tripSlug!,
        canRead: canReadComments,
        isOrganizer: canEdit,
      }
  // The weather section's props: the stage's, or the trip's only leg (WEB-155).
  const weatherBlock = shownStage
    ? {
        // A stage the forecast no longer lists draws nothing (API-76)
        offered: tripOffersWind(trip) && !(weatherQuery.data && !stageWeather),
        leg,
        departure: stageWeather?.departure,
        departureTime: shownStage.dateTime,
        timezone: shownStage.timezone,
        canEdit: shownStage.permissions.canEdit,
        titleId: 'stage-weather-title',
      }
    : {
        // Read, and no leg in it (a draft): nothing to draw, as for a stage
        offered: tripOffersWind(trip) && !(weatherQuery.data && !singleLeg),
        leg,
        departure: singleLeg?.departure,
        departureTime: onlyStage?.dateTime ?? trip.dateTime,
        timezone: onlyStage?.timezone ?? trip.timezone,
        canEdit,
        titleId: 'trip-weather-title',
      }

  return (
    <Container size="xl" py="xl">
      <Box className={view.multiple ? 'trip-stages-page' : undefined}>
        {/* Way back to the team: this page is not mounted inside TeamLayout */}
        <TeamContextBanner team={team} />

        <PublicationHeader
          kind="trip"
          publication={trip}
          reportTargetType={ReportTargetType.TRIP}
          statusActions={canEdit ? statusActions : null}
          editPath={paths.tripEdit(teamSlug!, tripSlug!)}
          error={membership.error}
          // The route a lone trip is drawn on, at its bare address: the trip's own route without
          // stages (D6, docs/LEDGER_*.md WEB-206), or its only stage's (the stage cards carry no
          // « GPS » any more, WEB-329) — for whoever reads, joined or not, even once over or
          // cancelled, as a solo ride (WEB-286). A stage's view has it beside its name.
          gps={
            !shownStage && solo ? (
              <GpsMenuButton
                teamSlug={teamSlug!}
                routeSlug={solo.routeSlug}
                route={routesBySlug.get(solo.routeSlug)}
                size="sm"
              />
            ) : undefined
          }
          primary={
            <>
              {canJoinTrip && (
                <Button onClick={membership.join} disabled={membership.isPending}>
                  {t('trips.detail.actions.join')}
                </Button>
              )}
              {canLeaveTrip && (
                <Button
                  variant="outline"
                  onClick={membership.leave}
                  disabled={membership.isPending}
                >
                  {t('trips.detail.actions.leave')}
                </Button>
              )}
            </>
          }
        >
          {/* The departure, under the title, before the description (docs/BRANDING.md §7.8,
            docs/LEDGER_*.md WEB-137): the first stage's day and time, the trip's span, its end. */}
          <Stack gap="sm">
            <DepartureBlock
              date={trip.dateTime}
              zone={trip.timezone}
              tone="teal"
              dayLine={formatPublicationSpan(trip, 'full', i18n.language, t, readerZone)}
            />
            <FactsStrip kind="trip" facts={tripFacts(trip)} />
          </Stack>
        </PublicationHeader>

        {stageNotFound && (
          <Alert
            color="yellow"
            variant="light"
            mb="md"
            title={t('trips.stage.notFound.title')}
            data-testid="stage-not-found"
          >
            {t('trips.stage.notFound.description')}
          </Alert>
        )}

        {view.multiple && (
          <>
            <div ref={view.barAnchor} className="group-bar-anchor" />
            <TripStageBar
              stages={stages}
              shownId={shownStage?.id}
              allTo={allTo}
              stageTo={stageTo}
              onStageUrl={!!stageSlug}
              trackStrokeOf={trackStrokeOf}
            />
          </>
        )}

        {/* Variant A (docs/LEDGER_*.md WEB-134), the ride page's (WEB-155): the instructions, the
          stages and who takes part in the side column, the map sticky beside it on md+, filling
          the visible height; stacked below md, map first. A stage's view swaps the column for
          the stage's (WEB-329). */}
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
            {/* An open climb's detail takes the whole column, on a computer (a sheet on a phone) */}
            <ClimbPanel
              placement="column"
              wideQuery={PUBLICATION_COLUMN_WIDE}
              opened={!!climbs.openRef}
              label={climbs.label}
              focusOnOpen={climbs.fromList}
              onClose={climbs.close}
            >
              {climbs.openRef && climbRoute && (
                <ClimbDetail
                  climb={climbs.openRef}
                  tracks={climbRoute.tracks}
                  onBack={climbs.close}
                />
              )}
            </ClimbPanel>
            {!(climbs.wide && climbs.openRef) && (
              <>
                {shownStage ? (
                  <Box data-testid="trip-stage-view">
                    <Stack gap="md">
                      <ChildPanel
                        testId="stage-panel"
                        title={shownStage.name}
                        eyebrow={
                          view.multiple
                            ? t('trips.stage.position', {
                                index: stages.findIndex((s) => s.id === shownStage.id) + 1,
                                total: stages.length,
                              })
                            : t('trips.stage.label')
                        }
                        badges={
                          trip.registered && (
                            <Badge
                              size="sm"
                              color="primary"
                              variant="light"
                              style={{ flexShrink: 0 }}
                            >
                              {t('trips.stage.joined')}
                            </Badge>
                          )
                        }
                        // « GPS » first, for whoever reads, even once over or cancelled (WEB-286, WEB-327)
                        gps={
                          stageRouteSlug && (
                            <GpsMenuButton
                              teamSlug={team.slug}
                              routeSlug={stageRouteSlug}
                              route={stageRoute.data ?? routesBySlug.get(stageRouteSlug)}
                              size="sm"
                            />
                          )
                        }
                      >
                        <DepartureBlock
                          date={shownStage.dateTime}
                          zone={shownStage.timezone}
                          place={shownStage.startPlace}
                          placeAction={
                            shownStage.startPlace && (
                              <PlaceNotesInfo
                                teamSlug={team.slug}
                                placeId={shownStage.startPlace.id}
                                placeName={shownStage.startPlace.name}
                                enabled={shownStage.permissions.canEdit}
                              />
                            )
                          }
                        />
                        <PlacesLine
                          end={shownStage.endPlace}
                          endAction={
                            shownStage.endPlace && (
                              <PlaceNotesInfo
                                teamSlug={team.slug}
                                placeId={shownStage.endPlace.id}
                                placeName={shownStage.endPlace.name}
                                enabled={shownStage.permissions.canEdit}
                              />
                            )
                          }
                        />
                      </ChildPanel>
                      <StatsCard
                        timezone={shownStage.timezone}
                        averageSpeed={shownStage.averageSpeed}
                        distance={shownStage.route?.distance}
                        elevationGain={shownStage.route?.elevationGain}
                        arrival={leg && hasForecast(leg.status) ? leg.arrivalTime : undefined}
                        testId="stage-stats"
                      />
                      <InstructionsBlock media={shownStage.media} testId="stage-instructions" />
                    </Stack>
                  </Box>
                ) : (
                  <>
                    <InstructionsBlock media={trip.media} testId="trip-instructions" />

                    <Box data-testid="trip-stages">
                      <Title order={2} size="h4" mb="md">
                        {t('trips.detail.stages.title')}
                      </Title>
                      {stages.length > 0 ? (
                        <Stack gap="sm">
                          {stages.map((stage, index) => (
                            <TripStageCard
                              key={stage.id}
                              stage={stage}
                              index={index}
                              teamSlug={teamSlug!}
                              tripSlug={trip.slug}
                              onHover={solo ? undefined : highlight.hoverChild}
                              isHighlighted={!solo && highlight.isChildLit(stage.id)}
                              weather={
                                weatherQuery.data?.stages.find((w) => w.stageId === stage.id)
                                  ?.summary
                              }
                              // A lone route's map is graded, not coloured: the bar would match nothing (WEB-324).
                              trackStroke={solo ? undefined : trackStrokeOf(stage.id)}
                            />
                          ))}
                        </Stack>
                      ) : (
                        <Text c="dimmed">{t('trips.detail.stages.empty')}</Text>
                      )}
                    </Box>
                  </>
                )}

                {/* Everyone who takes part in the trip, in every view: one joins the trip, not a stage */}
                {trip.participantCount > 0 && (
                  <ParticipantsSection
                    source={{
                      kind: 'trip',
                      teamSlug: teamSlug!,
                      tripSlug: trip.slug,
                      teamName: trip.team.name,
                    }}
                    count={trip.participantCount}
                    titleId="trip-participants-title"
                    canSeeParticipants={!!permissions.canSeeParticipants}
                  />
                )}

                {/* The chosen stage's climbs, or a lone route's, under the people (WEB-340) */}
                <ClimbList
                  refs={climbs.refs}
                  open={climbs.open}
                  onOpen={climbs.openFromList}
                  sectionRef={climbs.listRef}
                  scrollMarginTop={CHILD_VIEW_SCROLL_MARGIN}
                />
              </>
            )}
          </Stack>

          {/* One box in every view, `--solo` throughout so the height does not change from one view
            to the next, as on a ride (WEB-310, WEB-329). */}
          {hasMap && (
            <Box ref={mapBoxRef} className="detail-map detail-map--fill detail-map--solo">
              {lone ? (
                // A lone route: its map, its profile, its Météo mode, and its own fullscreen map in
                // the mode the line is in — the stage's, or the trip's when it has no stage (WEB-324).
                <RouteMapPanel
                  teamSlug={teamSlug!}
                  routeSlug={lone.routeSlug}
                  route={lone.route}
                  leg={lone.leg}
                  attribution={lone.leg ? weatherQuery.data?.attribution : undefined}
                  timezone={lone.stage?.timezone ?? trip.timezone}
                  subject="stage"
                  // The point shared with the « Heure par heure » below (WEB-117)
                  selectedCheckpoint={weatherFocus.open}
                  onSelectCheckpoint={weatherFocus.selectFromMap}
                  fullscreenPath={(color) =>
                    withMapColor(
                      lone.stage
                        ? paths.stageMap(team.slug, trip.slug, lone.stage.slug)
                        : paths.tripMap(team.slug, trip.slug),
                      color
                    )
                  }
                  heightVariant="sticky"
                  climbLayer={climbs.layer}
                  focus={climbs.focus}
                />
              ) : (
                <TripOverviewMap
                  trip={trip}
                  items={mapItems}
                  teamSlug={teamSlug!}
                  weather={weatherQuery.data}
                  staged={!!shownStage}
                  layerStage={layerStage}
                  onLayer={goToLayer}
                  timezone={layerStageDto?.timezone ?? trip.timezone}
                  selectedCheckpoint={weatherFocus.open}
                  onSelectCheckpoint={weatherFocus.selectFromMap}
                  highlightedItemId={highlight.litItemId}
                  onItemHover={highlight.hoverItem}
                  selectedItemId={highlight.selectedItemId}
                  onItemSelect={highlight.chooseItem}
                  climbs={shownStage ? { layer: climbs.layer, focus: climbs.focus } : undefined}
                />
              )}
            </Box>
          )}
        </Box>

        {/* « Tous »: the trip's climbs, summed up, on a profile and by stage (WEB-340) */}
        {view.multiple && !shownStage && (
          <Box mb="lg">
            <ErrorBoundary variant="inline">
              <StageClimbsOverview
                stages={stages}
                routesBySlug={routesBySlug}
                stageTo={stageTo}
                trackStrokeOf={trackStrokeOf}
                trackIndexOf={(id) => trackIndexes.get(id)}
              />
            </ErrorBoundary>
          </Box>
        )}

        {/* The stages' weather side by side on « Tous »: full width under the column and the map, the
          column (440 px beside a map) is too narrow for the table's six columns; a row opens its
          stage on its « Météo du parcours ». On a phone the stage cards' lines are enough
          (WEB-329, as a ride's groups, WEB-310). No `#meteo` here: it stays the stage's. */}
        {view.multiple && !shownStage && (
          <Box mb="lg">
            <ErrorBoundary variant="inline">
              <StageWeatherTable
                trip={trip}
                weather={weatherQuery.data}
                stageTo={stageTo}
                trackStrokeOf={trackStrokeOf}
              />
            </ErrorBoundary>
          </Box>
        )}

        {/* A stage's view, and a trip of one stage — or of none, riding its own route, unroll that
          leg's whole weather here, full width before the comments, as a solo ride does its
          group's (WEB-155, WEB-329). */}
        {(shownStage || ownsWeather) && (
          <Box
            id={CHILD_WEATHER_ANCHOR}
            mb="lg"
            style={{ scrollMarginTop: CHILD_VIEW_SCROLL_MARGIN }}
          >
            <ErrorBoundary variant="inline">
              <RouteWeatherSection
                subject="stage"
                offered={weatherBlock.offered}
                status={weatherBlock.leg?.status}
                availableFrom={weatherBlock.leg?.availableFrom}
                attribution={weatherQuery.data?.attribution}
                fetchedAt={weatherBlock.leg?.fetchedAt}
                departure={weatherBlock.departure}
                departureTime={weatherBlock.departureTime}
                leg={weatherBlock.leg}
                timezone={weatherBlock.timezone}
                isLoading={weatherQuery.isLoading}
                isFetching={weatherQuery.isFetching}
                onRetry={() => void weatherQuery.refetch()}
                canEdit={weatherBlock.canEdit}
                selection={weatherFocus.selection}
                onSelectionChange={weatherFocus.selectFromTable}
                titleId={weatherBlock.titleId}
              />
            </ErrorBoundary>
          </Box>
        )}

        <Box mb="lg">
          <AccessAlerts
            kind="trip"
            teamSlug={teamSlug!}
            isAuthenticated={isAuthenticated}
            isMember={isMember}
            teamAccessible={team.accessible}
          />
        </Box>

        {/* The thread on screen — members only, like every thread: the stage's own in its view, apart
          from the trip's, with the way to the other (WEB-329). Keyed so a form never passes from one thread to the other. */}
        {thread.canRead && (
          <Box
            mt="lg"
            id={TRIP_COMMENTS_ANCHOR}
            style={{ scrollMarginTop: CHILD_VIEW_SCROLL_MARGIN }}
          >
            <TripThreadLinks
              shownStage={shownStage}
              stages={stages}
              allTo={allTo}
              stageTo={stageTo}
              tripCount={trip.commentCount}
            />
            <CommentSection
              key={thread.entityType + thread.entitySlug}
              teamSlug={teamSlug!}
              teamName={team.name}
              entityType={thread.entityType}
              entitySlug={thread.entitySlug}
              isOrganizer={thread.isOrganizer}
            />
          </Box>
        )}

        {statusActions.dialogs}
      </Box>
    </Container>
  )
}
