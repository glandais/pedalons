package fr.pedalons.service.trip;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.common.exception.BusinessException;
import fr.pedalons.common.exception.ConflictException;
import fr.pedalons.common.exception.ForbiddenException;
import fr.pedalons.domain.common.TeamEntity;
import fr.pedalons.domain.place.Place;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.trip.Trip;
import fr.pedalons.domain.trip.TripParticipation;
import fr.pedalons.domain.trip.TripStage;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.common.EventDateTime;
import fr.pedalons.dto.common.PedalonsPage;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.trips.request.StageRequest;
import fr.pedalons.dto.trips.request.TripRequest;
import fr.pedalons.dto.trips.response.TripDto;
import fr.pedalons.dto.trips.response.TripParticipationDto;
import fr.pedalons.dto.users.response.ParticipantListResponse;
import fr.pedalons.dto.users.response.PublicUserDto;
import fr.pedalons.dto.weather.response.TripWeatherAnswer;
import fr.pedalons.dto.weather.response.TripWeatherDto;
import fr.pedalons.dto.weather.response.WeatherAttributionDto;
import fr.pedalons.enums.ActionType;
import fr.pedalons.enums.EntityType;
import fr.pedalons.enums.ReportTargetType;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.TeamEntityType;
import fr.pedalons.enums.Visibility;
import fr.pedalons.enums.WeatherStatus;
import fr.pedalons.infrastructure.exception.*;
import fr.pedalons.infrastructure.openmeteo.OpenMeteoGateway;
import fr.pedalons.repository.common.BaseRepository;
import fr.pedalons.repository.place.PlaceRepository;
import fr.pedalons.repository.route.RouteRepository;
import fr.pedalons.repository.trip.TripParticipationRepository;
import fr.pedalons.repository.trip.TripRepository;
import fr.pedalons.repository.trip.TripStageRepository;
import fr.pedalons.service.change.ChangeNature;
import fr.pedalons.service.change.ChangeType;
import fr.pedalons.service.change.ContentChange;
import fr.pedalons.service.change.ContentChanges;
import fr.pedalons.service.comment.CommentCountLookup;
import fr.pedalons.service.common.CallerRoles;
import fr.pedalons.service.common.ContentPermissions;
import fr.pedalons.service.common.MemberNamesVisibility;
import fr.pedalons.service.common.ParticipantPreviewLookup;
import fr.pedalons.service.common.ParticipationLookup;
import fr.pedalons.service.common.PublishAtRule;
import fr.pedalons.service.common.RouteVisibilityCompatibility;
import fr.pedalons.service.common.SavedVersion;
import fr.pedalons.service.common.TeamEntityService;
import fr.pedalons.service.gps.sync.GpsSyncLookup;
import fr.pedalons.service.notification.NotificationPublisher;
import fr.pedalons.service.publication.PublicationEndCalculator;
import fr.pedalons.service.route.RouteService;
import fr.pedalons.service.security.annotation.CheckAccess;
import fr.pedalons.service.tag.TagLookup;
import fr.pedalons.service.tag.TagService;
import fr.pedalons.service.thumbnail.ThumbnailService;
import fr.pedalons.service.timezone.EventTimezoneResolver;
import fr.pedalons.service.weather.TripWeatherService;
import fr.pedalons.service.weather.WeatherEtag;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.jspecify.annotations.Nullable;
import tools.jackson.databind.ObjectMapper;

@ApplicationScoped
public class TripService extends TeamEntityService<Trip, TripRepository, TripDto> {

  @Inject TripRepository tripRepository;

  @Inject EventTimezoneResolver eventTimezoneResolver;

  @Inject TripStageRepository tripStageRepository;

  @Inject TripParticipationRepository participationRepository;

  @Inject RouteService routeService;

  @Inject PlaceRepository placeRepository;

  @Inject RouteRepository routeRepository;

  @Inject ThumbnailService thumbnailService;

