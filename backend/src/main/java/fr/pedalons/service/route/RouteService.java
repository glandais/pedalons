package fr.pedalons.service.route;

import fr.pedalons.common.GeoPoint;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.common.exception.BadRequestException;
import fr.pedalons.common.exception.BusinessException;
import fr.pedalons.common.exception.ForbiddenException;
import fr.pedalons.common.exception.ValidationException;
import fr.pedalons.common.planner.PlannerState;
import fr.pedalons.domain.asset.Asset;
import fr.pedalons.domain.common.TeamEntity;
import fr.pedalons.domain.route.GpxTrack;
import fr.pedalons.domain.route.GpxWaypoint;
import fr.pedalons.domain.route.PlannerStateDocument;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.route.TrackSurfaceDocument;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.comments.response.CommentCounts;
import fr.pedalons.dto.common.CountResponse;
import fr.pedalons.dto.common.PedalonsPage;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.error.ErrorValidationDetails;
import fr.pedalons.dto.error.FieldError;
import fr.pedalons.dto.gps.response.RouteGpsSyncStatuses;
import fr.pedalons.dto.routes.request.RouteLineageRequest;
import fr.pedalons.dto.routes.request.RouteRequest;
import fr.pedalons.dto.routes.request.RouteSearchParams;
import fr.pedalons.dto.routes.request.RouteTakeOverRequest;
import fr.pedalons.dto.routes.request.WaypointRequest;
import fr.pedalons.dto.routes.response.BoundsDto;
import fr.pedalons.dto.routes.response.PlannerStateResponse;
import fr.pedalons.dto.routes.response.RouteBoundsResponse;
import fr.pedalons.dto.routes.response.RouteDetailDto;
import fr.pedalons.dto.routes.response.RouteDto;
import fr.pedalons.dto.routes.response.RouteLastUses;
import fr.pedalons.dto.routes.response.RouteLineageDto;
import fr.pedalons.dto.routes.response.RouteLineages;
import fr.pedalons.dto.routes.response.RouteListResponse;
import fr.pedalons.dto.routes.response.RouteUsageDto;
import fr.pedalons.dto.routes.response.RouteUsagesResponse;
import fr.pedalons.dto.routes.response.RoutesBulkResponse;
import fr.pedalons.dto.routes.response.TrackDto;
import fr.pedalons.dto.tags.response.ContentTags;
import fr.pedalons.enums.ActionType;
import fr.pedalons.enums.AssetType;
import fr.pedalons.enums.ElevationQuality;
import fr.pedalons.enums.ElevationState;
import fr.pedalons.enums.EntityType;
import fr.pedalons.enums.ListViewMode;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.enums.ReportTargetType;
import fr.pedalons.enums.RouteSortBy;
import fr.pedalons.enums.TagTarget;
import fr.pedalons.enums.WaypointOrigin;
import fr.pedalons.enums.WindDirection;
import fr.pedalons.repository.asset.AssetRepository;
import fr.pedalons.repository.common.TeamEntityQueryBasic;
import fr.pedalons.repository.ride.RideRepository;
import fr.pedalons.repository.route.GpxTrackRepository;
import fr.pedalons.repository.route.RouteQuery;
import fr.pedalons.repository.route.RouteRepository;
import fr.pedalons.repository.trip.TripRepository;
import fr.pedalons.service.change.ChangeNature;
import fr.pedalons.service.change.ChangeType;
import fr.pedalons.service.change.ContentChange;
import fr.pedalons.service.change.ContentChanges;
import fr.pedalons.service.comment.CommentCountLookup;
import fr.pedalons.service.common.CallerRoles;
import fr.pedalons.service.common.ContentPermissions;
import fr.pedalons.service.common.MemberNamesVisibility;
import fr.pedalons.service.common.RouteVisibilityCompatibility;
import fr.pedalons.service.common.TeamEntityService;
import fr.pedalons.service.elevation.ElevationRefreshService;
import fr.pedalons.service.gps.sync.GpsSyncLookup;
import fr.pedalons.service.limits.PlannerQuota;
import fr.pedalons.service.publication.PublicationEndCalculator;
import fr.pedalons.service.route.planner.PlannerStates;
import fr.pedalons.service.route.response.TrackMetadata;
import fr.pedalons.service.route.waypoint.AnchoredWaypoint;
import fr.pedalons.service.route.waypoint.TrackAxis;
import fr.pedalons.service.route.waypoint.WaypointAnchoring;
import fr.pedalons.service.route.waypoint.WaypointDraft;
import fr.pedalons.service.route.waypoint.WaypointDrafts;
import fr.pedalons.service.route.waypoint.WaypointPlan;
import fr.pedalons.service.route.waypoint.WaypointRows;
import fr.pedalons.service.security.annotation.CheckAccess;
import fr.pedalons.service.security.annotation.Public;
import fr.pedalons.service.surface.RouteSurfaces;
import fr.pedalons.service.surface.SurfaceRefreshService;
import fr.pedalons.service.tag.TagLookup;
import fr.pedalons.service.tag.TagService;
import fr.pedalons.service.thumbnail.ThumbnailService;
import io.github.glandais.engine.gpx.GpxDocument;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.LockModeType;
import jakarta.transaction.Transactional;
import jakarta.validation.Valid;
import java.nio.file.Path;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import org.geolatte.geom.G3DM;
import org.geolatte.geom.PositionSequence;
import org.jspecify.annotations.Nullable;

/**
 * Business logic service for route management.
 * Handles CRUD operations, GPX processing orchestration, and security checks.
 */
@ApplicationScoped
public class RouteService extends TeamEntityService<Route, RouteRepository, RouteDetailDto> {

  @Inject PlannerQuota plannerQuota;

  @Inject MemberNamesVisibility memberNamesVisibility;

  @Inject RouteLastUseLookup routeLastUseLookup;

  /**
   * A route's track points are the heaviest column of the schema; a batch beyond this is not "a
   * few routes for one screen" any more, it is a listing wearing a detail endpoint's clothes.
   *
   * <p>This bounds every batch, with or without geometry. A batch asked with {@code
   * geometry=false} (the editors' route names, the home map's cards) weighs a few hundred bytes a
   * route, so this cap is the only one that applies to it. A batch that carries tracks is bounded
   * tighter by {@link #MAX_BULK_GEOMETRIES}.
   */
  public static final int MAX_BULK_SLUGS = 50;

  /**
   * The most slugs a batch may name when it carries geometry ({@code geometry=true}, the default).
   *
   * <p>Since the read-time decimation knobs were removed in 2.0.0, nothing else bounds what such a
   * batch weighs: the stored track is Douglas-Peucker-filtered at import and sits at roughly one
   * point every 90 m, so the weight grows with the routes' length, and the endpoint is {@code
   * PermitAll} with only a per-client request rate above it. 15 leaves three routes of margin above
   * the largest real caller (a mobile trip draws at most 12 stages, {@code kTripTrackStageCap});
   * the clients that may name more (a web trip, a mobile ride of up to 50 routes) split their list
   * into batches of this size rather than truncate it. Never reintroduce a fineness parameter
   * instead — docs/LEDGER_*.md API-27.
   */
  public static final int MAX_BULK_GEOMETRIES = 15;

  @Inject RouteUsageLookup routeUsageLookup;

  @Inject RouteRepository routeRepository;

  @Inject CommentCountLookup commentCountLookup;

  @Inject GpxProcessingService gpxProcessingService;

  @Inject ThumbnailService thumbnailService;

  @Inject ElevationRefreshService elevationRefreshService;

  @Inject SurfaceRefreshService surfaceRefreshService;

