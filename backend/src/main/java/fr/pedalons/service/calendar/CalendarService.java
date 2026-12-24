package fr.pedalons.service.calendar;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.common.exception.ForbiddenException;
import fr.pedalons.domain.calendar.CalendarToken;
import fr.pedalons.domain.common.Publication;
import fr.pedalons.domain.place.Place;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.team.UserTeam;
import fr.pedalons.domain.trip.Trip;
import fr.pedalons.domain.trip.TripStage;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.calendar.request.AuthMode;
import fr.pedalons.dto.calendar.response.CalendarEventDto;
import fr.pedalons.dto.calendar.response.CalendarEventType;
import fr.pedalons.dto.calendar.response.CalendarEventsResponse;
import fr.pedalons.dto.calendar.response.CalendarTokenDto;
import fr.pedalons.dto.publications.response.PublicationType;
import fr.pedalons.dto.publications.response.UserParticipations;
import fr.pedalons.dto.trips.response.TripDto;
import fr.pedalons.enums.ActionType;
import fr.pedalons.enums.EntityType;
import fr.pedalons.repository.calendar.CalendarTokenRepository;
import fr.pedalons.repository.common.AllPublicationRepository;
import fr.pedalons.repository.common.PublicationQuery;
import fr.pedalons.repository.ride.RideGroupRepository;
import fr.pedalons.repository.ride.RideGroupRepository.NameAndStart;
import fr.pedalons.repository.ride.RideGroupRepository.RideGroups;
import fr.pedalons.repository.team.UserTeamRepository;
import fr.pedalons.service.asset.ThumbnailLookup;
import fr.pedalons.service.asset.ThumbnailLookup.ThemedThumbnail;
import fr.pedalons.service.common.ParticipationLookup;
import fr.pedalons.service.publication.PublicationEndCalculator;
import fr.pedalons.service.ride.RideDisplayFigures;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.annotation.CheckAccess;
import fr.pedalons.service.team.TeamService;
import fr.pedalons.service.timezone.EventTimezoneResolver;
import io.quarkus.narayana.jta.QuarkusTransaction;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.Optional;
import java.util.stream.Collectors;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jspecify.annotations.Nullable;

@ApplicationScoped
public class CalendarService {

  private static final int TOKEN_BYTES = 32; // 256 bits = 64 hex chars

  @Inject CalendarTokenRepository calendarTokenRepository;

  @Inject PedalonsQueryContext pedalonsQueryContext;

  @Inject TeamService teamService;

  @Inject AllPublicationRepository allPublicationRepository;

  @Inject IcsGenerationService icsGenerationService;

  @Inject UserTeamRepository userTeamRepository;

  @Inject DomainResolver domainResolver;

  @Inject ParticipationLookup participationLookup;

  @Inject RideGroupRepository rideGroupRepository;

  @Inject ThumbnailLookup thumbnailLookup;

  /**
   * Days a feed token survives without being fetched (docs/LEDGER_*.md SEC-17). Calendar apps poll
   * several times a day, so a live subscription is never near it.
   */
  @ConfigProperty(name = "pedalons.calendar.token.inactivity-days", defaultValue = "90")
  int tokenInactivityDays;

  @CheckAccess(entityType = EntityType.CALENDAR, action = ActionType.LIST_ALL_TEAMS)
  public CalendarEventsResponse getEventsForUser(
      AuthMode authMode, @Nullable Instant from, @Nullable Instant to) {
    User user = pedalonsQueryContext.getUser();
    return getEventsForUserInternal(user, resolveFrom(from), resolveTo(to));
  }