  @Inject ParticipationLookup participationLookup;

  @Inject ParticipantPreviewLookup participantPreviewLookup;

  @Inject MemberNamesVisibility memberNamesVisibility;

  @Inject CommentCountLookup commentCountLookup;

  @Inject NotificationPublisher notificationPublisher;

  @Inject TagService tagService;

  @Inject TagLookup tagLookup;

  @Inject GpsSyncLookup gpsSyncLookup;

  @Inject TripWeatherService tripWeatherService;

  @Inject ObjectMapper objectMapper;

  @Inject PublicationEndCalculator publicationEndCalculator;

  @Inject ContentChanges contentChanges;

  @Inject RouteVisibilityCompatibility routeVisibilityCompatibility;

  @Override
  protected TripRepository getRepository() {
    return tripRepository;
  }

  @Override
  protected TripDto toDto(Trip entity) {
    // The trip's tags and those of its stages' routes, in one query: the stage cards show their
    // route's tags (docs/plans/archive/2026-10-01-tags.md D15).
    List<Long> stageRouteIds =
        entity.getStages().stream()
            .filter(stage -> !stage.isDeleted() && stage.getRoute() != null)
            .map(stage -> stage.getRoute().getId())
            .toList();
    List<Long> taggedIds = new ArrayList<>();
    taggedIds.add(entity.getId());
    taggedIds.addAll(stageRouteIds);
    List<TeamEntity> commented = new ArrayList<>();
    commented.add(entity);
    entity.getStages().stream().filter(stage -> !stage.isDeleted()).forEach(commented::add);
    // One query for a logged-in caller, none for the others: only a member of the team is told who
    // goes (docs/LEDGER_*.md API-144).
    // The same answer gives the permissions block of the trip and its stages (docs/LEDGER_*.md
    // API-176).
    CallerRoles caller = memberNamesVisibility.callerRoles(entity.getTeam().getId());
    boolean withNames = caller.seesMembers(entity.getTeam().getId());
    // One indexed lookup resolves the "registered" flag; anonymous callers cost nothing.
    return TripDto.from(
        entity,
        assetService,
        participationLookup.forTrip(entity.getId()),
        // The trip's count and each live stage's, in the same two queries (docs/LEDGER_*.md
        // API-11).
        commentCountLookup.forEntities(commented),
        participantPreviewLookup.forTrip(entity.getId(), withNames),
        tagLookup.forContents(taggedIds),
        // Where the stages' routes stand at the caller's synced services: at most two queries for
        // every stage, none for a visitor (docs/LEDGER_*.md API-120).
        gpsSyncLookup.forRoutes(stageRouteIds),
        ContentPermissions.forDetail(caller));
  }

  /**
   * One page of the people registered to a trip — the list the detail only previews
   * (docs/LEDGER_*.md API-12). Read like the trip itself, but only by a member of the team: names
   * are never sent to anyone else (docs/LEDGER_*.md API-144).
   */
  @CheckAccess(entityType = EntityType.TRIP, action = ActionType.READ)
  public ParticipantListResponse getParticipants(
      String teamSlug, String tripSlug, @Nullable String search, int page, int size) {
    Team team = teamService.getTeam(teamSlug);
    Trip trip = findBySlug(team, tripSlug);
    if (!memberNamesVisibility.canSeeNames(team.getId())) {
      throw new ForbiddenException();
    }
    PedalonsPage<User> participants =
        participationRepository.findParticipants(trip.getId(), search, page, size);
    return new ParticipantListResponse(
        participants.items().stream().map(PublicUserDto::from).toList(),
        participants.total(),
        page,
        BaseRepository.effectivePageSize(size));
  }

  @Override
  public Trip findBySlug(Team team, String entitySlug) {
    return super.findBySlug(team, entitySlug);
  }

