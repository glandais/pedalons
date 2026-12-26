package fr.pedalons.service.device;

import fr.pedalons.domain.gps.GpsServiceConnection;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.team.UserTeam;
import fr.pedalons.dto.device.response.DeviceRegisteredGroupDto;
import fr.pedalons.dto.device.response.DeviceRegisteredStageDto;
import fr.pedalons.dto.device.response.DeviceRideDto;
import fr.pedalons.dto.device.response.DeviceRideEntryDto;
import fr.pedalons.dto.device.response.DeviceRouteDto;
import fr.pedalons.dto.device.response.DeviceRouteSyncStatusDto;
import fr.pedalons.dto.device.response.DeviceRoutesResponse;
import fr.pedalons.dto.device.response.DeviceUserStatusResponse;
import fr.pedalons.enums.EntityType;
import fr.pedalons.enums.GpsServiceType;
import fr.pedalons.enums.Status;
import fr.pedalons.infrastructure.exception.NotFoundException;
import fr.pedalons.repository.common.TeamEntityQueryBasic;
import fr.pedalons.repository.gps.GpsServiceConnectionRepository;
import fr.pedalons.repository.ride.RegisteredGroupRow;
import fr.pedalons.repository.ride.RideParticipationRepository;
import fr.pedalons.repository.ride.RideRepository;
import fr.pedalons.repository.route.RouteQuery;
import fr.pedalons.repository.route.RouteRepository;
import fr.pedalons.repository.team.UserTeamRepository;
import fr.pedalons.repository.trip.RegisteredStageRow;
import fr.pedalons.repository.trip.TripParticipationRepository;
import fr.pedalons.service.gps.sync.GpsRouteSyncService;
import fr.pedalons.service.gps.sync.GpsRouteSyncService.RouteSyncStatus;
import fr.pedalons.service.publication.PublicationEndCalculator;
import fr.pedalons.service.route.GpxProcessingService;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.annotation.Logged;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.io.InputStream;
import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.geolatte.geom.G2D;
import org.geolatte.geom.Point;
import org.jspecify.annotations.Nullable;

/**
 * Unified service for aggregating routes for device applications (Garmin, Karoo, etc.). Returns
 * upcoming rides (D-1 to D+7) with their route entries, and latest standalone routes independently;
 * the groups the user is registered in, and — for a device that asks — the stages of the trips they
 * are registered for.
 */
@ApplicationScoped
public class DeviceRouteService {

  private static final int LATEST_ROUTES_PER_TEAM = 10;

  /**
   * Karoo System Service caps HTTP responses at 100KB (see karoo/CLAUDE.md). Per-team limits alone
   * don't bound the response: a user in many teams, or with one very active team, can still blow
   * past that cap once every membership's rides and routes are concatenated. These caps apply to
   * the merged, sorted lists so the payload stays bounded regardless of team count.
   */
  private static final int MAX_RIDES_IN_RESPONSE = 20;

  private static final int MAX_ROUTES_IN_RESPONSE = 20;

  private static final int MAX_REGISTERED_GROUPS_IN_RESPONSE = 20;

  /** A group that left up to this long ago is still listed: the ride may be under way. */
  private static final Duration REGISTERED_GROUPS_PAST = Duration.ofHours(12);

  private static final Duration REGISTERED_GROUPS_AHEAD = Duration.ofDays(7);

  /** Same bound as the groups: each row is about as heavy (see the 100KB cap above). */
  private static final int MAX_REGISTERED_STAGES_IN_RESPONSE = 20;

  @Inject PedalonsQueryContext pedalonsContext;
  @Inject UserTeamRepository userTeamRepository;
  @Inject RideRepository rideRepository;
  @Inject RouteRepository routeRepository;
  @Inject RideParticipationRepository rideParticipationRepository;
  @Inject TripParticipationRepository tripParticipationRepository;
  @Inject GpsServiceConnectionRepository gpsServiceConnectionRepository;
  @Inject GpxProcessingService gpxProcessingService;
  @Inject GpsRouteSyncService gpsRouteSyncService;

  /**
   * Internal record for sorting routes while keeping DTO separate.
   *
   * @param teamRank the route's place among its team's, 0 for the latest
   */
  private record RankedRoute(
      DeviceRouteDto dto,
      @Nullable Double distanceFromUser,
      int teamRank,
      Instant dateTime,
      Long routeId) {}