  @Inject AssetRepository assetRepository;

  @Inject GpxTrackRepository gpxTrackRepository;

  @Inject PlannerStates plannerStates;

  @Inject RideRepository rideRepository;

  @Inject TripRepository tripRepository;

  @Inject TagService tagService;

  @Inject TagLookup tagLookup;

  @Inject GpsSyncLookup gpsSyncLookup;

  @Inject PublicationEndCalculator publicationEndCalculator;

  @Inject ContentChanges contentChanges;

  @Inject RouteVisibilityCompatibility routeVisibilityCompatibility;

  @Inject RouteLineageLookup routeLineageLookup;

  @Override
  protected RouteRepository getRepository() {
    return routeRepository;
  }

  @Override
  protected RouteDetailDto toDto(Route entity) {
    // One answer for the creator's name and the permissions block (docs/LEDGER_*.md API-176).
    CallerRoles caller = memberNamesVisibility.callerRoles(entity.getTeam().getId());
    return RouteDetailDto.from(
        entity,
        assetService,
        commentCountLookup.forEntity(entity),
        tagsOf(entity),
        true,
        surfaceRefreshService.readRoute(entity),
        caller.seesMembers(entity.getTeam().getId()),
        // Where it stands at the caller's synced services (docs/LEDGER_*.md API-120): at most two
        // queries, none for a visitor.
        gpsSyncLookup.forRoutes(List.of(entity.getId())),
        detailPermissions(caller, entity.getTeam(), List.of(entity.getId())),
        // At most one query, none for a route that is no variant (docs/LEDGER_*.md API-246).
        routeLineageLookup.forPage(List.of(entity), lineageVisibility()));
  }

  /**
   * Who asks, for the parents of the variants of a detail or a bulk: the teams are those of the
   * routes, filled in by {@link RouteLineageLookup}.
   */
  private RouteQuery lineageVisibility() {
    return RouteQuery.builder()
        .domainId(pedalonsContext.getDomainId())
        .userId(pedalonsContext.getUserIdNullable())
        .platformAdmin(isPlatformAdmin())
        .build();
  }

  /**
   * A detail block for these routes: {@code allowedVisibilities} without {@code TEAM} for those a
   * ride or a trip that is not {@code TEAM} uses — four queries for the whole batch, the same answer
   * {@link #updateRoute} refuses with (docs/LEDGER_*.md API-176).
   */
  private ContentPermissions detailPermissions(CallerRoles caller, Team team, List<Long> routeIds) {
    ContentPermissions permissions = ContentPermissions.forDetail(caller);
    // Only an editor's list leaves TEAM out (ContentPermissions.of): no query for anyone else.
    boolean editor =
        caller.platformAdmin() || RouteAccessChecker.canWrite(team, caller.roleIn(team.getId()));
    return editor
        ? permissions.withRoutesInNonTeamUse(
            routeVisibilityCompatibility.routesInNonTeamUse(routeIds))
        : permissions;
  }

  @Override
  public Route findBySlug(Team team, String entitySlug) {
    return super.findBySlug(team, entitySlug);
  }

  public Route get(String teamSlug, String entitySlug) {
    Team team = teamService.getTeam(teamSlug);
    return super.findBySlug(team, entitySlug);
  }

  @CheckAccess(entityType = EntityType.ROUTE, action = ActionType.READ)
  public RouteDetailDto getDto(String teamSlug, String entitySlug) {
    Team team = teamService.getTeam(teamSlug);
    return super.getDto(team, entitySlug);
  }

  /**
   * The detail of every requested slug the caller may read, one query for the whole batch.
   *
   * <p>No {@code @CheckAccess} here: unlike every other method of this service, the caller passes
   * a <em>list</em> of slugs, which {@code RouteAccessChecker} (built around a single positional
   * slug parameter) cannot express. Read authorization instead comes straight from {@link
   * RouteRepository#findByTeamAndSlugs}, which reuses the exact visibility clauses {@link
   * #findBySlug} would apply to any one of those slugs — the same SQL predicate the single-route
   * {@code READ} check ultimately delegates to (see {@code RouteAccessChecker}, "filtering done via
   * SQL"). A slug that is unknown or unreadable simply is not among the rows that query returns, so
   * it silently drops out of the answer rather than 404ing the whole batch.
   *
   * <p>The response is reordered to follow {@code slugs} (first occurrence, duplicates collapsed)
   * rather than whatever order the database returned rows in — the natural contract for a caller
   * that is fetching several named routes at once.
   *
   * @param slugs capped at {@link #MAX_BULK_SLUGS}, and at {@link #MAX_BULK_GEOMETRIES} when
   *     {@code geometry} is set: the track points column this walks is the heaviest of the schema,
   *     once per route in the batch
   * @param geometry false leaves every row's {@code tracks} empty. Everything else about the
   *     response is unchanged, so a screen that only shows names and figures pays for none of the
   *     geometry — which is the whole reason this flag exists now that the read path no longer
   *     decimates anything
   */
  @Public
  public RoutesBulkResponse getRoutesBulk(String teamSlug, List<String> slugs, boolean geometry) {
    if (slugs.size() > MAX_BULK_SLUGS || (geometry && slugs.size() > MAX_BULK_GEOMETRIES)) {
      throw new BadRequestException(ErrorCode.BAD_REQUEST);
    }
    // Resolved even for an empty slug list: every other endpoint under this team-scoped path
    // 404s on an unknown team regardless of its other parameters, and this one must not be the
    // exception just because it has nothing else to look up.
    Team team = teamService.getTeam(teamSlug);
    if (slugs.isEmpty()) {
      return new RoutesBulkResponse(List.of(), null);
    }

    Long domainId = pedalonsContext.getDomainId();
    Long userId = pedalonsContext.getUserIdNullable();
    boolean includeDeleted = isIncludeDeleted(team);
    boolean platformAdmin = isPlatformAdmin();

    Set<String> distinctSlugs = Set.copyOf(slugs);
    List<Route> routes =
        routeRepository.findByTeamAndSlugs(
            domainId, team.getId(), userId, distinctSlugs, includeDeleted, platformAdmin);

    // Two queries for the whole batch — the comment count of a bulk row must not cost a
    // round-trip per row, same rule as any other page.
    CommentCounts commentCounts = commentCountLookup.forEntities(routes);
    ContentTags tags = tagLookup.forContents(routes.stream().map(Route::getId).toList());
    // At most two more for the caller's sync statuses of the whole batch, none for a visitor.
    RouteGpsSyncStatuses gpsSync =
        gpsSyncLookup.forRoutes(routes.stream().map(Route::getId).toList());

    // Surfaces only matter when tracks are drawn; read per page, two queries for the batch.
    Map<Long, RouteSurfaces> surfaces =
        geometry ? surfaceRefreshService.readRoutes(routes) : Map.of();

    // Once for the batch: every route belongs to this team (docs/LEDGER_*.md API-144).
    CallerRoles caller = memberNamesVisibility.callerRoles(team.getId());
    boolean withCreator = caller.seesMembers(team.getId());
    // Each row is a detail the caller asked for by slug: allowedVisibilities included, the public
    // usages of the whole batch read at once (docs/LEDGER_*.md API-176).
    ContentPermissions permissions =
        detailPermissions(caller, team, routes.stream().map(Route::getId).toList());
    // At most one more for the parents of the variants of the whole batch (API-246).
    RouteLineages lineages = routeLineageLookup.forPage(routes, lineageVisibility());
    Map<String, RouteDetailDto> bySlug = new LinkedHashMap<>();
    for (Route route : routes) {
      bySlug.put(
          route.getSlug(),
          RouteDetailDto.from(
              route,
              assetService,
              commentCounts,
              tags,
              geometry,
              surfaces.getOrDefault(route.getId(), RouteSurfaces.NONE),
              withCreator,
              gpsSync,
              permissions,
              lineages));
    }

    List<RouteDetailDto> ordered =
        slugs.stream().distinct().map(bySlug::get).filter(Objects::nonNull).toList();

    return new RoutesBulkResponse(ordered, computeExtent(ordered));
  }