  /**
   * A live stage, by its slug — unique within the team, like the trip's — read like its trip: a
   * stage of a draft, deleted or hidden trip is not found. What its comment thread hangs off
   * (docs/LEDGER_*.md API-11).
   */
  public TripStage findStageBySlug(Team team, String stageSlug) {
    TripStage stage =
        tripStageRepository
            .findBySlugAndTeam(stageSlug, team.getId())
            .orElseThrow(() -> new NotFoundException(EntityType.TRIP_STAGE, stageSlug));
    boolean readable =
        tripRepository
            .findByTeamAndId(
                pedalonsContext.getDomainId(),
                team.getId(),
                pedalonsContext.getUserIdNullable(),
                stage.getTrip().getId(),
                isIncludeDeleted(team),
                isPlatformAdmin())
            .isPresent();
    if (!readable) {
      throw new NotFoundException(EntityType.TRIP_STAGE, stageSlug);
    }
    return stage;
  }

  /**
   * The trip's weather, stage by stage, read from the cache only: never a call to the provider,
   * never a write — a web SSR may prefetch it like any read. Readable by whoever may read the trip;
   * always an answer once it is readable, its state in {@code status} (docs/LEDGER_*.md API-76).
   */
  @CheckAccess(entityType = EntityType.TRIP, action = ActionType.READ)
  public TripWeatherAnswer getWeather(String teamSlug, String tripSlug) {
    Team team = teamService.getTeam(teamSlug);
    Trip trip = findBySlug(team, tripSlug);
    TripWeatherDto body =
        TripWeatherDto.from(
            tripWeatherService.forTrip(trip),
            new WeatherAttributionDto(
                OpenMeteoGateway.ATTRIBUTION_NAME, OpenMeteoGateway.ATTRIBUTION_URL));
    return new TripWeatherAnswer(
        body,
        body.status() == WeatherStatus.UNAVAILABLE ? null : WeatherEtag.of(objectMapper, body));
  }

  @CheckAccess(entityType = EntityType.TRIP, action = ActionType.READ)
  public TripDto getDto(String teamSlug, String entitySlug) {
    Team team = teamService.getTeam(teamSlug);
    return super.getDto(team, entitySlug);
  }

  @Transactional
  @CheckAccess(entityType = EntityType.TRIP, action = ActionType.CREATE)
  public TripDto createTrip(String teamSlug, TripRequest request) {
    Team team = teamService.getTeam(teamSlug);
    User creator = pedalonsContext.getUser();
    validateVisibility(team, request);

    Visibility visibility = request.visibility();

    // Generate slug from name, ensure unique within team
    String slug = slugService.generateSlug(request.name(), team.getId(), tripRepository);

    Map<String, Route> routes = routesOf(teamSlug, team, request);
    Route route = routeOf(routes, request.routeSlug());
    // Every stage's zone before the trip's: the trip takes its first stage's, and a stage the
    // previous one's (docs/LEDGER_*.md API-60).
    List<StageParts> parts = stageParts(routes, team, request.stages(), route);
    ZoneId zone = tripZone(team, parts, route);

    Trip trip =
        new Trip(creator, team, departure(request, parts, zone), request.name(), slug, visibility);
    trip.setTimezone(zone.getId());
    trip.setRoute(route);
    trip.setStatus(request.status());
    PublishAtRule.check(request.status(), request.publishAt(), zone, null, null);
    if (request.status() == Status.DRAFT) {
      trip.setPublishAt(EventDateTime.toInstant(request.publishAt(), zone));
    } else {
      trip.setPublishAt(null);
    }

    tripRepository.persistAndFlush(trip);

    updateMedia(trip, request.media());
    tripRepository.persist(trip);

    int sortOrder = 0;
    for (StageRequest stageRequest : request.stages()) {
      createTripStage(creator, trip, stageRequest, parts.get(sortOrder), sortOrder);
      sortOrder++;
    }
    // After the stages: the trip ends with the latest of them (docs/LEDGER_*.md API-85).
    publicationEndCalculator.refresh(trip);
    tagService.replaceTags(trip, request.tagIds());
    markCreatedRoutes(trip, team, creator, request, routes);

    thumbnailService.requestDraw(trip);
    notificationPublisher.publicationStatusChanged(trip, null, creator);
    contentChanges.emit(ChangeType.TRIP, trip.getId(), ChangeNature.CREATED);

    return toDto(trip);
  }