  /**
   * Nearest first. Without a position every distance is equal, and the teams take turns: the latest
   * route of each, then the second of each… so that the cap on the merged list never leaves a team
   * out (docs/LEDGER_*.md API-324). Sorting by date alone would, as soon as two teams are more
   * active than the third. Date and id settle the rest, as in the query, so that the order does not
   * depend on the memberships'.
   */
  private static final Comparator<RankedRoute> ROUTE_ORDER =
      Comparator.<RankedRoute>comparingDouble(
              r -> r.distanceFromUser() != null ? r.distanceFromUser() : Double.MAX_VALUE)
          .thenComparingInt(RankedRoute::teamRank)
          .thenComparing(RankedRoute::dateTime, Comparator.reverseOrder())
          .thenComparing(RankedRoute::routeId, Comparator.reverseOrder());

  /**
   * Get rides and routes for the authenticated user. Rides contain route entries from upcoming rides
   * (D-1 to D+7). Routes are the latest standalone routes per team. Both lists are independent.
   *
   * @param lat User's latitude (optional, for proximity sorting)
   * @param lon User's longitude (optional, for proximity sorting)
   * @param stages whether to add {@code registeredStages}, the upcoming stages of the trips the
   *     user is registered for; without it the field is absent, not empty, so the response of a
   *     device that does not ask is unchanged (docs/LEDGER_*.md API-168)
   * @param details whether each registered group also carries its team's name, the ride's start
   *     place, status and estimated arrival — and whether the groups of a cancelled ride are listed
   *     at all (docs/LEDGER_*.md API-194); same rule, absent without it
   * @return Response with rides and routes lists
   */
  @Logged
  public DeviceRoutesResponse getRoutesForUser(
      @Nullable Double lat, @Nullable Double lon, boolean stages, boolean details) {
    Long userId = pedalonsContext.getUserId();
    List<UserTeam> memberships = userTeamRepository.findByUserId(userId);

    if (memberships.isEmpty()) {
      return DeviceRoutesResponse.builder()
          .rides(List.of())
          .routes(List.of())
          .registeredGroups(List.of())
          .registeredStages(stages ? List.of() : null)
          .build();
    }

    Instant now = Instant.now();
    Instant from = now.minus(1, ChronoUnit.DAYS);
    Instant to = now.plus(7, ChronoUnit.DAYS);

    List<DeviceRideDto> allRides = new ArrayList<>();
    List<RankedRoute> allRoutes = new ArrayList<>();

    for (UserTeam membership : memberships) {
      Team team = membership.getTeam();
      Long teamId = team.getId();
      Set<Long> teamIds = Set.of(teamId);

      // Rides: D-1 to D+7 with route entries
      List<DeviceRideDto> teamRides = getRidesWithEntries(teamIds, userId, from, to);
      allRides.addAll(teamRides);

      // Routes: latest per team (independent of rides)
      List<RankedRoute> teamRoutes = getLatestRoutes(teamIds, userId, lat, lon);
      allRoutes.addAll(teamRoutes);
    }

    // Sort rides by proximity to current time
    allRides.sort(
        Comparator.comparingLong(r ->
            r.startDateTime() != null
                ? Math.abs(r.startDateTime().toEpochMilli() - now.toEpochMilli())
                : Long.MAX_VALUE));

    allRoutes.sort(ROUTE_ORDER);

    List<DeviceRouteDto> routes =
        allRoutes.stream().map(RankedRoute::dto).collect(Collectors.toList());

    List<DeviceRideDto> boundedRides =
        allRides.size() > MAX_RIDES_IN_RESPONSE
            ? allRides.subList(0, MAX_RIDES_IN_RESPONSE)
            : allRides;
    List<DeviceRouteDto> boundedRoutes =
        routes.size() > MAX_ROUTES_IN_RESPONSE ? routes.subList(0, MAX_ROUTES_IN_RESPONSE) : routes;

    return DeviceRoutesResponse.builder()
        .rides(boundedRides)
        .routes(boundedRoutes)
        .registeredGroups(getRegisteredGroups(userId, now, details))
        .registeredStages(stages ? getRegisteredStages(userId, now) : null)
        .build();
  }