  @CheckAccess(entityType = EntityType.CALENDAR, action = ActionType.LIST_ALL_TEAMS)
  public String generateIcs(AuthMode authMode, String token) {
    User user = validateToken(token);
    CalendarEventsResponse feed = getEventsForUserInternal(user, getDefaultFrom(), getDefaultTo());
    // Several teams, so no zone of the calendar's own: X-WR-TIMEZONE is left out and the
    // reader's agenda shows every UTC instant in its own zone (docs/LEDGER_*.md API-60).
    return icsGenerationService.generateIcs(
        feed.events(), personalFeedName(user.getLanguage()), null);
  }

  /**
   * The name a calendar app shows for the personal feed, in the language of the account: the app
   * that fetches the feed sends its own {@code Accept-Language}, not the member's choice. Null
   * means French, as for the names sent to a GPS unit ({@code GpsSyncNames}); the French name is
   * the one agendas already subscribed carry, not to change (docs/LEDGER_*.md WEB-349).
   */
  static String personalFeedName(@Nullable String language) {
    boolean english =
        language != null && Locale.forLanguageTag(language).getLanguage().equals("en");
    return english ? "Pedalons - My rides" : "Pedalons - Mes sorties";
  }

  @CheckAccess(entityType = EntityType.CALENDAR, action = ActionType.LIST)
  public CalendarEventsResponse getEventsForTeam(
      AuthMode authMode, String teamSlug, @Nullable Instant from, @Nullable Instant to) {
    Team team = teamService.getTeam(teamSlug);
    User user = pedalonsQueryContext.getUser();
    // The in-app team calendar is a view of the team the caller opened: a platform admin sees it
    // whole, drafts included, as the team's own lists show them (docs/LEDGER_*.md API-137).
    return getTeamEvents(
        team, user, resolveFrom(from), resolveTo(to), pedalonsQueryContext.isPlatformAdmin());
  }

  @CheckAccess(entityType = EntityType.CALENDAR, action = ActionType.LIST)
  public String generateIcsForTeam(AuthMode authMode, String token, String teamSlug) {
    User user = validateToken(token);
    Team team = teamService.getTeam(teamSlug);
    // An exported feed lands in someone's own agenda: it follows the caller's real role, never the
    // platform admin's bypass (docs/LEDGER_*.md API-137).
    CalendarEventsResponse feed =
        getTeamEvents(team, user, getDefaultFrom(), getDefaultTo(), false);
    return icsGenerationService.generateIcs(
        feed.events(), "Pedalons - " + team.getName(), EventTimezoneResolver.teamZone(team));
  }

  private Instant resolveFrom(@Nullable Instant from) {
    return from != null ? from : getDefaultFrom();
  }

  private Instant resolveTo(@Nullable Instant to) {
    return to != null ? to : getDefaultTo();
  }

  /**
   * The member's feed token, created on first ask — and replaced when it died of inactivity: showing
   * an address that answers 403 would send them to subscribe to nothing.
   */
  @Transactional
  @CheckAccess(entityType = EntityType.CALENDAR, action = ActionType.READ)
  public CalendarTokenDto getOrCreateToken() {
    User user = pedalonsQueryContext.getUser();
    Optional<CalendarToken> existing = calendarTokenRepository.findByUserId(user.getId());
    if (existing.isPresent() && !isActive(existing.get())) {
      calendarTokenRepository.delete(existing.get());
      calendarTokenRepository.flush();
      existing = Optional.empty();
    }
    CalendarToken token = existing.orElseGet(() -> createToken(user));

    return buildTokenDto(token);
  }

  @Transactional
  @CheckAccess(entityType = EntityType.CALENDAR, action = ActionType.UPDATE)
  public CalendarTokenDto regenerateToken() {
    User user = pedalonsQueryContext.getUser();

    Optional<CalendarToken> optionalCalendarToken =
        calendarTokenRepository.findByUserId(user.getId());
    if (optionalCalendarToken.isPresent()) {
      calendarTokenRepository.delete(optionalCalendarToken.get());
      calendarTokenRepository.flush();
    }

    CalendarToken newToken = createToken(user);
    return buildTokenDto(newToken);
  }