  /**
   * The bounding box of every track {@code routes} carries, computed in memory — exactly what
   * {@link #getRoutesBulk} already loaded, so this costs no extra query. Mirrors {@code
   * RouteRepository.bounds}, which computes the same box in SQL for a filtered listing; this one
   * walks the geometry actually being returned, so it answers {@code null} when the batch was
   * asked for metadata only ({@code geometry=false}) rather than a box around nothing.
   *
   * <p>Deliberately ignores waypoints, even though both clients do render them (the web's {@code
   * WaypointMarker} in {@code RouteTrackMap.tsx}, the waypoint dots and labels in mobile's {@code
   * route_map.dart}): {@code RoutesBulkResponse.extent} exists so a client can fit its map directly
   * on the track geometry it was just handed, and a waypoint imported from a GPX for a meeting
   * cafe or a car park can sit tens of km off the actual loop — including it would widen the
   * extent around geometry the track itself never reaches.
   */
  private static @Nullable BoundsDto computeExtent(List<RouteDetailDto> routes) {
    double minLon = Double.POSITIVE_INFINITY;
    double minLat = Double.POSITIVE_INFINITY;
    double maxLon = Double.NEGATIVE_INFINITY;
    double maxLat = Double.NEGATIVE_INFINITY;
    boolean any = false;
    for (RouteDetailDto route : routes) {
      for (TrackDto track : route.tracks()) {
        PositionSequence<G3DM> positions = track.line().getPositions();
        for (int i = 0; i < positions.size(); i++) {
          G3DM p = positions.getPositionN(i);
          minLon = Math.min(minLon, p.getLon());
          maxLon = Math.max(maxLon, p.getLon());
          minLat = Math.min(minLat, p.getLat());
          maxLat = Math.max(maxLat, p.getLat());
          any = true;
        }
      }
    }
    return any ? new BoundsDto(minLon, minLat, maxLon, maxLat) : null;
  }

  /**
   * List the rides and trips that reference a route — directly, or through a ride group or trip
   * stage. Each referencing ride/trip appears once, most recent first. The listing is visibility
   * filtered per the caller, so an anonymous visitor only sees public published usages.
   */
  @Transactional
  @CheckAccess(entityType = EntityType.ROUTE, action = ActionType.READ)
  public RouteUsagesResponse getUsages(String teamSlug, String routeSlug) {
    Team team = teamService.getTeam(teamSlug);
    Route route = findBySlug(team, routeSlug);
    Long routeId = route.getId();
    User user = pedalonsContext.getUserNullable();

    TeamEntityQueryBasic base =
        TeamEntityQueryBasic.builder()
            .domainId(pedalonsContext.getDomainId())
            .pinnedTeamId(pedalonsContext.getPinnedTeamIdNullable())
            .userId(user == null ? null : user.getId())
            .teamIds(Set.of(team.getId()))
            .includeDeleted(false)
            .platformAdmin(isPlatformAdmin())
            .build();

    List<RouteUsageDto> usages = new ArrayList<>();
    rideRepository
        .findByRouteId(base, routeId)
        .forEach(ride -> usages.add(RouteUsageDto.fromRide(ride, routeId)));
    tripRepository
        .findByRouteId(base, routeId)
        .forEach(trip -> usages.add(RouteUsageDto.fromTrip(trip, routeId)));
    usages.sort(Comparator.comparing(RouteUsageDto::dateTime).reversed());
    return new RouteUsagesResponse(usages, hiddenUsages(team, routeId, usages.size()));
  }

  /**
   * The number of usages left out of the caller's list (a ride they reported, a module switched
   * off, another team's), only for a caller who may delete the route (the rule of {@code
   * RouteAccessChecker.DELETE} and of the permissions block), else null: a draft or a private ride
   * must not show its existence to anyone who cannot act on it. Two more queries for such a
   * caller, none for the others (docs/LEDGER_*.md API-250).
   */
  private @Nullable Integer hiddenUsages(Team team, Long routeId, int visible) {
    CallerRoles caller = memberNamesVisibility.callerRoles(team.getId());
    boolean mayDelete =
        (caller.platformAdmin() || RouteAccessChecker.canWrite(team, caller.roleIn(team.getId())))
            && caller.allows(OAuthScope.CONTENT);
    if (!mayDelete) {
      return null;
    }
    return Math.max(0, routeUsageLookup.countLive(routeId) - visible);
  }

  /**
   * Create a new route with GPX upload.
   * Processes GPX file, extracts metadata, generates files, and stores everything.
   */
  @Transactional
  @CheckAccess(entityType = EntityType.ROUTE, action = ActionType.CREATE)
  public RouteDto createRoute(String teamSlug, RouteRequest request, @Nullable Path gpxPath) {
    return doCreateRoute(teamSlug, request, gpxPath, null, null, null, false);
  }

  /**
   * As {@link #createRoute(String, RouteRequest, Path)}, for the promotion of a preview: {@code
   * copiedState} is the planner state of the preview, written with the track of the new route
   * (docs/LEDGER_*.md WEB-100, C4a). The track comes from the preview's original GPX, which is the
   * one derived from that state, so the two agree by construction.
   *
   * <p>{@code copiedSurfaces} are the surface documents of the preview, one per track, when they
   * describe its current tracks (C1b): the new route has the same tracks, so it keeps them until
   * its HD catch-up writes the surface again.
   */
  @Transactional
  @CheckAccess(entityType = EntityType.ROUTE, action = ActionType.CREATE)
  public RouteDto createRoute(
      String teamSlug,
      RouteRequest request,
      @Nullable Path gpxPath,
      @Nullable PlannerState copiedState,
      @Nullable List<@Nullable TrackSurfaceDocument> copiedSurfaces) {
    return doCreateRoute(teamSlug, request, gpxPath, copiedState, copiedSurfaces, null, false);
  }

  /**
   * As {@link #createRoute(String, RouteRequest, Path, PlannerState, List)}, also taking the
   * waypoints of the preview, which {@code original.gpx} does not carry (docs/LEDGER_*.md API-134):
   * they are placed again on the new route, unless the request has a list of its own.
   *
   * @param drawnPromotion the preview was drawn in the planner: the file it is rebuilt from is then
   *     a drawing, counted against the team's planner quota like one (docs/LEDGER_*.md BILL-10)
   */
  @Transactional
  @CheckAccess(entityType = EntityType.ROUTE, action = ActionType.CREATE)
  public RouteDto createRoute(
      String teamSlug,
      RouteRequest request,
      @Nullable Path gpxPath,
      @Nullable PlannerState copiedState,
      @Nullable List<@Nullable TrackSurfaceDocument> copiedSurfaces,
      @Nullable List<WaypointDraft> copiedWaypoints,
      boolean drawnPromotion) {
    return doCreateRoute(
        teamSlug, request, gpxPath, copiedState, copiedSurfaces, copiedWaypoints, drawnPromotion);
  }