  private void createTripStage(
      User user, Trip trip, StageRequest stageRequest, StageParts parts, int sortOrder) {
    TripStage stage = new TripStage(user, trip, stageRequest.name(), stageSlug(trip, stageRequest));
    setStageProperties(trip, stage, stageRequest, parts, sortOrder);
    trip.addStage(stage);
    tripStageRepository.persistAndFlush(stage);
    updateMedia(stage, stageRequest.media());
    tripStageRepository.persist(stage);
  }

  /**
   * {@code TripStageRepository} is a plain {@code BaseRepository}, so the {@code
   * generateSlug(name, teamId, repository)} overload is out of reach — the uniqueness probe is spelt
   * out instead, via the {@code TeamEntityType}-aware overload so a reserved slug (should {@code
   * TRIP_STAGE} ever gain one in {@code SlugService.RESERVED_SLUGS}) is rejected the same way a
   * taken one is. It counts soft-deleted stages too, matching {@code uk_team_entity_slug}, which has
   * no {@code deleted} predicate. Panache adds the discriminator, so only stages are considered.
   */
  private String stageSlug(Trip trip, StageRequest stageRequest) {
    return stageSlug(trip, stageRequest, null);
  }

  /**
   * A draft is saved as it is written (docs/LEDGER_*.md WEB-363), so a stage exists before it has its
   * name: its address follows the name until the trip is published, when it becomes one that people
   * hold. No redirect: nobody but the organizers has seen the previous one.
   */
  private void followName(Trip trip, TripStage stage, StageRequest stageRequest) {
    if (!stage.getName().equals(stageRequest.name())) {
      stage.setSlug(stageSlug(trip, stageRequest, stage.getId()));
    }
  }

  /** @param ownId the stage being renamed: its own slug is free for it */
  private String stageSlug(Trip trip, StageRequest stageRequest, @Nullable Long ownId) {
    Long teamId = trip.getTeam().getId();
    String slug =
        slugService.generateSlug(
            stageRequest.name(),
            TeamEntityType.TRIP_STAGE,
            candidate ->
                tripStageRepository.count(
                        "team.id = ?1 and slug = ?2 and id <> ?3",
                        teamId,
                        candidate,
                        ownId == null ? 0L : ownId)
                    > 0);
    slugService.clearEntityRedirect(teamId, TeamEntityType.TRIP_STAGE, slug);
    return slug;
  }

  /**
   * A stage's route and places, looked up before anything is written, and the zone they give it.
   */
  private record StageParts(
      @Nullable Route route, @Nullable Place start, @Nullable Place end, ZoneId zone) {}

  /** The parts of every stage of the request, in its order (docs/LEDGER_*.md API-60). */
  private List<StageParts> stageParts(
      Map<String, Route> routesBySlug,
      Team team,
      List<StageRequest> stages,
      @Nullable Route tripRoute) {
    List<Route> routes = new ArrayList<>();
    List<Place> starts = new ArrayList<>();
    List<Place> ends = new ArrayList<>();
    List<EventTimezoneResolver.StagePoints> points = new ArrayList<>();
    for (StageRequest stageRequest : stages) {
      Route stageRoute = routeOf(routesBySlug, stageRequest.routeSlug());
      Place startPlace = getPlace(stageRequest.startPlaceId(), team);
      routes.add(stageRoute);
      starts.add(startPlace);
      ends.add(getPlace(stageRequest.endPlaceId(), team));
      points.add(new EventTimezoneResolver.StagePoints(startPlace, stageRoute));
    }
    List<Optional<ZoneId>> zones = eventTimezoneResolver.locateStages(points, tripRoute);
    ZoneId teamZone = EventTimezoneResolver.teamZone(team);
    List<StageParts> parts = new ArrayList<>();
    for (int i = 0; i < stages.size(); i++) {
      parts.add(
          new StageParts(routes.get(i), starts.get(i), ends.get(i), zones.get(i).orElse(teamZone)));
    }
    return parts;
  }