  /**
   * The stages of the trips the user is registered for, leaving between 12 hours ago and 7 days
   * ahead — the groups' window, applied to each stage's own departure — earliest first, each with
   * its own route and where that route stands at the user's GPS services. Two queries whatever
   * their number, as {@link #getRegisteredGroups}.
   */
  private List<DeviceRegisteredStageDto> getRegisteredStages(Long userId, Instant now) {
    Long domainId = pedalonsContext.getDomainId();
    List<RegisteredStageRow> rows =
        tripParticipationRepository.findUpcomingRegisteredStages(
            domainId,
            userId,
            pedalonsContext.getPinnedTeamIdNullable(),
            now.minus(REGISTERED_GROUPS_PAST),
            now.plus(REGISTERED_GROUPS_AHEAD),
            MAX_REGISTERED_STAGES_IN_RESPONSE);
    Set<Long> routeIds = rows.stream().map(RegisteredStageRow::routeId).collect(Collectors.toSet());
    Map<Long, List<RouteSyncStatus>> statuses =
        gpsRouteSyncService.findRouteStatuses(domainId, userId, routeIds);
    return rows.stream()
        .map(row -> toRegisteredStage(row, statuses.getOrDefault(row.routeId(), List.of())))
        .toList();
  }

  private static DeviceRegisteredStageDto toRegisteredStage(
      RegisteredStageRow row, List<RouteSyncStatus> statuses) {
    Float distance = row.routeDistance();
    Float elevationGain = row.routeElevationGain();
    return DeviceRegisteredStageDto.builder()
        .teamSlug(row.teamSlug())
        .tripSlug(row.tripSlug())
        .tripName(row.tripName())
        .stageName(row.stageName())
        .routeSlug(row.routeSlug())
        .routeName(row.routeName())
        .distance(distance != null ? distance : 0f)
        .elevationGain(elevationGain != null ? elevationGain : 0f)
        .startDateTime(row.stageStartAt())
        .timezone(row.timezone())
        .startPlaceName(row.startPlaceName())
        .endPlaceName(row.endPlaceName())
        .syncStatuses(toSyncStatuses(statuses))
        .teamName(row.teamName())
        .status(row.tripStatus())
        .endDateTime(
            row.stageEndAt() != null
                ? row.stageEndAt()
                : row.stageStartAt().plus(PublicationEndCalculator.DEFAULT_DURATION))
        .build();
  }

  private static List<DeviceRouteSyncStatusDto> toSyncStatuses(List<RouteSyncStatus> statuses) {
    return statuses.stream()
        .sorted(Comparator.comparing(RouteSyncStatus::serviceType))
        .map(st -> new DeviceRouteSyncStatusDto(st.serviceType(), st.state()))
        .toList();
  }

  /**
   * The groups the user is registered in, leaving between 12 hours ago and 7 days ahead, earliest
   * first, each with the route a device loads for it: the group's own, the ride's when it has none;
   * a group with neither is left out, there is nothing to load. Each carries where its route stands
   * at the user's GPS services (docs/LEDGER_*.md API-121). Two queries whatever their number: the
   * groups, then the sync state of all their routes.
   */
  private List<DeviceRegisteredGroupDto> getRegisteredGroups(
      Long userId, Instant now, boolean details) {
    Long domainId = pedalonsContext.getDomainId();
    List<RegisteredGroupRow> rows =
        rideParticipationRepository.findUpcomingRegisteredGroups(
            domainId,
            userId,
            pedalonsContext.getPinnedTeamIdNullable(),
            now.minus(REGISTERED_GROUPS_PAST),
            now.plus(REGISTERED_GROUPS_AHEAD),
            MAX_REGISTERED_GROUPS_IN_RESPONSE,
            details);
    Set<Long> routeIds =
        rows.stream()
            .map(RegisteredGroupRow::groupRouteId)
            .filter(Objects::nonNull)
            .collect(Collectors.toSet());
    Map<Long, List<RouteSyncStatus>> statuses =
        gpsRouteSyncService.findRouteStatuses(domainId, userId, routeIds);
    return rows.stream()
        .map(row ->
            toRegisteredGroup(row, statuses.getOrDefault(row.groupRouteId(), List.of()), details))
        .toList();
  }