  private RouteDto doCreateRoute(
      String teamSlug,
      RouteRequest request,
      @Nullable Path gpxPath,
      @Nullable PlannerState copiedState,
      @Nullable List<@Nullable TrackSurfaceDocument> copiedSurfaces,
      @Nullable List<WaypointDraft> copiedWaypoints,
      boolean drawnPromotion) {
    Team team = teamService.getTeam(teamSlug);
    User creator = pedalonsContext.getUser();

    validateVisibility(team, request);

    // Validate GPX file. A file wins over a planner state, which is then ignored, not even
    // validated.
    List<GeoPoint> routePoints = request.points();
    rejectPointsWithState(request);
    PlannerState requestedState = gpxPath == null ? request.plannerState() : null;
    if (gpxPath == null
        && requestedState == null
        && (routePoints == null || routePoints.isEmpty())) {
      throw new BusinessException(ErrorCode.GPX_EMPTY);
    }
    boolean counted =
        checkPlannerAllowed(team, gpxPath, routePoints, requestedState) || drawnPromotion;
    if (drawnPromotion) {
      plannerQuota.requireTeamRoom(team);
    }
    List<GeoPoint> statePoints =
        requestedState == null ? null : plannerStates.validateAndDerive(requestedState);

    // Before anything is stored: a malformed list is a 400 with nothing to undo
    WaypointPlan waypointPlan = creationPlan(request, copiedWaypoints);

    String slug = slugService.generateSlug(request.name(), team.getId(), routeRepository);

    // Create route entity
    Route route =
        new Route(creator, team, request.name(), slug, request.visibility(), request.surfaceType());

    route.setExcludedFromGenerator(Boolean.TRUE.equals(request.excludedFromGenerator()));

    // The parent first: refused with nothing stored, and written by the INSERT below, never
    // capped there since the distance is not known yet (capped when read, API-246).
    Route lineageParent = null;
    RouteLineageRequest lineage = request.lineage();
    if (lineage != null) {
      lineageParent =
          findReadableRoute(team, lineage.parentSlug())
              .orElseThrow(() -> new BusinessException(ErrorCode.ROUTE_LINEAGE_INVALID));
      route.setDerivedFromId(lineageParent.getId());
      route.setSharedWithParentM(lineage.sharedM());
    }

    // Persist to get ID for file storage
    routeRepository.persistAndFlush(route);
    // Before the GPX work: a refused tag is a 400 with nothing stored yet.
    tagService.replaceTags(route, request.tagIds());

    try {

      GpxDocument gpx;
      if (gpxPath != null) {
        gpx = gpxProcessingService.parseGpx(gpxPath);
      } else {
        gpx =
            gpxProcessingService.fromPoints(
                route.getName(), statePoints != null ? statePoints : routePoints);
      }
      // Phase 1: CPU + S3 (transaction suspended, DB connection released)
      ElevationQuality quality = elevationRefreshService.saveQuality();
      PlannerState savedState = requestedState != null ? requestedState : copiedState;
      GpxProcessingService.GpxProcessingResult gpxResult =
          gpxProcessingService.processGpxData(route, gpx, quality, waypointPlan, savedState);

      // Phase 2: DB persist (transaction resumed, short burst)
      TrackMetadata metadata = gpxProcessingService.persistGpxData(route, gpxResult);

      route.setDistance(metadata.distance());
      route.setElevationGain(metadata.elevationGain());
      route.setHilliness(metadata.hilliness());
      route.setElevationLoss(metadata.elevationLoss());
      route.setStart(metadata.start());
      route.setEnd(metadata.end());
      route.setWindDirection(getWindDirection(metadata));
      recordElevationQuality(route, quality, gpxResult);
      storePlannerState(route, savedState, gpxResult);
      storeCopiedSurfaces(route, copiedSurfaces, gpxResult);

      updateMedia(route, request.media());
      routeRepository.persist(route);
      takeOverVariants(team, route, request.takeOverVariants());
      contentChanges.emit(ChangeType.ROUTE, route.getId(), ChangeNature.CREATED);
      if (counted) {
        // Last, so the lock of the quota is held only until the commit that follows.
        plannerQuota.recordTeamSave(team, route.getId());
      }
      // A route just created: no sync row can hold it yet. Its parent is the one already loaded.
      return RouteDto.from(
          route,
          assetService,
          commentCountLookup.forEntity(route),
          tagsOf(route),
          RouteGpsSyncStatuses.NONE,
          detailPermissions(route),
          ListViewMode.FULL,
          RouteLastUses.NONE,
          lineageParent == null
              ? RouteLineages.NONE
              : new RouteLineages(Map.of(route.getId(), RouteLineageDto.of(lineageParent, route))),
          true,
          thumbnailService.extentToCome(route));
    } catch (Exception e) {
      gpxProcessingService.deleteRouteFiles(route);
      throw e;
    }
  }

  /**
   * The live route of the team with this slug that the caller may read: the same visibility as the
   * bulk, deleted ones left out (docs/LEDGER_*.md API-246).
   */
  private Optional<Route> findReadableRoute(Team team, String slug) {
    return routeRepository
        .findByTeamAndSlugs(
            pedalonsContext.getDomainId(),
            team.getId(),
            pedalonsContext.getUserIdNullable(),
            Set.of(slug),
            false,
            isPlatformAdmin())
        .stream()
        .findFirst();
  }

  /**
   * The realigned copy takes over the variants of its source (docs/LEDGER_*.md API-246): one native
   * update for the listed ones that are live variants of it, their shared length capped at what the
   * copy keeps. A source the caller cannot read, or none: nothing. No clause on the creator:
   * creating a route already requires organising the team, which allows editing any of its routes.
   */
  private void takeOverVariants(Team team, Route created, @Nullable RouteTakeOverRequest takeOver) {
    if (takeOver == null || takeOver.variantSlugs().isEmpty()) {
      return;
    }
    findReadableRoute(team, takeOver.fromRouteSlug())
        .ifPresent(from ->
            routeRepository.takeOverVariants(
                created.getId(),
                created.getDerivedFromId(),
                from.getId(),
                team.getId(),
                Set.copyOf(takeOver.variantSlugs()),
                takeOver.keptM()));
  }

  /**
   * The waypoints a new route gets (docs/LEDGER_*.md WEB-100, C3c): the request's list when it has
   * one (the file's <wpt> are then ignored), else the preview's it is promoted from, else those of
   * the file — a drawing has none.
   */
  private static WaypointPlan creationPlan(
      RouteRequest request, @Nullable List<WaypointDraft> copiedWaypoints) {
    if (request.waypoints() != null) {
      return new WaypointPlan(
          WaypointDrafts.fromRequest(request.waypoints(), List.of(), null), false);
    }
    if (copiedWaypoints != null) {
      return new WaypointPlan(copiedWaypoints, false);
    }
    return WaypointPlan.FROM_DOCUMENT;
  }

  /**
   * Refuse a drawn track when the team's planner is closed, or when the team's planner quota is
   * already spent (docs/LEDGER_*.md BILL-10), and tell whether the save counts against that quota.
   *
   * <p>The two sources are told apart the same way the processing below does it: a {@code gpxPath}
   * means an imported file and always wins, so points or a planner state only matter when no file
   * came with the request. This deliberately lives here and not in {@code RouteAccessChecker} — the
   * checker only ever sees the team slug and the entity slug, never the payload, so it cannot
   * distinguish a drawing from an import.
   */
  private boolean checkPlannerAllowed(
      Team team,
      @Nullable Path gpxPath,
      @Nullable List<GeoPoint> points,
      @Nullable PlannerState plannerState) {
    boolean hasPoints = points != null && !points.isEmpty();
    boolean drawing = plannerState != null || hasPoints;
    // Counted: what called the router. A state made of imported pieces only is not governed, as
    // a file is not (WEB-100, C4a).
    boolean counted =
        gpxPath == null && (hasPoints || (plannerState != null && plannerState.drawn()));
    if (counted) {
      plannerQuota.requireTeamRoom(team);
    }
    return counted;
  }