  /** The trip's zone: its first stage's, else its route's, else the team's. */
  private ZoneId tripZone(Team team, List<StageParts> parts, @Nullable Route tripRoute) {
    if (!parts.isEmpty()) {
      // The first stage's chain already ends with the trip route, then the team.
      return parts.getFirst().zone();
    }
    return eventTimezoneResolver
        .locateTrip(List.of(), tripRoute)
        .orElse(EventTimezoneResolver.teamZone(team));
  }

  /**
   * Marks the routes the caller made for this trip from the trip sheet (docs/LEDGER_*.md API-301), as
   * {@code RideService#markCreatedRoutes} does for a ride: those of {@code createdRouteSlugs} that
   * the request names, that the caller created and that are made for nothing yet. Any other slug is
   * ignored. {@code routes} are already loaded (team only, visible to the caller), so this reads
   * nothing and writes once, natively: the route's version and {@code updated_at} stay as they are.
   */
  private void markCreatedRoutes(
      Trip trip, Team team, User caller, TripRequest request, Map<String, Route> routes) {
    List<String> slugs = request.createdRouteSlugs();
    if (slugs == null || slugs.isEmpty()) {
      return;
    }
    List<Route> toMark =
        slugs.stream()
            .distinct()
            .map(routes::get)
            .filter(Objects::nonNull)
            .filter(r -> r.getCreatedForRideId() == null && r.getCreatedForTripId() == null)
            .filter(r -> r.getCreatedBy().getId().equals(caller.getId()))
            .toList();
    if (toMark.isEmpty()) {
      return;
    }
    routeRepository.markCreatedForTrip(
        trip.getId(), team.getId(), toMark.stream().map(Route::getId).toList());
    toMark.forEach(r -> r.setCreatedForTripId(trip.getId()));
  }

  /**
   * The trip leaves with the earliest of its stages, whatever the order of the list and whatever
   * date the request gives the trip (docs/LEDGER_*.md API-264): the trip's page, its calendar event
   * and the agenda read this date, and a client that moves a stage alone must not make them
   * contradict it. Nothing is refused. Without stages, the date of the request.
   */
  private static Instant departure(TripRequest request, List<StageParts> parts, ZoneId zone) {
    List<StageRequest> stages = request.stages();
    return IntStream.range(0, stages.size())
        .mapToObj(i -> stages.get(i).dateTime().toInstant(parts.get(i).zone()))
        .min(Comparator.naturalOrder())
        .orElseGet(() -> request.dateTime().toInstant(zone));
  }

  private void setStageProperties(
      Trip trip, TripStage stage, StageRequest stageRequest, StageParts parts, int sortOrder) {
    stage.setTrip(trip);
    stage.setName(stageRequest.name());
    stage.setTimezone(parts.zone().getId());
    stage.setDateTime(stageRequest.dateTime().toInstant(parts.zone()));
    stage.setAverageSpeed(stageRequest.averageSpeed());
    stage.setRoute(parts.route());
    stage.setStartPlace(parts.start());
    stage.setEndPlace(parts.end());
    stage.setSortOrder(sortOrder);
    // Inherit visibility from trip
    stage.setVisibility(trip.getVisibility());
    stage.setStatus(trip.getStatus());
  }