  /**
   * The owner of a live feed token. A token silent for {@code pedalons.calendar.token.inactivity-days}
   * is refused like an unknown one (docs/LEDGER_*.md SEC-17): a subscription a calendar app still
   * polls never gets there, a token copied somewhere and forgotten does.
   *
   * <p>The fetch is recorded at most once a day, by an update that leaves the versioned row alone.
   */
  User validateToken(String token) {
    CalendarToken calendarToken =
        calendarTokenRepository
            .findByToken(token)
            .filter(this::isActive)
            .orElseThrow(ForbiddenException::new);
    Instant lastUsedAt = calendarToken.getLastUsedAt();
    if (lastUsedAt == null || lastUsedAt.isBefore(Instant.now().minus(Duration.ofDays(1)))) {
      QuarkusTransaction.joiningExisting()
          .run(() -> calendarTokenRepository.markUsed(calendarToken.getId()));
    }
    return calendarToken.getUser();
  }

  boolean isActive(CalendarToken token) {
    return token.lastActivity().isAfter(inactivityCutoff());
  }

  /** Tokens whose last sign of life is older than this are dead. */
  public Instant inactivityCutoff() {
    return Instant.now().minus(Duration.ofDays(tokenInactivityDays));
  }

  @Transactional
  CalendarToken createToken(User user) {
    String tokenValue = generateSecureToken();
    CalendarToken token = new CalendarToken(user, tokenValue);
    calendarTokenRepository.persist(token);
    return token;
  }

  private String generateSecureToken() {
    byte[] bytes = new byte[TOKEN_BYTES];
    new SecureRandom().nextBytes(bytes);
    return HexFormat.of().formatHex(bytes);
  }

  private CalendarTokenDto buildTokenDto(CalendarToken token) {
    String baseUrl = domainResolver.getEffectiveBaseUrl();
    String globalFeedUrl = baseUrl + "/api/calendar/ics?token=" + token.getToken();
    String teamFeedUrlTemplate =
        baseUrl + "/api/teams/{teamSlug}/calendar/ics?token=" + token.getToken();
    return new CalendarTokenDto(token.getToken(), globalFeedUrl, teamFeedUrlTemplate);
  }

  @Transactional
  protected CalendarEventsResponse getTeamEvents(
      Team team, User user, Instant from, Instant to, boolean platformAdmin) {
    return buildEvents(Set.of(team.getId()), user, from, to, platformAdmin);
  }

  private CalendarEventsResponse getEventsForUserInternal(User user, Instant from, Instant to) {
    Set<Long> teamIds =
        userTeamRepository.findByUserId(user.getId()).stream()
            .map(UserTeam::getTeam)
            .map(Team::getId)
            .collect(Collectors.toSet());

    // An empty teamIds set means "no team filter" downstream, which would turn a personal calendar
    // into a domain-wide one.
    if (teamIds.isEmpty()) {
      return new CalendarEventsResponse(List.of());
    }

    // A personal agenda shows what the caller's real role shows, platform admin or not
    // (docs/LEDGER_*.md API-137). Explicit: an admin member of a single team would otherwise get a
    // team-scoped query, where the platform admin's bypass applies.
    return buildEvents(teamIds, user, from, to, false);
  }