  /** Points and a planner state are two sources for one track: never both (WEB-100, C4a). */
  private static void rejectPointsWithState(RouteRequest request) {
    List<GeoPoint> points = request.points();
    if (request.plannerState() != null && points != null && !points.isEmpty()) {
      throw new BusinessException(ErrorCode.PLANNER_STATE_INVALID);
    }
  }

  /**
   * Writes the planner state on the one track just saved, with the revision token of this save: the
   * {@code file_id} of the original GPX. Nothing for a state without exactly one track.
   */
  private void storePlannerState(
      Route route, @Nullable PlannerState state, GpxProcessingService.GpxProcessingResult result) {
    if (state == null || route.getTracks().size() != 1) {
      return;
    }
    route
        .getTracks()
        .getFirst()
        .setPlannerState(new PlannerStateDocument(originalFileId(result), state));
  }

  /**
   * The surface of the tracks just saved (docs/LEDGER_*.md WEB-100, C1b), when the save computed
   * none (an HD save did): the documents of the preview this route is promoted from when they cover
   * every track, until the HD catch-up replaces them. No request: the catch-up is the one that
   * writes the surface (docs/LEDGER_*.md API-150).
   */
  private void storeCopiedSurfaces(
      Route route,
      @Nullable List<@Nullable TrackSurfaceDocument> copied,
      GpxProcessingService.GpxProcessingResult result) {
    if (result.surfaces() != null) {
      return;
    }
    List<GpxTrack> tracks = route.getTracks();
    if (copied != null
        && copied.size() == tracks.size()
        && copied.stream().allMatch(Objects::nonNull)) {
      for (int i = 0; i < tracks.size(); i++) {
        tracks.get(i).setSurfaces(Objects.requireNonNull(copied.get(i)));
      }
    }
  }

  private static long originalFileId(GpxProcessingService.GpxProcessingResult result) {
    return result.uploadedAssets().stream()
        .filter(pa -> pa.type() == AssetType.ROUTE_ORIGINAL_GPX)
        .findFirst()
        .orElseThrow()
        .fileId();
  }

  /**
   * Stamps the elevation state of a track just saved (PENDING or HD) and, for a fast one, asks for its HD
   * catch-up in the same transaction (docs/LEDGER_*.md API-131). The request carries the {@code
   * file_id} of the route's original GPX, which a later save of the track changes and a save of the
   * title does not (API-128). An HD save records the pipeline that computed it, unless it had to
   * fall back on part of the track: that profile is not what the version describes, and stays to
   * recompute (docs/LEDGER_*.md API-150). A fast one clears it, its profile being no pipeline's
   * HD one: the catch-up writes it, and one that gives up leaves the track to recompute.
   */
  private void recordElevationQuality(
      Route route, ElevationQuality quality, GpxProcessingService.GpxProcessingResult result) {
    if (quality != ElevationQuality.FAST) {
      route.setElevationState(ElevationState.HD);
      route.setElevationPipeline(
          result.fallbackAfterErrorKm() == 0 ? gpxProcessingService.hdPipeline() : null);
      return;
    }
    route.setElevationState(ElevationState.PENDING);
    route.setElevationPipeline(null);
    elevationRefreshService.requestRoute(route, originalFileId(result));
  }

  private static WindDirection getWindDirection(TrackMetadata metadata) {
    WindDirection windDirection = metadata.windDirection();
    if (windDirection == null) {
      return WindDirection.NORTH;
    }
    return windDirection;
  }

  /**
   * Update route metadata and optionally GPX file.
   */
  @Transactional
  @CheckAccess(entityType = EntityType.ROUTE, action = ActionType.UPDATE)
  public RouteDto updateRoute(
      String teamSlug, String slug, RouteRequest request, @Nullable Path gpxPath) {
    Team team = teamService.getTeam(teamSlug);
    Route route = findBySlug(team, slug);
    // Held until commit, phase 1 included (its connection stays with the suspended transaction):
    // the HD catch-up of ElevationRefreshService waits for this save, then sees its new original
    // and realigns, instead of bumping the versions under it (docs/LEDGER_*.md API-131).
    routeRepository.getEntityManager().lock(route, LockModeType.PESSIMISTIC_WRITE);

    // Before anything is cleared: this initialises the waypoints collection, and none may be
    // loaded between the clear of the tracks and their refill (HHH90032003). Docs/LEDGER_*.md
    // WEB-100, C3c: the waypoints are never cleared, they are updated and removed in place.
    List<GpxWaypoint> currentWaypoints = List.copyOf(route.getWaypoints());

    validateVisibility(team, request);
    // Not TEAM while a ride or a trip visible outside the team uses it: refused with the list of
    // those usages, never closed with it (docs/LEDGER_*.md API-176, decision D6).
    routeVisibilityCompatibility.requireNoNonTeamUse(route, request.visibility());
    rejectPointsWithState(request);
    // A file wins over a planner state, which is then ignored, not even validated.
    PlannerState requestedState = gpxPath == null ? request.plannerState() : null;
    boolean counted = checkPlannerAllowed(team, gpxPath, request.points(), requestedState);

    // Update basic metadata
    route.setName(request.name());
    route.setSurfaceType(request.surfaceType());
    // Omitted: left as it is, an older client must not untick the box on every save (API-198)
    if (request.excludedFromGenerator() != null) {
      route.setExcludedFromGenerator(request.excludedFromGenerator());
    }
    route.setVisibility(request.visibility());
    route.setDateTime(Instant.now());
    // Before the GPX work, for the same reason as on creation.
    tagService.replaceTags(route, request.tagIds());

    // Read before the try below: a file refused here (unparseable, or too long — SEC-6) keeps its
    // own error code instead of being wrapped as GPX_FAILURE by the catch.
    GpxDocument gpx = null;
    if (gpxPath != null) {
      gpx = gpxProcessingService.parseGpx(gpxPath);
    } else if (requestedState != null) {
      gpx =
          gpxProcessingService.fromPoints(
              route.getName(), plannerStates.validateAndDerive(requestedState));
    } else {
      List<GeoPoint> points = request.points();
      if (points != null && !points.isEmpty()) {
        gpx = gpxProcessingService.fromPoints(route.getName(), points);
      }
    }

    // Outside the try: a malformed list is a 400, not a GPX_FAILURE. Before the clear below too: it
    // reads the tracks being replaced.
    WaypointPlan waypointPlan =
        gpx == null ? null : updatePlan(request, gpxPath, route, currentWaypoints);

    try {
      // If GPX file provided, update track and climbs
      if (gpx != null) {
        // The asset rows are kept and given the new files by persistGpxData (docs/LEDGER_*.md
        // API-128); a rollback restores them and the transaction synchronizations clean the files.
        route.getTracks().clear();

        // Phase 1: CPU + S3 (transaction suspended, DB connection released)
        ElevationQuality quality = elevationRefreshService.saveQuality();
        GpxProcessingService.GpxProcessingResult gpxResult =
            gpxProcessingService.processGpxData(
                route, gpx, quality, Objects.requireNonNull(waypointPlan), requestedState);

        // Phase 2: DB persist (transaction resumed, short burst)
        TrackMetadata metadata = gpxProcessingService.persistGpxData(route, gpxResult);

        route.setDistance(metadata.distance());
        route.setElevationGain(metadata.elevationGain());
        route.setHilliness(metadata.hilliness());
        route.setElevationLoss(metadata.elevationLoss());
        route.setStart(metadata.start());
        route.setEnd(metadata.end());
        route.setWindDirection(getWindDirection(metadata));
        recordElevationQuality(route, quality, gpxResult);
        // The new tracks carry no state of their own: the old state left with the old tracks
        // (WEB-100, C4a). A state is only written when this save was made of one.
        storePlannerState(route, requestedState, gpxResult);
      }
    } catch (Exception e) {
      throw new BusinessException(ErrorCode.GPX_FAILURE, e);
    }
    if (counted) {
      // Outside the try, so a spent quota is not wrapped as GPX_FAILURE; each redraw counts one.
      plannerQuota.recordTeamSave(team, route.getId());
    }
    if (gpx != null) {
      // A new track is a new distance: every ride, group and stage riding it ends at another time
      // (docs/LEDGER_*.md API-85).
      publicationEndCalculator.refreshUsersOf(route);
      // The length shared with its parent had a meaning for the old track only; its variants keep
      // theirs (docs/LEDGER_*.md API-246).
      routeRepository.clearLineage(route.getId());
      route.setDerivedFromId(null);
      route.setSharedWithParentM(null);
    } else if (request.waypoints() != null) {
      replaceWaypointsOnly(team, route, request.waypoints(), currentWaypoints);
    }

    updateMedia(route, request.media());
    routeRepository.persist(route);
    // A new track also replans the weather and redraws the thumbnails of the rides and trips that
    // use the route (docs/LEDGER_*.md API-242), without waiting for the HD write.
    contentChanges.emit(
        ChangeType.ROUTE, route.getId(), gpx != null ? ChangeNature.TRACK : ChangeNature.EDITED);
    // Not reported: a new GPX is only planned again by the next sync pass, so the rows read now
    // would still describe the old one (docs/LEDGER_*.md API-120). The detail tells.
    CallerRoles callerRoles = callerRolesLookup.callerRoles(route.getTeam().getId());
    return RouteDto.from(
        route,
        assetService,
        commentCountLookup.forEntity(route),
        tagsOf(route),
        RouteGpsSyncStatuses.NONE,
        detailPermissions(callerRoles, route.getTeam(), List.of(route.getId())),
        ListViewMode.FULL,
        RouteLastUses.NONE,
        routeLineageLookup.forPage(List.of(route), lineageVisibility()),
        callerRoles.seesMembers(route.getTeam().getId()),
        thumbnailService.extentToCome(route));
  }