  /**
   * Every route the request names — the trip's and its stages' — looked up once each, before
   * anything is written, then made to fit the trip's visibility, which its stages inherit: refused
   * with the list of the {@code TEAM} ones under a trip that is not {@code TEAM}, or raised with
   * {@code alignVisibility} (docs/LEDGER_*.md API-176, decision D5). Routes are looked up in {@code
   * team} only, so an alignment never reaches another team's.
   */
  private Map<String, Route> routesOf(String teamSlug, Team team, TripRequest request) {
    Map<String, Route> routes = new LinkedHashMap<>();
    List<@Nullable String> slugs = new ArrayList<>();
    slugs.add(request.routeSlug());
    request.stages().forEach(stage -> slugs.add(stage.routeSlug()));
    for (String slug : slugs) {
      if (slug != null && !routes.containsKey(slug)) {
        routes.put(slug, routeService.get(teamSlug, slug));
      }
    }
    routeVisibilityCompatibility.fitRoutes(
        team, request.visibility(), routes.values(), request.alignsVisibility());
    return routes;
  }

  private static @Nullable Route routeOf(Map<String, Route> routes, @Nullable String routeSlug) {
    return routeSlug == null ? null : routes.get(routeSlug);
  }

  /** The routes a trip uses: its own and its live stages'. */
  private static List<@Nullable Route> routesOf(Trip trip) {
    List<@Nullable Route> routes = new ArrayList<>();
    routes.add(trip.getRoute());
    trip.getStages().stream()
        .filter(stage -> !stage.isDeleted())
        .forEach(stage -> routes.add(stage.getRoute()));
    return routes;
  }

  private @Nullable Place getPlace(@Nullable String placeId, Team team) {
    if (placeId == null) {
      return null;
    }
    Long id = TsidUtils.toLong(placeId);
    return placeRepository
        .findByIdAndTeam(id, team.getId())
        .orElseThrow(() -> new NotFoundException(EntityType.PLACE, placeId));
  }

  @Transactional
  @CheckAccess(entityType = EntityType.TRIP, action = ActionType.UPDATE)
  public TripDto updateTrip(String teamSlug, String tripSlug, TripRequest request) {
    Team team = teamService.getTeam(teamSlug);
    Trip trip = findBySlug(team, tripSlug);
    User user = pedalonsContext.getUser();
    Status previousStatus = trip.getStatus();
    Instant previousPublishAt = trip.getPublishAt();
    ZoneId previousZone = trip.zone();
    List<List<Long>> previousThumbnailInput = ThumbnailService.tripInput(trip);
    Long versionBeforeSave = trip.getVersion();

    // The caller's copy is stale — someone saved, or the trip was published on schedule, since it
    // was read. Before anything changes; no expectedVersion, no check (the imports).
    Long expectedVersion = request.expectedVersion();
    if (expectedVersion != null && !expectedVersion.equals(versionBeforeSave)) {
      throw new ConflictException(ErrorCode.TRIP_VERSION_CONFLICT);
    }

    // Validate visibility: private teams can only have team-only trips
    validateVisibility(team, request);
    // Every route looked up, and fitted to the visibility, before anything changes (API-176).
    Map<String, Route> routes = routesOf(teamSlug, team, request);
    trip.setVisibility(request.visibility());

    trip.setName(request.name());
    trip.setStatus(request.status());
    Route route = routeOf(routes, request.routeSlug());
    trip.setRoute(route);
    // Every stage's zone before the trip's dates (docs/LEDGER_*.md API-60).
    List<StageParts> parts = stageParts(routes, team, request.stages(), route);
    ZoneId zone = tripZone(team, parts, route);
    trip.setTimezone(zone.getId());
    trip.setDateTime(departure(request, parts, zone));
    PublishAtRule.check(
        request.status(), request.publishAt(), zone, previousPublishAt, previousZone);
    if (request.status() == Status.DRAFT) {
      trip.setPublishAt(EventDateTime.toInstant(request.publishAt(), zone));
    } else {
      trip.setPublishAt(null);
    }

    updateMedia(trip, request.media());

    Map<Long, TripStage> existingStages =
        trip.getStages().stream().collect(Collectors.toMap(TripStage::getId, Function.identity()));
    for (TripStage stage : trip.getStages()) {
      stage.setDeleted(true);
      stage.setSortOrder(0);
    }
    int sortOrder = 0;
    for (StageRequest stageRequest : request.stages()) {
      Long stageId = TsidUtils.toLongNullable(stageRequest.id());
      if (stageId == null) {
        createTripStage(user, trip, stageRequest, parts.get(sortOrder), sortOrder);
      } else {
        TripStage existingStage = existingStages.remove(stageId);
        if (existingStage != null) {
          existingStage.setDeleted(false);
          if (previousStatus == Status.DRAFT) {
            followName(trip, existingStage, stageRequest);
          }
          setStageProperties(trip, existingStage, stageRequest, parts.get(sortOrder), sortOrder);
          updateMedia(existingStage, stageRequest.media());
          // No persist needed - entity is already managed and will be updated on flush
        } else {
          throw new NotFoundException(EntityType.TRIP_STAGE, stageRequest.id());
        }
      }
      sortOrder++;
    }
    // Stages created, edited, dropped or reordered: all go through here (API-85).
    publicationEndCalculator.refresh(trip);
    tagService.replaceTags(trip, request.tagIds());
    markCreatedRoutes(trip, team, user, request, routes);

    tripRepository.persist(trip);
    SavedVersion.raise(tripRepository.getEntityManager(), trip, versionBeforeSave);

    thumbnailService.requestTripThumbnails(trip, previousThumbnailInput);
    notificationPublisher.publicationStatusChanged(trip, previousStatus, user);
    contentChanges.emit(ChangeType.TRIP, trip.getId(), ChangeNature.EDITED);

    return toDto(trip);
  }