  /**
   * Builds the whole window, then decorates it — deliberately in that order.
   *
   * <p>The default window is 210 days wide and has no pagination, so anything resolved per event is
   * resolved a few hundred times. The four per-user, per-asset or per-group pieces the agenda needs
   * (registrations, joined group names, thumbnails, the groups' routes) are therefore loaded once
   * for the entire window, before any DTO is built: four statements, whatever the window returns. A
   * stage's route metrics and the start places cost nothing extra — {@code Ride.start} and the
   * stage equivalents are eager to-ones already loaded with the publication.
   */
  private CalendarEventsResponse buildEvents(
      Set<Long> teamIds, User user, Instant from, Instant to, boolean platformAdmin) {
    List<Ride> rides =
        getPublications(teamIds, user, from, to, PublicationType.RIDE, platformAdmin).stream()
            .map(Ride.class::cast)
            .toList();
    List<Trip> trips =
        getPublications(teamIds, user, from, to, PublicationType.TRIP, platformAdmin).stream()
            .map(Trip.class::cast)
            .toList();
    // A trip in the window may have stages outside it, now that a trip started before `from` is in.
    List<TripStage> stages =
        trips.stream()
            .flatMap(trip -> trip.getStages().stream())
            .filter(stage -> !stage.isDeleted() && overlaps(stage, from, to))
            .toList();

    UserParticipations participations =
        participationLookup.forPublications(user.getId(), ids(rides), ids(trips));
    Map<Long, NameAndStart> joinedGroups =
        rideGroupRepository.findNamesAndStartsByIds(
            participations.registeredGroupIdByRideId().values());
    Map<Long, ThemedThumbnail> thumbnails =
        thumbnailLookup.forTeamEntities(thumbnailIds(rides, trips, stages));
    // The groups' own routes, for the figures each card shows its reader: one statement for the
    // window (docs/LEDGER_*.md API-178).
    Map<Long, RideGroups> groupRoutes = rideGroupRepository.findGroupRoutesByRideIds(ids(rides));

    List<CalendarEventDto> events = new ArrayList<>(rides.size() + trips.size() + stages.size());
    for (Ride ride : rides) {
      events.add(
          toCalendarEvent(
              ride, participations, joinedGroups, thumbnails, groupRoutes.get(ride.getId())));
    }
    for (Trip trip : trips) {
      events.add(toCalendarEvent(trip, participations, thumbnails));
    }
    for (TripStage stage : stages) {
      events.add(toCalendarEvent(stage, participations, thumbnails));
    }
    return new CalendarEventsResponse(events);
  }

  /**
   * Whether an event is in the window: under way at some point of it — it ends at or after {@code
   * from} and starts at or before {@code to} — not merely starting in it (docs/LEDGER_*.md API-88).
   * The same bounds as {@link #getPublications}, for a stage.
   */
  private static boolean overlaps(TripStage stage, Instant from, Instant to) {
    return !PublicationEndCalculator.effectiveEnd(stage).isBefore(from)
        && !stage.getDateTime().isAfter(to);
  }

  private static List<Long> ids(List<? extends Publication> publications) {
    return publications.stream().map(Publication::getId).toList();
  }

  /**
   * Every id that may carry the picture of an event: the ride, trip or stage itself, and for a trip
   * or a stage the route it points at, which is where the thumbnail lives when it has none of its
   * own. A ride has no route to fall back on.
   */
  private static List<Long> thumbnailIds(
      List<Ride> rides, List<Trip> trips, List<TripStage> stages) {
    List<Long> ids = new ArrayList<>();
    for (Ride ride : rides) {
      ids.add(ride.getId());
    }
    for (Trip trip : trips) {
      ids.add(trip.getId());
      if (trip.getRoute() != null) {
        ids.add(trip.getRoute().getId());
      }
    }
    for (TripStage stage : stages) {
      ids.add(stage.getId());
      if (stage.getRoute() != null) {
        ids.add(stage.getRoute().getId());
      }
    }
    return ids;
  }

  /**
   * The event's thumbnail variants: its own if it has any, else the route's.
   *
   * <p>The fallback is per <em>entity</em>, not per variant. Falling back variant by variant would
   * let an outing with only a light picture of its own be rendered in dark mode with the route's
   * map instead — two different images for the same event, depending on the visitor's theme.
   */
  private static ThemedThumbnail thumbnails(
      Map<Long, ThemedThumbnail> thumbnails, Long entityId, @Nullable Route route) {
    ThemedThumbnail own = thumbnails.get(entityId);
    if (own != null) {
      return own;
    }
    ThemedThumbnail fromRoute = route != null ? thumbnails.get(route.getId()) : null;
    return fromRoute != null ? fromRoute : NO_THUMBNAIL;
  }

