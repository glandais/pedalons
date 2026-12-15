import { useState, useMemo } from 'react'
import { useParams, Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { paths } from '../../config/paths'
import { Box, Button, Container, Stack, Title, Text } from '@mantine/core'
import { soloTripRoute, useTripDetailData } from './tripDetailData'
import { ReportTargetType } from '@/api/dto'
import { useAuth } from '../../hooks/useAuth'
import { QueryStateBoundary } from '../../components/common/QueryStateBoundary'
import { DetailPageSkeleton } from '../../components/common/DetailPageSkeleton'
import { TripStageCard } from '../../components/trip/TripStageCard'
import { multiTrackStroke, useMapPalette } from '@/lib/mapPalette'
import { routeIndexById } from '@/lib/routeColors'
import { TeamContextBanner } from '../../components/team/TeamContextBanner'

import { GpsMenuButton } from '../../components/route/GpsMenuButton'
import type { MapRouteItem } from '../../components/route/RoutesMapView'
import { formatPublicationSpan } from '../../utils/publicationTiming'
import { useEffectiveTimezone } from '../../utils/dateFormat'
import { DepartureBlock } from '../../components/common/DepartureBlock'
import { CommentSection } from '../../components/comment'
import { useScrollToAnchor } from '../../hooks/useScrollToAnchor'
import {
  CHILD_WEATHER_ANCHOR,
  WEATHER_ANCHOR_SETTLE_MS,
  useWeatherFocus,
} from '@/components/publication/useWeatherFocus'
import { useCanonicalPath } from '../../hooks/useCanonicalPath'
import { TripOverviewMap } from '@/components/trip/TripOverviewMap'
import { RouteMapPanel } from '@/components/route/RouteMapPanel'
import { withMapColor } from '@/hooks/filters/mapColorFilters'
import { ErrorBoundary } from '@/components/common/ErrorBoundary'
import { RouteWeatherSection } from '@/components/weather/RouteWeatherSection'
import { soloTripWindLeg, tripOffersWind } from '@/lib/tripWeatherOnMap'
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
  const { teamSlug, tripSlug } = useParams<{ teamSlug: string; tripSlug: string }>()
  const { isAuthenticated, user } = useAuth()
  // The hovered stage, and the one chosen by a click on its trace — lit on the map and on its card
  // until a card's hover replaces it, as on a ride (docs/LEDGER_*.md WEB-155).
  const [highlightedStageId, setHighlightedStageId] = useState<string | null>(null)
  const [selectedStageId, setSelectedStageId] = useState<string | null>(null)
  const litStageId = highlightedStageId ?? selectedStageId
  const chooseStage = (stageId: string) => {
    setSelectedStageId(stageId)
    setHighlightedStageId(null)
  }
  const hoverStage = (stageId: string | null) => {
    setHighlightedStageId(stageId)
    if (stageId) setSelectedStageId(null)
  }
  const {
    team: teamQuery,
    trip: tripQuery,
    weather: weatherQuery,
    routesBySlug,
  } = useTripDetailData(teamSlug, tripSlug)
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

  useCanonicalPath(team && trip ? paths.trip(team.slug, trip.slug) : undefined)

  // Stable reference so hovering a stage (which re-renders this page) doesn't re-trigger the
  // map's route-loading effect — that would refetch every route and refit the map on each hover.
  const mapItems: MapRouteItem[] = useMemo(() => {
    if (!trip) return []
    if (trip.routeSlug) {
      return [{ id: trip.id, name: trip.name, routeSlug: trip.routeSlug }]
    }
    return (trip.stages ?? []).map((stage) => ({
      id: stage.id,
      name: stage.name,
      routeSlug: stage.route?.slug,
    }))
  }, [trip])

  // The stroke of each stage's trace on the map, by stage id: the map's own rule (R10), in the
  // palette of the basemap on screen.
  const palette = useMapPalette()
  const stageStrokes = useMemo(() => {
    const strokes = new Map<string, ReturnType<typeof multiTrackStroke>>()
    for (const [id, index] of routeIndexById(mapItems)) {
      strokes.set(id, multiTrackStroke(palette, index))
    }
    return strokes
  }, [mapItems, palette])

  // One leg in all: the trip's only stage, or the trip's own route without stages.
  const stageCount = trip?.stages?.length ?? 0
  const onlyStage = stageCount === 1 ? trip?.stages[0] : undefined
  const singleLeg =
    stageCount <= 1 && weatherQuery.data?.stages.length === 1
      ? weatherQuery.data.stages[0]
      : undefined
  // A trip of one stage with a route, or riding its own route without stages, is drawn as a solo
  // ride is (WEB-79): the lone route's map, its profile and layers, its own fullscreen map.
  const solo = soloTripRoute(trip)
  // The map and its « Heure par heure » share their point (WEB-117).
  const weatherFocus = useWeatherFocus(onlyStage?.id ?? trip?.id, singleLeg?.leg)

  // `#meteo`: a trip of one stage (or none) unrolls its weather below the map; the link to it
  // (a card, the app) lands once the trip is read and the weather no longer loads (WEB-325).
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
  // that has left (RIDE_PAST). Leaving stays open.
  // `canRegister` is exact on a detail: a member, the trip published and not finished.
  const canJoinTrip = !!permissions.canRegister && !hasJoined
  // Its Météo mode on that map, by the stage's own rule (WEB-118)
  const soloWindLeg = solo ? soloTripWindLeg(trip, weatherQuery.data) : undefined

  return (
    <Container size="xl" py="xl">
      {/* Way back to the team: this page is not mounted inside TeamLayout */}
      <TeamContextBanner team={team} />

      <PublicationHeader
        kind="trip"
        publication={trip}
        reportTargetType={ReportTargetType.TRIP}
        statusActions={canEdit ? statusActions : null}
        editPath={paths.tripEdit(teamSlug!, tripSlug!)}
        error={membership.error}
        // The trip's own route, when it has no stages to carry one each (D6, docs/LEDGER_*.md
        // WEB-206): with stages, every stage card keeps its GPS. No stage page to find it on: for
        // whoever reads, joined or not, even once over or cancelled, as a solo ride (WEB-286).
        gps={
          trip.routeSlug && !trip.stages?.length ? (
            <GpsMenuButton teamSlug={teamSlug!} routeSlug={trip.routeSlug} size="sm" />
          ) : undefined
        }
        primary={
          <>
            {canJoinTrip && (
              <Button onClick={membership.join} disabled={membership.isPending}>
                {t('trips.detail.actions.join')}
              </Button>
            )}
            {hasJoined && (
              <Button variant="outline" onClick={membership.leave} disabled={membership.isPending}>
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

      {/* Variant A (docs/LEDGER_*.md WEB-134), the ride page's (WEB-155): the instructions, the
          stages and who takes part in the side column, the map sticky beside it on md+, filling
          the visible height; stacked below md, map first. */}
      <Box
        className={
          solo || mapItems.length > 0 ? 'detail-layout' : 'detail-layout detail-layout--no-map'
        }
        mb={{ base: 'md', sm: 'lg' }}
      >
        <Stack className="detail-side" gap="lg">
          <InstructionsBlock media={trip.media} testId="trip-instructions" />

          <Box data-testid="trip-stages">
            <Title order={2} size="h4" mb="md">
              {t('trips.detail.stages.title')}
            </Title>
            {trip.stages && trip.stages.length > 0 ? (
              <Stack gap="sm">
                {trip.stages.map((stage, index) => (
                  <TripStageCard
                    key={stage.id}
                    stage={stage}
                    index={index}
                    teamSlug={teamSlug!}
                    tripSlug={trip.slug}
                    onHover={solo ? undefined : hoverStage}
                    isHighlighted={!solo && litStageId === stage.id}
                    weather={weatherQuery.data?.stages.find((w) => w.stageId === stage.id)?.summary}
                    // A lone route's map is graded, not coloured: the bar would match nothing (WEB-324).
                    trackStroke={solo ? undefined : stageStrokes.get(stage.id)}
                  />
                ))}
              </Stack>
            ) : (
              <Text c="dimmed">{t('trips.detail.stages.empty')}</Text>
            )}
          </Box>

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
        </Stack>

        {/* With a forecast, its Météo mode: every stage by its own wind (WEB-118). Its
            switch sits under the map: the --switch height keeps room for it. */}
        {solo ? (
          // A lone route: its map, its profile, its Météo mode, and its own fullscreen map in the
          // mode the line is in — the stage's, or the trip's when it has no stage (WEB-324).
          <Box className="detail-map detail-map--fill detail-map--solo">
            <RouteMapPanel
              teamSlug={teamSlug!}
              routeSlug={solo.routeSlug}
              route={routesBySlug.get(solo.routeSlug)}
              leg={soloWindLeg}
              attribution={soloWindLeg ? weatherQuery.data?.attribution : undefined}
              timezone={solo.stage?.timezone ?? trip.timezone}
              subject="stage"
              // The point shared with the « Heure par heure » below (WEB-117)
              selectedCheckpoint={weatherFocus.open}
              onSelectCheckpoint={weatherFocus.selectFromMap}
              fullscreenPath={(color) =>
                withMapColor(
                  solo.stage
                    ? paths.stageMap(team.slug, trip.slug, solo.stage.slug)
                    : paths.tripMap(team.slug, trip.slug),
                  color
                )
              }
              heightVariant="sticky"
            />
          </Box>
        ) : (
          mapItems.length > 0 && (
            <Box className="detail-map detail-map--fill detail-map--switch">
              <TripOverviewMap
                trip={trip}
                items={mapItems}
                teamSlug={teamSlug!}
                weather={weatherQuery.data}
                highlightedItemId={litStageId}
                onItemHover={setHighlightedStageId}
                selectedItemId={selectedStageId}
                onItemSelect={chooseStage}
              />
            </Box>
          )
        )}
      </Box>

      {/* A trip of one stage — or of none, riding its own route — unrolls that leg's whole weather
          here, full width before the comments, as a solo ride does its group's (WEB-155). Its
          stage page keeps the same section. */}
      {singleLeg && (
        <Box
          id={CHILD_WEATHER_ANCHOR}
          mb="lg"
          style={{ scrollMarginTop: 'var(--app-shell-header-height)' }}
        >
          <ErrorBoundary variant="inline">
            <RouteWeatherSection
              subject="stage"
              offered={tripOffersWind(trip)}
              status={singleLeg.leg.status}
              availableFrom={singleLeg.leg.availableFrom}
              attribution={weatherQuery.data?.attribution}
              fetchedAt={singleLeg.leg.fetchedAt}
              departure={singleLeg.departure}
              departureTime={onlyStage?.dateTime ?? trip.dateTime}
              leg={singleLeg.leg}
              timezone={onlyStage?.timezone ?? trip.timezone}
              isLoading={weatherQuery.isLoading}
              isFetching={weatherQuery.isFetching}
              onRetry={() => void weatherQuery.refetch()}
              canEdit={canEdit}
              selection={weatherFocus.selection}
              onSelectionChange={weatherFocus.selectFromTable}
              titleId="trip-weather-title"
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

      {/* Comments Section - only visible to team members */}
      {canReadComments && (
        <Box mt="lg">
          <CommentSection
            teamSlug={teamSlug!}
            teamName={team.name}
            entityType="trips"
            entitySlug={tripSlug!}
            isOrganizer={canEdit}
          />
        </Box>
      )}

      {statusActions.dialogs}
    </Container>
  )
}