  /**
   * Changes the status alone. The stages follow, as {@link #setStageProperties} makes them do on a
   * full update: the calendar and its ICS feeds read a stage's own status.
   */
  @Transactional
  @CheckAccess(entityType = EntityType.TRIP, action = ActionType.UPDATE)
  public TripDto updateStatus(String teamSlug, String tripSlug, Status status) {
    Team team = teamService.getTeam(teamSlug);
    Trip trip = findBySlug(team, tripSlug);
    Status previousStatus = trip.getStatus();
    trip.setStatus(status);
    if (status != Status.DRAFT) {
      trip.setPublishAt(null);
    }
    for (TripStage stage : trip.getStages()) {
      stage.setStatus(status);
    }
    tripRepository.persist(trip);
    notificationPublisher.publicationStatusChanged(trip, previousStatus, pedalonsContext.getUser());
    contentChanges.emit(ChangeType.TRIP, trip.getId(), ChangeNature.STATUS);
    return toDto(trip);
  }

  @Transactional
  @CheckAccess(entityType = EntityType.TRIP, action = ActionType.UPDATE)
  public TripDto updateSlug(String teamSlug, String slug, String newSlug) {
    Team team = teamService.getTeam(teamSlug);
    TripDto updated = super.updateSlug(team, slug, newSlug);
    if (!updated.getSlug().equals(slug)) {
      // Every later signal carries the new slug: a page open under the old one learns the move
      // (docs/LEDGER_*.md API-260).
      contentChanges.emit(
          ContentChange.slugChanged(ChangeType.TRIP, TsidUtils.toLong(updated.getId()), slug));
    }
    return updated;
  }

  @Transactional
  @CheckAccess(entityType = EntityType.TRIP, action = ActionType.DELETE)
  public void deleteTrip(String teamSlug, String tripSlug) {
    Team team = teamService.getTeam(teamSlug);
    Trip trip = findBySlug(team, tripSlug);

    trip.setDeleted(true);
    tripRepository.persist(trip);
    contentChanges.emit(ChangeType.TRIP, trip.getId(), ChangeNature.DELETED);
  }