  /**
   * The waypoints placed on a track that is replaced (docs/LEDGER_*.md WEB-100, C3c): the request's
   * list when it has one; else, for a new file, the author's waypoints kept and the file's own
   * replacing the imported ones; else (a redrawn track) all of them, placed again. Without a list
   * the old track goes with them: they keep their distance when the new one only extends it
   * (docs/LEDGER_*.md API-334).
   */
  private static WaypointPlan updatePlan(
      RouteRequest request, @Nullable Path gpxPath, Route route, List<GpxWaypoint> current) {
    Float previousDistance = route.getDistance();
    if (request.waypoints() != null) {
      return new WaypointPlan(
          WaypointDrafts.fromRequest(
              request.waypoints(), WaypointDrafts.knownOf(current), previousDistance),
          false);
    }
    TrackAxis previousAxis =
        TrackAxis.ofTracks(
            route.getTracks().stream().sorted(Comparator.comparing(GpxTrack::getId)).toList());
    if (gpxPath != null) {
      return new WaypointPlan(
          WaypointDrafts.fromRows(
              current, previousDistance, w -> w.getOrigin() == WaypointOrigin.AUTHOR),
          true,
          previousAxis);
    }
    return new WaypointPlan(
        WaypointDrafts.fromRows(current, previousDistance, w -> true), false, previousAxis);
  }

  /**
   * Replaces the waypoints of a route whose track did not change: the filtered GPX and the FIT are
   * written again from the stored track, nothing else is touched (no original, no thumbnail, no
   * elevation request). A list equal to the stored one writes nothing at all, so a save
   * of the title alone sends no route to the GPS services again.
   */
  private void replaceWaypointsOnly(
      Team team, Route route, List<WaypointRequest> requested, List<GpxWaypoint> current) {
    List<GpxTrack> tracks =
        route.getTracks().stream().sorted(Comparator.comparing(GpxTrack::getId)).toList();
    List<AnchoredWaypoint> anchored =
        WaypointAnchoring.anchor(
            TrackAxis.ofTracks(tracks),
            WaypointDrafts.fromRequest(requested, WaypointDrafts.knownOf(current), null));
    if (WaypointRows.sameContent(current, anchored, true)) {
      return;
    }
    if (tracks.stream().allMatch(t -> t.getTrackPoints().isEmpty())) {
      // No stored track (legacy data): no file to write, every waypoint is off the track
      WaypointRows.apply(route, anchored, pedalonsContext.getUser());
      return;
    }
    List<GpxProcessingService.StoredTrack> stored =
        tracks.stream()
            .map(t -> new GpxProcessingService.StoredTrack(t.getName(), t.getTrackPoints()))
            .toList();
    GpxProcessingService.WaypointFiles files =
        gpxProcessingService.rewriteWaypointFiles(team, route.getName(), stored, anchored);
    WaypointRows.apply(route, anchored, pedalonsContext.getUser());
    gpxProcessingService.applyWaypointFiles(route, files);
  }

  /**
   * The planner state of a route, for its edit page (docs/LEDGER_*.md WEB-100, C4a). Null when there
   * is none to read back: never saved with one, or saved since by a path that does not carry it (its
   * revision token no longer matches the original GPX), or several tracks.
   */
  @Transactional
  @CheckAccess(entityType = EntityType.ROUTE, action = ActionType.UPDATE)
  public PlannerStateResponse getPlannerState(String teamSlug, String slug) {
    Team team = teamService.getTeam(teamSlug);
    Route route = findBySlug(team, slug);
    return new PlannerStateResponse(readPlannerState(route));
  }

  /**
   * The planner state of {@code route} when it still describes its track, else null — what {@link
   * #getPlannerState} answers, without its access check: for a caller that already checked its own
   * (a copy of the route, docs/LEDGER_*.md API-179, API-180). Two queries.
   */
  public @Nullable PlannerState readPlannerState(Route route) {
    List<@Nullable PlannerStateDocument> documents =
        gpxTrackRepository.findPlannerStates(route.getId());
    if (documents.size() != 1 || documents.getFirst() == null) {
      return null;
    }
    PlannerStateDocument document = documents.getFirst();
    Long current = assetRepository.findCurrentFileId(route.getId(), AssetType.ROUTE_ORIGINAL_GPX);
    if (current == null || current != document.trackRevision()) {
      return null;
    }
    return document.state();
  }

  @CheckAccess(entityType = EntityType.ROUTE, action = ActionType.UPDATE)
  @Transactional
  public RouteDetailDto updateSlug(String teamSlug, String slug, String newSlug) {
    Team team = teamService.getTeam(teamSlug);
    RouteDetailDto updated = super.updateSlug(team, slug, newSlug);
    if (!updated.slug().equals(slug)) {
      // Every later signal carries the new slug: a page open under the old one learns the move
      // (docs/LEDGER_*.md API-260).
      contentChanges.emit(
          ContentChange.slugChanged(ChangeType.ROUTE, TsidUtils.toLong(updated.id()), slug));
    }
    return updated;
  }