  private static final ThemedThumbnail NO_THUMBNAIL = new ThemedThumbnail(null, null, null);

  /**
   * The rides or trips under way at some point of the window: ended at or after {@code from}, by
   * their stored end, and started at or before {@code to} (docs/LEDGER_*.md API-88) — a trip that
   * began before {@code from} and still runs is in it.
   *
   * <p>The ICS feeds authenticate through a calendar token rather than a session, so the caller
   * decides whether the platform admin's bypass applies — {@link
   * fr.pedalons.service.security.PedalonsQueryContext#isPlatformAdmin()} would see no user there.
   * Only the in-app team calendar passes the caller's bypass; the personal agenda and
   * the exported feeds pass {@code false} (docs/LEDGER_*.md API-137).
   */
  private List<Publication> getPublications(
      @Nullable Set<Long> teamIds,
      User user,
      Instant from,
      Instant to,
      PublicationType publicationType,
      boolean platformAdmin) {
    return allPublicationRepository.findAll(
        PublicationQuery.builder()
            .domainId(pedalonsQueryContext.getDomainId())
            .pinnedTeamId(pedalonsQueryContext.getPinnedTeamIdNullable())
            .userId(user.getId())
            .type(publicationType)
            .teamIds(teamIds)
            .notEndedAt(from)
            .to(to)
            .includeDeleted(false)
            .platformAdmin(platformAdmin)
            .build());
  }

  /**
   * A ride as an agenda row. For a registered caller it starts when their group leaves, else at the
   * first departure — the ride's time without a group (docs/LEDGER_*.md API-157, API-343) —, what
   * the web and the app show them elsewhere.
   */
  private CalendarEventDto toCalendarEvent(
      Ride ride,
      UserParticipations participations,
      Map<Long, NameAndStart> joinedGroups,
      Map<Long, ThemedThumbnail> thumbnails,
      @Nullable RideGroups groups) {
    List<RideDisplayFigures.GroupRoute> groupRoutes = groups != null ? groups.routes() : List.of();
    Team team = ride.getTeam();
    Place start = ride.getStart();
    Long registeredGroupId = participations.registeredGroupId(ride.getId());
    NameAndStart joined = registeredGroupId != null ? joinedGroups.get(registeredGroupId) : null;
    Instant startAt =
        joined != null
            ? joined.startAt()
            : groups != null ? groups.firstStart() : ride.getDateTime();
    ThemedThumbnail rideThumbnails = thumbnails(thumbnails, ride.getId(), null);
    // The route of the first group (in sort order) that has a live one: a ride has none of its own.
    RideDisplayFigures.RouteFigures route =
        groupRoutes.stream()
            .map(RideDisplayFigures.GroupRoute::ownRoute)
            .filter(Objects::nonNull)
            .findFirst()
            .orElse(null);
    RideDisplayFigures.Figures display = RideDisplayFigures.resolve(groupRoutes, registeredGroupId);
    return new CalendarEventDto(
        TsidUtils.toString(ride.getId()),
        ride.getName(),
        startAt,
        endAfter(startAt, PublicationEndCalculator.effectiveEnd(ride)),
        false,
        CalendarEventType.RIDE,
        team.getSlug(),
        team.getName(),
        ride.getSlug(),
        null,
        start != null ? start.getName() : null,
        route != null ? route.distance() : null,
        route != null ? route.elevationGain() : null,
        rideThumbnails.collapsed(),
        rideThumbnails.light(),
        rideThumbnails.dark(),
        rideThumbnails.extent(),
        registeredGroupId != null,
        joined != null ? joined.name() : null,
        ride.getStatus(),
        ride.zone().getId(),
        display.distance(),
        display.elevationGain());
  }