  @CheckAccess(entityType = EntityType.TRIP, action = ActionType.DELETE)
  @Transactional
  public void purgeTrip(String teamSlug, String tripSlug) {
    Team team = teamService.getTeam(teamSlug);
    Trip trip = findForPurge(team, tripSlug, true);
    // Announced before the rows go: the notification is built by loading the object (the trash
    // of another organizer drops the line, docs/LEDGER_*.md API-260).
    contentChanges.emit(ChangeType.TRIP, trip.getId(), ChangeNature.DELETED);
    List<Long> entityIds = new java.util.ArrayList<>();
    entityIds.add(trip.getId());
    trip.getStages().forEach(stage -> entityIds.add(stage.getId()));
    purge.purgeSatellites(
        team, entityIds, ReportTargetType.TRIP, "tripId", trip.getId(), List.of());
    purge.remove(trip, "Trip");
  }

  @CheckAccess(entityType = EntityType.TRIP, action = ActionType.DELETE)
  @Transactional
  public TripDto undeleteTrip(String teamSlug, String tripSlug) {
    Team team = teamService.getTeam(teamSlug);
    Trip trip = findBySlugIncludeDeleted(team, tripSlug);
    requireNotRemovedByModeration(trip);
    // As RideService.undeleteRide: a route may have gone TEAM while the trip was deleted. Refused
    // then, with the list; no request body to carry alignVisibility (docs/LEDGER_*.md API-176).
    routeVisibilityCompatibility.fitRoutes(team, trip.getVisibility(), routesOf(trip), false);
    trip.setDeleted(false);
    tripRepository.persist(trip);
    contentChanges.emit(ChangeType.TRIP, trip.getId(), ChangeNature.RESTORED);
    return toDto(trip);
  }

  @Transactional
  @CheckAccess(entityType = EntityType.TRIP, action = ActionType.JOIN)
  public TripParticipationDto joinTrip(String teamSlug, String tripSlug) {
    Team team = teamService.getTeam(teamSlug);
    Trip trip = findBySlug(team, tripSlug);
    // Before the status and the registration are read: concurrent joins of this trip queue here,
    // and each check below sees what was committed before it (docs/LEDGER_*.md API-329).
    tripRepository.lockForJoin(trip);
    // For everyone, the platform admin included — whose bypass skips the access check's own status
    // test — as RideService.joinGroup does for a ride: a draft or a cancelled trip takes no one
    // (docs/LEDGER_*.md API-176).
    if (trip.getStatus() != Status.PUBLISHED) {
      throw new ForbiddenException();
    }
    User user = pedalonsContext.getUser();

    Optional<TripParticipation> existingParticipation =
        participationRepository.findByUserAndTrip(user.getId(), trip.getId());

    if (existingParticipation.isPresent()) {
      throw new ConflictException(ErrorCode.ALREADY_REGISTERED);
    }
    // The clients hide « Rejoindre » once the trip is over; the rule is here. A trip under way
    // stays open (its later stages are still to ride), and leaving stays open, as for a ride. The
    // permissions block of a trip detail reads the same Trip.isFinished (docs/LEDGER_*.md API-176).
    if (trip.isFinished(Instant.now())) {
      throw new ConflictException(ErrorCode.TRIP_FINISHED);
    }

    TripParticipation participation = new TripParticipation(trip, user);

    trip.addParticipation(participation);
    participationRepository.persist(participation);

    return TripParticipationDto.from(participation);
  }

  @Transactional
  @CheckAccess(entityType = EntityType.TRIP, action = ActionType.LEAVE)
  public void leaveTrip(String teamSlug, String tripSlug) {
    Team team = teamService.getTeam(teamSlug);
    Trip trip = findBySlug(team, tripSlug);

    TripParticipation participation =
        participationRepository
            .findByUserAndTrip(pedalonsContext.getUserId(), trip.getId())
            .orElseThrow(() -> new BusinessException(ErrorCode.NOT_REGISTERED));

    participationRepository.delete(participation);
  }
}