  private static DeviceRegisteredGroupDto toRegisteredGroup(
      RegisteredGroupRow row, List<RouteSyncStatus> statuses, boolean details) {
    // The query only returns the rows whose group has a live route.
    String routeSlug = row.groupRouteSlug();
    String routeName = row.groupRouteName();
    Float distance = row.groupRouteDistance();
    Float elevationGain = row.groupRouteElevationGain();
    return DeviceRegisteredGroupDto.builder()
        .teamSlug(row.teamSlug())
        .rideSlug(row.rideSlug())
        .rideName(row.rideName())
        .groupName(row.groupName())
        .routeSlug(Objects.requireNonNull(routeSlug))
        .routeName(Objects.requireNonNull(routeName))
        .distance(distance != null ? distance : 0f)
        .elevationGain(elevationGain != null ? elevationGain : 0f)
        .startDateTime(row.startAt())
        .timezone(row.timezone())
        .syncStatuses(toSyncStatuses(statuses))
        .teamName(details ? row.teamName() : null)
        .startPlaceName(details ? row.startPlaceName() : null)
        .status(details ? row.rideStatus() : null)
        .endDateTime(details ? groupEnd(row, distance) : null)
        .build();
  }

  /**
   * When a registered group is expected to arrive: its route's length at its speed, its departure
   * plus {@link PublicationEndCalculator#DEFAULT_DURATION} when either is missing — the rule of
   * {@code RideGroupDto.estimatedArrival} and of the ride's stored end.
   */
  private static Instant groupEnd(RegisteredGroupRow row, @Nullable Float distance) {
    Instant start = row.startAt();
    PublicationEndCalculator.LegEstimate estimate =
        PublicationEndCalculator.estimate(start, distance, row.groupAverageSpeed());
    return estimate != null
        ? estimate.arrival()
        : start.plus(PublicationEndCalculator.DEFAULT_DURATION);
  }

  /**
   * Get user status including connected GPS services.
   *
   * @return User status with list of connected GPS services
   */
  @Logged
  public DeviceUserStatusResponse getUserStatus() {
    Long userId = pedalonsContext.getUserId();
    List<GpsServiceType> connectedServices =
        gpsServiceConnectionRepository.findByUser(userId).stream()
            .map(GpsServiceConnection::getServiceType)
            .toList();
    return DeviceUserStatusResponse.builder().connectedGpsServices(connectedServices).build();
  }

  private List<DeviceRideDto> getRidesWithEntries(
      Set<Long> teamIds, Long userId, Instant from, Instant to) {

    TeamEntityQueryBasic query =
        TeamEntityQueryBasic.builder()
            .domainId(pedalonsContext.getDomainId())
            .pinnedTeamId(pedalonsContext.getPinnedTeamIdNullable())
            .teamIds(teamIds)
            .userId(userId)
            .from(from)
            .to(to)
            .page(0)
            .size(50)
            .includeDeleted(false)
            .platformAdmin(false)
            .build();

    // find(), not findAll(): findAll() ignores page/size entirely (it's meant for callers that
    // genuinely want every match, e.g. the ICS calendar feed), so it would silently return every
    // ride in the window instead of respecting size(50) above.
    List<Ride> rides = rideRepository.find(query).items();

    List<Ride> publishedRides =
        rides.stream().filter(r -> r.getStatus() == Status.PUBLISHED).toList();

    List<DeviceRideDto> result = new ArrayList<>();

    for (Ride ride : publishedRides) {
      List<DeviceRideEntryDto> entries = new ArrayList<>();

      // Group-level routes, each from the group's stored start_at — the instant the weather and
      // the stored end read too (docs/LEDGER_*.md API-60).
      for (RideGroup group : ride.getGroups()) {
        Route groupRoute = group.getRoute();
        if (groupRoute == null || groupRoute.isDeleted()) {
          continue;
        }

        entries.add(toRideEntry(groupRoute, group.getName(), group.getStartAt()));
      }

      // Only include rides that have at least one route entry
      if (!entries.isEmpty()) {
        result.add(
            DeviceRideDto.builder()
                .teamSlug(ride.getTeam().getSlug())
                .rideSlug(ride.getSlug())
                .rideName(ride.getName())
                // The first departure, the instant the window above reads (docs/LEDGER_*.md
                // API-345). An absolute instant, as stored (docs/LEDGER_*.md API-78): the Karoo
                // renders it in `timezone` below, the Garmin app in its own zone (API-191). No
                // reading at the departure's local time here.
                .startDateTime(ride.firstStart())
                // The stored zone, the team's on a row an older backend wrote (docs/LEDGER_*.md
                // API-60).
                .timezone(ride.zone().getId())
                .entries(entries)
                .build());
      }
    }

    return result;
  }