  /**
   * A trip as one all-day row over all its days, from its departure to the end of its latest stage
   * (docs/LEDGER_*.md API-18) — whatever its stages, which keep their own rows. Its figures are the
   * trip card's: the sum over every live stage, those out of the window included.
   */
  private CalendarEventDto toCalendarEvent(
      Trip trip, UserParticipations participations, Map<Long, ThemedThumbnail> thumbnails) {
    Team team = trip.getTeam();
    ThemedThumbnail tripThumbnails = thumbnails(thumbnails, trip.getId(), trip.getRoute());
    List<TripStage> liveStages =
        trip.getStages().stream().filter(stage -> !stage.isDeleted()).toList();
    Float distance = TripDto.totalOf(liveStages, Route::getDistance);
    Float elevationGain = TripDto.totalOf(liveStages, Route::getElevationGain);
    return new CalendarEventDto(
        TsidUtils.toString(trip.getId()),
        trip.getName(),
        trip.getDateTime(),
        endAfter(trip.getDateTime(), PublicationEndCalculator.effectiveEnd(trip)),
        true,
        CalendarEventType.TRIP,
        team.getSlug(),
        team.getName(),
        trip.getSlug(),
        null,
        null,
        distance,
        elevationGain,
        tripThumbnails.collapsed(),
        tripThumbnails.light(),
        tripThumbnails.dark(),
        tripThumbnails.extent(),
        participations.isRegisteredToTrip(trip.getId()),
        null,
        trip.getStatus(),
        trip.zone().getId(),
        distance,
        distance != null ? elevationGain : null);
  }

  private CalendarEventDto toCalendarEvent(
      TripStage stage, UserParticipations participations, Map<Long, ThemedThumbnail> thumbnails) {
    Team team = stage.getTeam();
    Trip trip = stage.getTrip();
    Route route = stage.getRoute();
    Place start = stage.getStartPlace();
    ThemedThumbnail stageThumbnails = thumbnails(thumbnails, stage.getId(), route);
    // A stage has no groups: its own live route is the one every reader rides.
    RideDisplayFigures.Figures display =
        RideDisplayFigures.Figures.of(RideDisplayFigures.live(route));
    return new CalendarEventDto(
        TsidUtils.toString(stage.getId()),
        stage.getName(),
        stage.getDateTime(),
        // All day still, but up to its end: a stage that runs over midnight occupies both days.
        PublicationEndCalculator.effectiveEnd(stage),
        true,
        CalendarEventType.TRIP_STAGE,
        team.getSlug(),
        team.getName(),
        stage.getSlug(),
        trip.getSlug(),
        start != null ? start.getName() : null,
        route != null ? route.getDistance() : null,
        route != null ? route.getElevationGain() : null,
        stageThumbnails.collapsed(),
        stageThumbnails.light(),
        stageThumbnails.dark(),
        stageThumbnails.extent(),
        // A stage is not joined on its own: the registration lives on the parent trip, and trips
        // have no groups, hence no group name to report.
        participations.isRegisteredToTrip(trip.getId()),
        null,
        stage.getStatus(),
        stage.zone().getId(),
        display.distance(),
        display.elevationGain());
  }

  /**
   * The ride's or trip's end, provided it comes after {@code start}; else {@code start} plus the default
   * duration. The stored end is the latest group's, so it follows any group's start — but not a
   * ride saved before ends were (its fallback is its own start plus three hours), whose group may
   * leave later than that.
   */
  static Instant endAfter(Instant start, Instant end) {
    return end.isAfter(start) ? end : start.plus(PublicationEndCalculator.DEFAULT_DURATION);
  }

  protected Instant getDefaultFrom() {
    return Instant.now().minus(30, ChronoUnit.DAYS);
  }

  protected Instant getDefaultTo() {
    return Instant.now().plus(180, ChronoUnit.DAYS);
  }
}