  /**
   * List routes for a team with pagination, filtering, and access control.
   */
  @CheckAccess(entityType = EntityType.ROUTE, action = ActionType.LIST)
  public RouteListResponse getRoutes(String teamSlug, RouteSearchParams params) {
    Team team = teamService.getTeam(teamSlug);
    if (params.sortBy() == RouteSortBy.LAST_USED) {
      CallerRoles caller = memberNamesVisibility.callerRoles(team.getId());
      if (!caller.platformAdmin() && !caller.moderates(team.getId())) {
        throw lastUsedRefused();
      }
    }
    return getRoutesWithTeamIds(
        Set.of(team.getId()),
        pedalonsContext.getUserNullable(),
        params,
        !params.excludeDeleted() && isIncludeDeleted(team),
        tagFilter(team, params));
  }

  /**
   * The team's latest routes for its dashboard, compact rows, deleted ones left out whatever the
   * caller's role — unlike {@link #getRoutes}, which shows an administrator the deleted ones too.
   *
   * <p>No {@code @CheckAccess}: the dashboard has already established that the caller may read the
   * team (a visitor too, docs/LEDGER_*.md API-86); the visibility rules of the query apply row by
   * row, a visitor's included.
   */
  public RouteListResponse listTeamSection(Team team, int size) {
    return getRoutesWithTeamIds(
        Set.of(team.getId()),
        pedalonsContext.getUserNullable(),
        RouteSearchParams.builder().page(0).size(size).view(ListViewMode.COMPACT).build(),
        false,
        null);
  }

  /** 400 on field sortBy: a sort silently ignored would show another order than the one asked. */
  private static ValidationException lastUsedRefused() {
    return new ValidationException(
        ErrorCode.VALIDATION,
        new ErrorValidationDetails(
            List.of(
                new FieldError(
                    "sortBy",
                    "LAST_USED is only offered on a team's list, to its organisers and"
                        + " administrators"))),
        null);
  }

  /**
   * List all routes across all accessible teams with pagination, filtering, and access control.
   */
  @CheckAccess(entityType = EntityType.ROUTE, action = ActionType.LIST_ALL_TEAMS)
  public RouteListResponse getAllRoutes(RouteSearchParams params) {
    if (params.sortBy() == RouteSortBy.LAST_USED) {
      throw lastUsedRefused();
    }
    return getRoutesWithTeamIds(null, pedalonsContext.getUserNullable(), params, false, null);
  }

  /**
   * How many routes {@link #getRoutes} would list, without listing them.
   *
   * <p>Built from the same {@link RouteQuery} as the listing, so the two can never disagree: a
   * filter added to one is a filter the other gets for free.
   */
  @CheckAccess(entityType = EntityType.ROUTE, action = ActionType.LIST)
  public CountResponse countRoutes(String teamSlug, RouteSearchParams params) {
    Team team = teamService.getTeam(teamSlug);
    return new CountResponse(
        routeRepository.countMatching(
            listQuery(
                Set.of(team.getId()),
                pedalonsContext.getUserNullable(),
                params,
                isIncludeDeleted(team),
                tagFilter(team, params))));
  }

  /** How many routes {@link #getAllRoutes} would list, without listing them. */
  @CheckAccess(entityType = EntityType.ROUTE, action = ActionType.LIST_ALL_TEAMS)
  public CountResponse countAllRoutes(RouteSearchParams params) {
    return new CountResponse(
        routeRepository.countMatching(
            listQuery(null, pedalonsContext.getUserNullable(), params, false, null)));
  }

  /**
   * Vector tile of a team's routes, subject to the same access control as {@link #getRoutes}.
   */
  @CheckAccess(entityType = EntityType.ROUTE, action = ActionType.LIST)
  public byte[] getRoutesTile(String teamSlug, RouteSearchParams params, int z, int x, int y) {
    Team team = teamService.getTeam(teamSlug);
    return tile(Set.of(team.getId()), params, tagFilter(team, params), z, x, y);
  }

  /**
   * Heat tile of a team's routes, each weighted by the rides and trips that rode it
   * (docs/LEDGER_*.md API-216). Same filters and access control as {@link #getRoutesTile}, plus:
   * members and platform admins only, since the weight counts the team's own rides, which may be
   * visible to members only — the same rule as the member names. Anyone else gets a 403 rather than
   * an empty tile, which the browser would cache as the truth.
   */
  @CheckAccess(entityType = EntityType.ROUTE, action = ActionType.LIST)
  public byte[] getRoutesHeatTile(String teamSlug, RouteSearchParams params, int z, int x, int y) {
    Team team = teamService.getTeam(teamSlug);
    if (!memberNamesVisibility.canSeeNames(team.getId())) {
      throw new ForbiddenException();
    }
    return routeRepository.heatTile(
        aggregateQuery(Set.of(team.getId()), params, tagFilter(team, params)),
        z,
        x,
        y,
        Instant.now());
  }

  /**
   * Vector tile of the routes of every accessible team, subject to the same access control as
   * {@link #getAllRoutes}.
   */
  @CheckAccess(entityType = EntityType.ROUTE, action = ActionType.LIST_ALL_TEAMS)
  public byte[] getAllRoutesTile(RouteSearchParams params, int z, int x, int y) {
    return tile(null, params, null, z, x, y);
  }

  /**
   * Bounding box of a team's routes, subject to the same access control as {@link #getRoutes}.
   */
  @CheckAccess(entityType = EntityType.ROUTE, action = ActionType.LIST)
  public RouteBoundsResponse getRoutesBounds(String teamSlug, RouteSearchParams params) {
    Team team = teamService.getTeam(teamSlug);
    return new RouteBoundsResponse(
        routeRepository.bounds(
            aggregateQuery(Set.of(team.getId()), params, tagFilter(team, params))));
  }

  /**
   * Bounding box of the routes of every accessible team, subject to the same access control as
   * {@link #getAllRoutes}.
   */
  @CheckAccess(entityType = EntityType.ROUTE, action = ActionType.LIST_ALL_TEAMS)
  public RouteBoundsResponse getAllRoutesBounds(RouteSearchParams params) {
    return new RouteBoundsResponse(routeRepository.bounds(aggregateQuery(null, params, null)));
  }

  private byte[] tile(
      @Nullable Set<Long> teamIds,
      RouteSearchParams params,
      @Nullable Set<Long> tagIds,
      int z,
      int x,
      int y) {
    return routeRepository.mvtTile(aggregateQuery(teamIds, params, tagIds), z, x, y);
  }

  /**
   * The resolved {@code ?tags=} filter of a team's route list, tile, bounds or count — one
   * resolution for all four, so the map and the list it sits beside agree. The cross-team
   * endpoints never filter on a tag (plan D7) and pass null instead.
   */
  private @Nullable Set<Long> tagFilter(Team team, RouteSearchParams params) {
    List<String> tags = params.tags();
    if (tags == null || tags.isEmpty()) {
      return null;
    }
    return tagService.resolveFilter(team, TagTarget.ROUTE, tags);
  }

  private ContentTags tagsOf(Route route) {
    return tagLookup.forContents(List.of(route.getId()));
  }