  private DeviceRideEntryDto toRideEntry(Route route, String groupName, Instant startDateTime) {
    Point<G2D> start = route.getStart();
    G2D position = start.getPosition();

    return DeviceRideEntryDto.builder()
        .routeSlug(route.getSlug())
        .routeName(route.getName())
        .groupName(groupName)
        .distance(route.getDistance())
        .elevationGain(route.getElevationGain())
        .startLat(position.getLat())
        .startLon(position.getLon())
        .startDateTime(startDateTime)
        .build();
  }

  private List<RankedRoute> getLatestRoutes(
      Set<Long> teamIds, Long userId, @Nullable Double lat, @Nullable Double lon) {

    RouteQuery query =
        RouteQuery.builder()
            .domainId(pedalonsContext.getDomainId())
            .pinnedTeamId(pedalonsContext.getPinnedTeamIdNullable())
            .teamIds(teamIds)
            .userId(userId)
            .page(0)
            .size(LATEST_ROUTES_PER_TEAM)
            .includeDeleted(false)
            .platformAdmin(false)
            .build();

    // find(), not findAll(): see the comment in getRidesWithEntries — findAll() would ignore
    // size(LATEST_ROUTES_PER_TEAM) and return every published route on the team.
    List<Route> routes = routeRepository.find(query).items();

    List<Route> published = routes.stream().filter(r -> r.getStatus() == Status.PUBLISHED).toList();
    // The query returns the latest first: the index is the route's rank in its team.
    return IntStream.range(0, published.size())
        .mapToObj(rank -> toRankedRoute(published.get(rank), rank, lat, lon))
        .toList();
  }

  private RankedRoute toRankedRoute(
      Route route, int teamRank, @Nullable Double userLat, @Nullable Double userLon) {

    Point<G2D> start = route.getStart();
    G2D position = start.getPosition();
    double startLat = position.getLat();
    double startLon = position.getLon();

    Double distanceFromUser = null;
    if (userLat != null && userLon != null) {
      distanceFromUser = haversineDistance(userLat, userLon, startLat, startLon);
    }

    DeviceRouteDto dto =
        DeviceRouteDto.builder()
            .teamSlug(route.getTeam().getSlug())
            .routeSlug(route.getSlug())
            .routeName(route.getName())
            .distance(route.getDistance())
            .elevationGain(route.getElevationGain())
            .startLat(startLat)
            .startLon(startLon)
            .build();

    return new RankedRoute(dto, distanceFromUser, teamRank, route.getDateTime(), route.getId());
  }

  /** Get FIT content for a specific route. */
  @Logged
  public InputStream getFitContent(String teamSlug, String routeSlug) {
    Route route = findRouteBySlug(teamSlug, routeSlug);
    return gpxProcessingService.getFitContent(route);
  }

  /** Get filtered GPX content for a specific route. */
  @Logged
  public InputStream getGpxContent(String teamSlug, String routeSlug) {
    Route route = findRouteBySlug(teamSlug, routeSlug);
    return gpxProcessingService.getFilteredGpxContent(route);
  }

  /** Find a route by team and route slugs, verifying user membership. */
  private Route findRouteBySlug(String teamSlug, String routeSlug) {
    Long userId = pedalonsContext.getUserId();

    // Find team by slug from user's memberships
    List<UserTeam> memberships = userTeamRepository.findByUserId(userId);
    Team team =
        memberships.stream()
            .map(UserTeam::getTeam)
            .filter(t -> t.getSlug().equals(teamSlug))
            .findFirst()
            .orElseThrow(() -> new NotFoundException(EntityType.TEAM, teamSlug));

    // Find route (domainId from team for multi-tenant isolation)
    Long domainId = team.getDomain().getId();
    return routeRepository
        .findByTeamAndSlug(domainId, team.getId(), userId, routeSlug, false, false)
        .orElseThrow(() -> new NotFoundException(EntityType.ROUTE, routeSlug));
  }

  /** Calculate Haversine distance between two points in meters. */
  private double haversineDistance(double lat1, double lon1, double lat2, double lon2) {
    final double R = 6371000; // Earth radius in meters

    double dLat = Math.toRadians(lat2 - lat1);
    double dLon = Math.toRadians(lon2 - lon1);

    double a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2)
            + Math.cos(Math.toRadians(lat1))
                * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLon / 2)
                * Math.sin(dLon / 2);

    double c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  }
}