  /**
   * The query behind the tile and the bounds: both fold every matching route into a single row. The
   * sort and the pagination of {@code params} are therefore deliberately dropped — an {@code ORDER
   * BY} would break an aggregate projection, and neither answer is paginated.
   */
  private RouteQuery aggregateQuery(
      @Nullable Set<Long> teamIds, RouteSearchParams params, @Nullable Set<Long> tagIds) {
    User user = pedalonsContext.getUserNullable();
    return RouteQuery.builder()
        .domainId(pedalonsContext.getDomainId())
        .pinnedTeamId(pedalonsContext.getPinnedTeamIdNullable())
        .userId(user == null ? null : user.getId())
        .teamIds(teamIds)
        .search(params.search())
        .minRole(params.minRole())
        .minDistance(params.minDistance())
        .maxDistance(params.maxDistance())
        .minElevationGain(params.minElevationGain())
        .maxElevationGain(params.maxElevationGain())
        .hilliness(params.hilliness())
        .surfaceTypes(params.surfaceTypes())
        .windDirection(params.windDirection())
        .nearLat(params.nearLat())
        .nearLon(params.nearLon())
        .nearRadius(params.nearRadius())
        .nearType(params.nearType())
        .tagIds(tagIds)
        .includeDeleted(false)
        .platformAdmin(isPlatformAdmin())
        .build();
  }

  /**
   * The query behind the paginated listing and behind the count — one builder, so the "Voir N
   * parcours" figure and the list it opens are answering the same question.
   */
  private RouteQuery listQuery(
      @Nullable Set<Long> teamIds,
      @Nullable User user,
      RouteSearchParams params,
      boolean includeDeleted,
      @Nullable Set<Long> tagIds) {
    return RouteQuery.builder()
        .domainId(pedalonsContext.getDomainId())
        .pinnedTeamId(pedalonsContext.getPinnedTeamIdNullable())
        .userId(user == null ? null : user.getId())
        .teamIds(teamIds)
        .search(params.search())
        .updatedSince(params.updatedSince())
        .page(params.page())
        .size(params.size())
        .minRole(params.minRole())
        .minDistance(params.minDistance())
        .maxDistance(params.maxDistance())
        .minElevationGain(params.minElevationGain())
        .maxElevationGain(params.maxElevationGain())
        .hilliness(params.hilliness())
        .surfaceTypes(params.surfaceTypes())
        .windDirection(params.windDirection())
        .nearLat(params.nearLat())
        .nearLon(params.nearLon())
        .nearRadius(params.nearRadius())
        .nearType(params.nearType())
        .tagIds(tagIds)
        .sortBy(params.sortBy())
        .sortDir(params.sortDir())
        .lastUsedExceptRide(params.lastUsedExceptRide())
        .includeDeleted(includeDeleted)
        .platformAdmin(isPlatformAdmin())
        .build();
  }

  private RouteListResponse getRoutesWithTeamIds(
      @Nullable Set<Long> teamIds,
      @Nullable User user,
      RouteSearchParams params,
      boolean includeDeleted,
      @Nullable Set<Long> tagIds) {
    PedalonsPage<Route> routes =
        routeRepository.find(listQuery(teamIds, user, params, includeDeleted, tagIds));
    // Two queries for the whole page — the comment count of a list row must not cost a round-trip
    // per row, and it is only filled in for teams this caller belongs to.
    CommentCounts commentCounts = commentCountLookup.forEntities(routes.items());
    // One more for the tags of the whole page, cross-team lists included (plan D7: shown there,
    // just not filterable).
    ContentTags tags = tagLookup.forContents(routes.items().stream().map(Route::getId).toList());
    // At most two more for where the page's routes stand at the caller's synced services
    // (docs/LEDGER_*.md API-120), none for a visitor.
    RouteGpsSyncStatuses gpsSync =
        gpsSyncLookup.forRoutes(routes.items().stream().map(Route::getId).toList());
    // One more for the caller's role in the page's teams, the permissions block of every row
    // (docs/LEDGER_*.md API-176); none for a visitor or a platform admin.
    CallerRoles pageCaller =
        memberNamesVisibility.callerRoles(
            routes.items().stream().map(r -> r.getTeam().getId()).distinct().toList());
    ContentPermissions permissions = ContentPermissions.forList(pageCaller);
    // One more, only for the rows of teams the caller organises or administers
    // (docs/LEDGER_*.md API-232).
    RouteLastUses lastUses =
        routeLastUseLookup.forPage(routes.items(), pageCaller, params.lastUsedExceptRide());
    // And at most one for the parents of the variants of the page (docs/LEDGER_*.md API-246).
    RouteLineages lineages =
        routeLineageLookup.forPage(
            routes.items(), listQuery(teamIds, user, params, includeDeleted, tagIds));
    List<RouteDto> dtos =
        routes.items().stream()
            .map(route ->
                RouteDto.from(
                    route,
                    assetService,
                    commentCounts,
                    tags,
                    gpsSync,
                    permissions,
                    params.view(),
                    lastUses,
                    lineages,
                    pageCaller.seesMembers(route.getTeam().getId())))
            .toList();
    return new RouteListResponse(dtos, routes.total(), params.page(), params.size());
  }

  /**
   * Delete route (soft delete).
   */
  @Transactional
  @CheckAccess(entityType = EntityType.ROUTE, action = ActionType.DELETE)
  public void deleteRoute(String teamSlug, String slug) {
    Team team = teamService.getTeam(teamSlug);
    Route route = findBySlug(team, slug);

    route.setDeleted(true);
    routeRepository.persist(route);
    contentChanges.emit(ChangeType.ROUTE, route.getId(), ChangeNature.DELETED);
    // A deleted route no longer gives its length: every ride, group and stage on it falls back to
    // the default duration (docs/LEDGER_*.md API-87).
    publicationEndCalculator.refreshUsersOf(route);
  }

  @CheckAccess(entityType = EntityType.ROUTE, action = ActionType.DELETE)
  @Transactional
  public void purgeRoute(String teamSlug, String slug) {
    Team team = teamService.getTeam(teamSlug);
    Route route = findForPurge(team, slug, true);
    // After the lock: a group committed onto the route meanwhile is seen here.
    routeUsageLookup.requireUnused(team, route);
    // Announced before the rows go: the notification is built by loading the object (the trash
    // of another organizer drops the line, docs/LEDGER_*.md API-260).
    contentChanges.emit(ChangeType.ROUTE, route.getId(), ChangeNature.DELETED);
    purge.purgeSatellites(
        team, List.of(route.getId()), ReportTargetType.ROUTE, null, route.getId(), List.of());
    purge.deleteManualGpsSyncs(route.getId());
    purge.remove(route, "Route");
  }

  @CheckAccess(entityType = EntityType.ROUTE, action = ActionType.DELETE)
  @Transactional
  public RouteDetailDto undeleteRoute(String teamSlug, String slug) {
    Team team = teamService.getTeam(teamSlug);
    Route route = findBySlugIncludeDeleted(team, slug);
    requireNotRemovedByModeration(route);
    route.setDeleted(false);
    routeRepository.persist(route);
    contentChanges.emit(ChangeType.ROUTE, route.getId(), ChangeNature.RESTORED);
    // And a restored one gives it back (docs/LEDGER_*.md API-87).
    publicationEndCalculator.refreshUsersOf(route);
    return toDto(route);
  }

  @Override
  protected void updateMedia(TeamEntity teamEntity, @Valid MediaDto mediaDto) {
    super.updateMedia(teamEntity, mediaDto);
    Route route = (Route) teamEntity;
    for (Asset asset : teamEntity.getAssets()) {
      switch (asset.getType()) {
        case ROUTE_ORIGINAL_GPX, ROUTE_FILTERED_GPX -> asset.setFileName(route.getSlug() + ".gpx");
        case ROUTE_FIT -> asset.setFileName(route.getSlug() + ".fit");
          // Not the thumbnails: their drawing names them. Writing their rows here, the route's
          // being
          // held, would deadlock with a drawing in progress (docs/LEDGER_*.md OPS-78)
      }
      assetRepository.persist(asset);
    }
  }
}
