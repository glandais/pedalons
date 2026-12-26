package fr.pedalons.service.ride;

import static fr.pedalons.dto.error.ErrorCode.ALREADY_REGISTERED;
import static fr.pedalons.dto.error.ErrorCode.NOT_REGISTERED;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.common.exception.BusinessException;
import fr.pedalons.common.exception.ConflictException;
import fr.pedalons.common.exception.ForbiddenException;
import fr.pedalons.common.exception.TooManyRequestsException;
import fr.pedalons.domain.place.Place;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.ride.RideParticipation;
import fr.pedalons.domain.ridetemplate.RideTemplate;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.common.EventDateTime;
import fr.pedalons.dto.common.PedalonsPage;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.notifications.response.PushReachDto;
import fr.pedalons.dto.rides.request.GroupRequest;
import fr.pedalons.dto.rides.request.RideMessageRequest;
import fr.pedalons.dto.rides.request.RideRequest;
import fr.pedalons.dto.rides.response.*;
import fr.pedalons.dto.ridetemplates.request.RideSeriesPublication;
import fr.pedalons.dto.ridetemplates.request.RideSeriesRequest;
import fr.pedalons.dto.ridetemplates.response.RideSeriesResponse;
import fr.pedalons.dto.tags.response.TagDto;
import fr.pedalons.dto.users.response.ParticipantListResponse;
import fr.pedalons.dto.users.response.PublicUserDto;
import fr.pedalons.dto.weather.response.RideWeatherAnswer;
import fr.pedalons.dto.weather.response.RideWeatherDto;
import fr.pedalons.dto.weather.response.WeatherAttributionDto;
import fr.pedalons.enums.ActionType;
import fr.pedalons.enums.EntityType;
import fr.pedalons.enums.ReportTargetType;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.WeatherStatus;
import fr.pedalons.infrastructure.exception.NotFoundException;
import fr.pedalons.infrastructure.hibernate.AdvisoryLock;
import fr.pedalons.infrastructure.openmeteo.OpenMeteoGateway;
import fr.pedalons.repository.common.BaseRepository;
import fr.pedalons.repository.moderation.UserBlockRepository;
import fr.pedalons.repository.notification.NotificationEventRepository;
import fr.pedalons.repository.place.PlaceRepository;
import fr.pedalons.repository.ride.RideGroupRepository;
import fr.pedalons.repository.ride.RideParticipationRepository;
import fr.pedalons.repository.ride.RideRepository;
import fr.pedalons.repository.ridetemplate.RideTemplateRepository;
import fr.pedalons.repository.route.RouteRepository;
import fr.pedalons.service.asset.ThumbnailLookup;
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
import fr.pedalons.service.notification.NotificationDispatchService;
import fr.pedalons.service.notification.NotificationPublisher;
import fr.pedalons.service.notification.PushReachService;
import fr.pedalons.service.notification.event.RideCancelled;
import fr.pedalons.service.notification.event.RideGroupRemoved;
import fr.pedalons.service.notification.event.RideJoined;
import fr.pedalons.service.notification.event.RideUpdated;
import fr.pedalons.service.publication.PublicationEndCalculator;
import fr.pedalons.service.ridetemplate.RideTemplateGroupLinks;
import fr.pedalons.service.route.RouteService;
import fr.pedalons.service.security.annotation.CheckAccess;
import fr.pedalons.service.tag.TagLookup;
import fr.pedalons.service.tag.TagService;
import fr.pedalons.service.thumbnail.ThumbnailService;
import fr.pedalons.service.timezone.EventTimezoneResolver;
import fr.pedalons.service.weather.RideWeatherLookup;
import fr.pedalons.service.weather.RideWeatherService;
import fr.pedalons.service.weather.WeatherEtag;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.*;
import java.util.ArrayList;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jspecify.annotations.Nullable;
import tools.jackson.databind.ObjectMapper;

@ApplicationScoped
public class RideService extends TeamEntityService<Ride, RideRepository, RideDto> {

  @Inject RideRepository rideRepository;

  @Inject RideGroupRepository rideGroupRepository;

  @Inject RideParticipationRepository participationRepository;

  @Inject RouteService routeService;

  @Inject RouteRepository routeRepository;

  @Inject PlaceRepository placeRepository;

  @Inject RideTemplateRepository rideTemplateRepository;

  @Inject ThumbnailService thumbnailService;

  @Inject ParticipationLookup participationLookup;

  @Inject CommentCountLookup commentCountLookup;

  @Inject ThumbnailLookup thumbnailLookup;

  @Inject ParticipantPreviewLookup participantPreviewLookup;

  @Inject MemberNamesVisibility memberNamesVisibility;

  @Inject NotificationPublisher notificationPublisher;

  @Inject PushReachService pushReachService;

  @Inject TagService tagService;

  @Inject TagLookup tagLookup;

  @Inject GpsSyncLookup gpsSyncLookup;

  @Inject RideWeatherLookup rideWeatherLookup;

  @Inject RideWeatherService rideWeatherService;

  @Inject ObjectMapper objectMapper;

  @Inject PublicationEndCalculator publicationEndCalculator;

  @Inject ContentChanges contentChanges;

  @Inject EventTimezoneResolver eventTimezoneResolver;

  @Inject RouteVisibilityCompatibility routeVisibilityCompatibility;

  @Inject GroupLeaders groupLeaders;

  @Inject RideTemplateGroupLinks templateGroupLinks;

  /** How long a ride edit waits before notifying — the window in which further edits fold in. */
  @ConfigProperty(name = "pedalons.notifications.update-delay-seconds", defaultValue = "300")
  int updateDelaySeconds;

  /**
   * Whether a route arriving for a group (WEB-253) or replacing its route (NOTIF-31) notifies its
   * riders; on by default.
   */
  @ConfigProperty(name = "pedalons.notifications.route-change.enabled", defaultValue = "true")
  boolean routeChangeNotifications;

  /** The messages to registered riders one ride takes over 24 hours, all senders together. */
  @ConfigProperty(name = "pedalons.rides.messages.max-per-ride-day", defaultValue = "5")
  int maxMessagesPerRide;

  /** The messages one person sends over 24 hours, all rides together. */
  @ConfigProperty(name = "pedalons.rides.messages.max-per-sender-day", defaultValue = "20")
  int maxMessagesPerSender;

  private static final Duration MESSAGE_WINDOW = Duration.ofHours(24);

  @Inject NotificationDispatchService notificationDispatchService;

  @Inject NotificationEventRepository notificationEventRepository;

  @Inject UserBlockRepository userBlockRepository;

  @Inject AdvisoryLock advisoryLock;

  @Inject RollCallService rollCallService;

  @Override
  protected RideRepository getRepository() {
    return rideRepository;
  }

  @Override
  protected RideDto toDto(Ride entity) {
    // One indexed lookup resolves registered/registeredGroupId for the ride and all of its groups,
    // and one query the thumbnails of every group route — never route.getAssets() per group.
    List<Long> groupRouteIds =
        entity.getGroups().stream()
            .map(RideGroup::getRoute)
            .filter(Objects::nonNull)
            .map(Route::getId)
            .toList();
    // One query for a logged-in caller, none for the others: only a member of the team is told who
    // rides (docs/LEDGER_*.md API-144).
    // The same answer gives the permissions block (docs/LEDGER_*.md API-176).
    CallerRoles caller = memberNamesVisibility.callerRoles(entity.getTeam().getId());
    boolean withNames = caller.seesMembers(entity.getTeam().getId());
    // The groups' routes, for where they stand at the caller's synced services: at most two
    // queries for all of them, none for a visitor (docs/LEDGER_*.md API-120).
    List<Long> syncedRouteIds = groupRouteIds;
    return RideDto.from(
        entity,
        assetService,
        participationLookup.forRide(entity.getId()),
        commentCountLookup.forEntity(entity),
        thumbnailLookup.forTeamEntities(groupRouteIds),
        participantPreviewLookup.forRideGroups(
            entity.getGroups().stream().map(RideGroup::getId).toList(), withNames),
        tagLookup.forContent(entity.getId()),
        // The same card line as the lists, so a ride reads alike in both; none for a ride outside
        // the forecast window, at most one query otherwise.
        rideWeatherLookup.forRides(List.of(entity), Ride::firstStart),
        withNames,
        gpsSyncLookup.forRoutes(syncedRouteIds),
        ContentPermissions.forDetail(caller),
        // Who is sent a draft or hidden group route, so a group reports the route its members'
        // services really hold (docs/LEDGER_*.md API-164).
        caller.moderates(entity.getTeam().getId()),
        // From the roles above, no query: who may call a group's roll (docs/LEDGER_*.md API-348).
        rollCallService.windows(entity, caller));
  }

  /**
   * The ride's weather for its detail page, read from the cache only: never a call to the
   * provider, never a write — a web SSR may prefetch it like any read. Readable by whoever may read
   * the ride; always an answer once it is readable, its state in {@code status}.
   */
  @CheckAccess(entityType = EntityType.RIDE, action = ActionType.READ)
  public RideWeatherAnswer getWeather(String teamSlug, String rideSlug) {
    Team team = teamService.getTeam(teamSlug);
    Ride ride = findBySlug(team, rideSlug);
    RideWeatherDto body =
        RideWeatherDto.from(
            rideWeatherService.forRide(ride),
            new WeatherAttributionDto(
                OpenMeteoGateway.ATTRIBUTION_NAME, OpenMeteoGateway.ATTRIBUTION_URL));
    return new RideWeatherAnswer(
        body,
        body.status() == WeatherStatus.UNAVAILABLE ? null : WeatherEtag.of(objectMapper, body));
  }

  /**
   * One page of the people registered to a ride, or to one of its groups — the list the detail
   * only previews (docs/LEDGER_*.md API-12). Read like the ride itself, but only by a member of
   * the team or a platform admin, because names are never sent to anyone else (docs/LEDGER_*.md
   * API-144).
   *
   * @param groupId {@code null} for the whole ride; a group of another ride is a 404
   */
  @CheckAccess(entityType = EntityType.RIDE, action = ActionType.READ)
  public ParticipantListResponse getParticipants(
      String teamSlug,
      String rideSlug,
      @Nullable Long groupId,
      @Nullable String search,
      int page,
      int size) {
    Team team = teamService.getTeam(teamSlug);
    Ride ride = findBySlug(team, rideSlug);
    if (!memberNamesVisibility.canSeeNames(team.getId())) {
      throw new ForbiddenException();
    }
    if (groupId != null && rideGroupRepository.findByIdAndRide(groupId, ride.getId()).isEmpty()) {
      throw new NotFoundException(EntityType.RIDE_GROUP, groupId);
    }
    PedalonsPage<User> participants =
        participationRepository.findParticipants(ride.getId(), groupId, search, page, size);
    return new ParticipantListResponse(
        participants.items().stream().map(PublicUserDto::from).toList(),
        participants.total(),
        page,
        BaseRepository.effectivePageSize(size));
  }

  @Override
  public Ride findBySlug(Team team, String entitySlug) {
    return super.findBySlug(team, entitySlug);
  }

  @CheckAccess(entityType = EntityType.RIDE, action = ActionType.READ)
  public RideDto getDto(String teamSlug, String entitySlug) {
    Team team = teamService.getTeam(teamSlug);
    return super.getDto(team, entitySlug);
  }

  @Transactional
  @CheckAccess(entityType = EntityType.RIDE, action = ActionType.CREATE)
  public RideDto createRide(String teamSlug, RideRequest request) {
    Team team = teamService.getTeam(teamSlug);
    Ride ride = create(teamSlug, team, request, true);

    // The version the response carries is the stored one: the end date and the media above made
    // the row dirty, and the UPDATE would otherwise run at commit, after the response was built.
    rideRepository.getEntityManager().flush();

    return toDto(ride);
  }

  /**
   * A programme of rides from one of the team's templates: one draft per date, numbered on from the
   * template's counter in chronological order (docs/LEDGER_*.md WEB-254). One transaction, all or
   * nothing; the template's row is locked first, so two programmes made at once from it take
   * consecutive numbers. Each ride takes from the template what a ride made from it in the form
   * does (its numbered name, text, visibility, places, tags and groups, with the route and the
   * leader each group keeps — a copy, never a living link) and is a {@code DRAFT}: nobody is
   * notified now. Without {@code publication} no publication is scheduled; with it each ride gets
   * its own {@code publishAt} where one is still possible ({@link PublishAtRule#daysBefore},
   * docs/LEDGER_*.md WEB-410). A route or a leader that can no longer be used is left out and
   * never refuses the programme (docs/LEDGER_*.md API-339); a series never raises a route's
   * visibility. The template's own status is ignored on purpose.
   */
  @Transactional
  @CheckAccess(entityType = EntityType.RIDE, action = ActionType.CREATE)
  public RideSeriesResponse createSeries(
      String teamSlug, String templateSlug, RideSeriesRequest request) {
    Team team = teamService.getTeam(teamSlug);
    List<EventDateTime> dates = request.dateTimes();
    if (new HashSet<>(dates).size() != dates.size()) {
      throw new BusinessException(ErrorCode.RIDE_SERIES_DUPLICATE_DATE);
    }
    RideTemplate template =
        rideTemplateRepository
            .findByTeamAndSlugForUpdate(team.getId(), templateSlug)
            .orElseThrow(() -> new NotFoundException(EntityType.RIDE_TEMPLATE, templateSlug));

    List<String> tagIds =
        tagLookup.forTemplates(List.of(template.getId())).forContent(template.getId()).stream()
            .map(TagDto::id)
            .toList();
    // The template first, then its routes in id order, as createRide and updateRide do.
    RideTemplateGroupLinks.Links links = templateGroupLinks.resolve(team, List.of(template));
    Set<Long> usableRouteIds =
        routeVisibilityCompatibility.lockUsable(
            team,
            template.getVisibility(),
            template.getGroups().stream().map(links::route).filter(Objects::nonNull).toList());
    List<GroupRequest> groups =
        template.getGroups().stream()
            .map(g -> {
              Route route = links.route(g);
              User leader = links.leader(g);
              return GroupRequest.builder()
                  .name(g.getName())
                  .time(g.getTime())
                  .averageSpeed(g.getAverageSpeed())
                  .maxParticipants(g.getMaxParticipants())
                  .practice(g.getPractice())
                  .routeSlug(
                      route != null && usableRouteIds.contains(route.getId())
                          ? route.getSlug()
                          : null)
                  .leaderId(leader == null ? null : TsidUtils.toString(leader.getId()))
                  .build();
            })
            .toList();
    String templateId = TsidUtils.toString(template.getId());
    Place start = template.getStart();
    Place end = template.getEnd();
    Integer firstNumber = template.getNextNumber();

    List<EventDateTime> chronological =
        dates.stream().sorted(Comparator.comparing(EventDateTime::wallTime)).toList();
    List<Ride> rides = new ArrayList<>();
    RideSeriesPublication publication = request.publication();
    Instant now = Instant.now();
    for (int i = 0; i < chronological.size(); i++) {
      String name =
          firstNumber == null ? template.getName() : template.getName() + " #" + (firstNumber + i);
      RideRequest rideRequest =
          new RideRequest(
              name,
              new MediaDto(template.getMarkdown(), null),
              chronological.get(i),
              Status.DRAFT,
              template.getVisibility(),
              start == null ? null : TsidUtils.toString(start.getId()),
              end == null ? null : TsidUtils.toString(end.getId()),
              null,
              groups,
              tagIds,
              templateId);
      Ride ride = create(teamSlug, team, rideRequest, false);
      // After create: the zone and the groups' starts are only known then.
      if (publication != null) {
        ride.setPublishAt(
            PublishAtRule.daysBefore(
                ride.getDateTime(),
                ride.zone(),
                publication.daysBefore(),
                publication.time(),
                ride.firstStart(),
                now));
      }
      rides.add(ride);
    }
    // Once for the whole programme, under the lock taken above.
    if (firstNumber != null) {
      template.setNextNumber(firstNumber + chronological.size());
    }

    rideRepository.getEntityManager().flush();
    return new RideSeriesResponse(rides.stream().map(this::toDto).toList());
  }

  /**
   * What every creation of a ride does — a single one or each ride of a programme: zone, unique
   * slug, places, template, groups, end, tags, thumbnails, notification and change event. Neither
   * checks access nor opens a transaction: its callers do.
   *
   * @param raiseTemplateNumber whether to raise the template's counter by one; a programme raises
   *     it once for all its rides instead
   */
  private Ride create(
      String teamSlug, Team team, RideRequest request, boolean raiseTemplateNumber) {
    User creator = pedalonsContext.getUser();
    validateVisibility(team, request);

    // Generate slug from name, ensure unique within team
    String slug = slugService.generateSlug(request.name(), team.getId(), rideRepository);

    // The template before the routes, the order every writer takes (createSeries holds it already).
    if (raiseTemplateNumber) {
      lockTemplate(team, request.templateId());
    }
    Map<String, Route> routes = routesOf(teamSlug, team, request);
    Place startPlace = getPlace(request.startPlaceId(), team);
    Place endPlace = getPlace(request.endPlaceId(), team);

    // The zone first: the request's wall times are read in it (docs/LEDGER_*.md API-60).
    ZoneId zone = eventTimezoneResolver.ride(team, startPlace, firstGroupRoute(routes, request));
    Ride ride =
        new Ride(
            creator,
            team,
            request.dateTime().toInstant(zone),
            request.name(),
            slug,
            request.visibility());
    ride.setTimezone(zone.getId());
    ride.setStart(startPlace);
    ride.setEnd(endPlace);
    ride.setStatus(request.status());
    // Remembered only if it is a template of this team (hence of this domain): an unknown one or
    // another team's is ignored, as it always was (docs/LEDGER_*.md API-244).
    if (request.templateId() != null) {
      rideTemplateRepository
          .findByTeamAndId(team.getId(), TsidUtils.toLong(request.templateId()))
          .ifPresent(ride::setTemplate);
    }
    PublishAtRule.check(request.status(), request.publishAt(), zone, null, null);
    if (request.status() == Status.DRAFT) {
      ride.setPublishAt(EventDateTime.toInstant(request.publishAt(), zone));
    } else {
      ride.setPublishAt(null);
    }
    rideRepository.persistAndFlush(ride);

    updateMedia(ride, request.media());
    rideRepository.persist(ride);

    int sortOrder = 0;
    for (GroupRequest groupRequest : request.groups()) {
      createRideGroup(routes, creator, ride, groupRequest, sortOrder, zone);
      sortOrder++;
    }
    markCreatedRoutes(ride, team, creator, request, routes);
    // After the groups: the end is the latest of them (docs/LEDGER_*.md API-85).
    publicationEndCalculator.refresh(ride);
    // A ride created from a template arrives with the template's tags in tagIds: the client
    // prefilled the form from RideTemplateDto.tags (docs/plans/archive/2026-10-01-tags.md D14).
    tagService.replaceTags(ride, request.tagIds());
    // The client titled the ride « name #n » from RideTemplateDto.nextNumber: the next one takes
    // n + 1, whatever name was finally kept, as biketeam did (docs/LEDGER_*.md API-108).
    if (raiseTemplateNumber && request.templateId() != null) {
      rideTemplateRepository.raiseNextNumber(team.getId(), TsidUtils.toLong(request.templateId()));
    }

    thumbnailService.requestDraw(ride);
    notificationPublisher.publicationStatusChanged(ride, null, creator);
    contentChanges.emit(ChangeType.RIDE, ride.getId(), ChangeNature.CREATED);
    return ride;
  }

  /**
   * Attaches an existing ride to one of the team's templates ("Enregistrer comme modèle", WEB-269).
   * Omitted, unknown, another team's, or already the ride's own: nothing changes (an omitted
   * templateId never detaches). A newly attached ride counts as made from the template, like one
   * created from it: the template's nextNumber is raised by one, so the next ride takes the
   * following number.
   */
  private void attachToTemplate(Team team, Ride ride, @Nullable String templateId) {
    if (templateId == null) {
      return;
    }
    Long id = TsidUtils.toLong(templateId);
    RideTemplate current = ride.getTemplate();
    if (current != null && id.equals(current.getId())) {
      return;
    }
    rideTemplateRepository
        .findByTeamAndId(team.getId(), id)
        .ifPresent(template -> {
          ride.setTemplate(template);
          rideTemplateRepository.raiseNextNumber(team.getId(), id);
        });
  }

  private void lockTemplate(Team team, @Nullable String templateId) {
    if (templateId != null) {
      rideTemplateRepository.lock(team.getId(), TsidUtils.toLong(templateId));
    }
  }

  private void createRideGroup(
      Map<String, Route> routes,
      User user,
      Ride ride,
      GroupRequest groupRequest,
      int sortOrder,
      ZoneId zone) {
    RideGroup group = new RideGroup(user, ride, groupRequest.name());
    long dayOffset =
        EventTimezoneResolver.enteredDayOffset(ride.getDateTime(), groupRequest.time(), zone);
    setProperties(routes, ride, group, groupRequest, sortOrder, user, zone, dayOffset);
    ride.addGroup(group);
    rideGroupRepository.persist(group);
  }

  private void setProperties(
      Map<String, Route> routes,
      Ride ride,
      RideGroup group,
      GroupRequest groupRequest,
      int sortOrder,
      User user,
      ZoneId zone,
      long dayOffset) {
    group.setRide(ride);
    group.setName(groupRequest.name());
    // The ride's date and zone are final by now: its groups leave in its zone, dayOffset days after
    // its local date (docs/LEDGER_*.md API-101, API-343).
    EventTimezoneResolver.setStart(group, ride.getDateTime(), groupRequest.time(), zone, dayOffset);
    Route groupRoute = routeOf(routes, groupRequest.routeSlug());
    group.setAverageSpeed(groupRequest.averageSpeed());
    // Off: what the client sends is ignored and the stored value kept — clients get masked nulls
    // and
    // send the whole ride back, writing them would wipe the values (docs/LEDGER_*.md API-237).
    if (ride.getTeam().isEnableGroupCapacity()) {
      group.setMaxParticipants(groupRequest.maxParticipants());
    }
    group.setPractice(groupRequest.practice());
    group.setSortOrder(sortOrder);
    group.setRoute(groupRoute);
    if (ride.getTeam().isEnableGroupLeader()) {
      group.setLeader(
          groupLeaders.resolve(ride.getTeam().getId(), group.getLeader(), groupRequest.leaderId()));
    }
  }

  /**
   * Every route the request names — its groups' — looked up once each, before
   * anything is written, then made to fit the ride's visibility: refused with the list of the
   * {@code TEAM} ones under a ride that is not {@code TEAM}, or raised with {@code
   * alignVisibility} (docs/LEDGER_*.md API-176, decision D5). Routes are looked up in {@code
   * team} only, so an alignment never reaches another team's.
   */
  private Map<String, Route> routesOf(String teamSlug, Team team, RideRequest request) {
    Map<String, Route> routes = new LinkedHashMap<>();
    for (GroupRequest group : request.groups()) {
      String slug = group.routeSlug();
      if (slug != null && !routes.containsKey(slug)) {
        routes.put(slug, routeService.get(teamSlug, slug));
      }
    }
    routeVisibilityCompatibility.fitRoutes(
        team, request.visibility(), routes.values(), request.alignsVisibility());
    return routes;
  }

  /**
   * Marks the routes the caller made for this ride from the ride sheet (docs/LEDGER_*.md API-246):
   * those of {@code createdRouteSlugs} that one of the groups names, that the caller created and
   * that are made for no ride nor trip yet. Any other slug is ignored. {@code routes} are already loaded
   * (team only, visible to the caller), so this reads nothing and writes once, natively: the
   * route's version and {@code updated_at} stay as they are, and a first link is never rewritten.
   */
  private void markCreatedRoutes(
      Ride ride, Team team, User caller, RideRequest request, Map<String, Route> routes) {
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
    routeRepository.markCreatedForRide(
        ride.getId(), team.getId(), toMark.stream().map(Route::getId).toList());
    toMark.forEach(r -> r.setCreatedForRideId(ride.getId()));
  }

  private static @Nullable Route routeOf(Map<String, Route> routes, @Nullable String routeSlug) {
    return routeSlug == null ? null : routes.get(routeSlug);
  }

  /**
   * The route of the first group of the request that names one: what locates a ride its start
   * place does not (a ride has no route of its own).
   */
  private static @Nullable Route firstGroupRoute(Map<String, Route> routes, RideRequest request) {
    return request.groups().stream()
        .map(GroupRequest::routeSlug)
        .filter(Objects::nonNull)
        .findFirst()
        .map(routes::get)
        .orElse(null);
  }

  /** The routes a ride uses: its groups'. */
  private static List<@Nullable Route> routesOf(Ride ride) {
    List<@Nullable Route> routes = new ArrayList<>();
    ride.getGroups().forEach(group -> routes.add(group.getRoute()));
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
  @CheckAccess(entityType = EntityType.RIDE, action = ActionType.UPDATE)
  public RideDto updateRide(String teamSlug, String rideSlug, RideRequest request) {
    Team team = teamService.getTeam(teamSlug);
    Ride ride = findBySlug(team, rideSlug);
    User user = pedalonsContext.getUser();
    Status previousStatus = ride.getStatus();
    Instant previousDateTime = ride.getDateTime();
    ZoneId previousZone = ride.zone();
    Instant previousPublishAt = ride.getPublishAt();
    Long previousStartPlaceId = ride.getStart() != null ? ride.getStart().getId() : null;
    Long versionBeforeSave = ride.getVersion();
    // Each group's start before the save: a rider is told of the time of their own group
    // (docs/LEDGER_*.md NOTIF-13).
    Map<Long, Instant> previousGroupStarts = groupStarts(ride);
    // The groups that had no route yet: the arrival of one is news to its riders (WEB-253).
    Set<Long> previousRoutelessGroups = routelessGroups(ride);
    // And the route of the others: one replaced by another is news too (NOTIF-31).
    Map<Long, Long> previousGroupRoutes = groupRoutes(ride);
    List<List<Long>> previousThumbnailInput = ThumbnailService.rideInput(ride);

    // The caller's copy is stale — someone saved, or the ride was published on schedule, since it
    // was read. Before anything changes; no expectedVersion, no check (the mobile app, the old
    // form).
    Long expectedVersion = request.expectedVersion();
    if (expectedVersion != null && !expectedVersion.equals(ride.getVersion())) {
      throw new ConflictException(ErrorCode.RIDE_VERSION_CONFLICT);
    }

    validateVisibility(team, request);
    // The template before the routes: raiseNextNumber below would otherwise take them backwards.
    lockTemplate(team, request.templateId());
    // Every route looked up, and fitted to the visibility, before anything changes (API-176).
    Map<String, Route> routes = routesOf(teamSlug, team, request);
    ride.setVisibility(request.visibility());
    attachToTemplate(team, ride, request.templateId());

    ride.setName(request.name());
    ride.setStatus(request.status());
    Place startPlace = getPlace(request.startPlaceId(), team);
    Place endPlace = getPlace(request.endPlaceId(), team);
    ride.setStart(startPlace);
    ride.setEnd(endPlace);
    // Once the place and the groups' routes are known: a new start place keeps the wall time and
    // moves the instant (plan §2.5), which RideUpdated below then reports (docs/LEDGER_*.md
    // API-60).
    ZoneId zone = eventTimezoneResolver.ride(team, startPlace, firstGroupRoute(routes, request));
    ride.setTimezone(zone.getId());
    ride.setDateTime(request.dateTime().toInstant(zone));
    PublishAtRule.check(
        request.status(), request.publishAt(), zone, previousPublishAt, previousZone);
    if (request.status() == Status.DRAFT) {
      ride.setPublishAt(EventDateTime.toInstant(request.publishAt(), zone));
    } else {
      ride.setPublishAt(null);
    }
    updateMedia(ride, request.media());

    // Never empty a collection with orphanRemoval to refill it right after: setProperties looks a
    // route up, and any query makes Hibernate run its flush-time cascades — which would see the
    // emptied collection, declare every group an orphan and delete it. Putting them back afterwards
    // does not bring them back. So the groups stay in place and only the unclaimed ones leave,
    // once.
    Map<Long, RideGroup> orphanedGroups =
        ride.getGroups().stream().collect(Collectors.toMap(RideGroup::getId, Function.identity()));
    int sortOrder = 0;
    for (GroupRequest groupRequest : request.groups()) {
      Long groupId = TsidUtils.toLongNullable(groupRequest.id());
      if (groupId == null) {
        createRideGroup(routes, user, ride, groupRequest, sortOrder, zone);
      } else {
        RideGroup existingRideGroup = orphanedGroups.remove(groupId);
        if (existingRideGroup == null) {
          throw new NotFoundException(EntityType.RIDE_GROUP, groupRequest.id());
        }
        // A time sent back unchanged, the ride keeping its wall time, keeps the group's day — an
        // unchanged save or a change of date moves nothing (docs/LEDGER_*.md API-101). Anything
        // else is a time entered anew (API-343). Read before the save.
        boolean sameTimes =
            Objects.equals(
                    groupRequest.time(),
                    EventTimezoneResolver.ownTime(
                        previousDateTime, existingRideGroup.getStartAt(), previousZone))
                && previousDateTime
                    .atZone(previousZone)
                    .toLocalTime()
                    .equals(ride.getDateTime().atZone(zone).toLocalTime());
        long dayOffset =
            sameTimes
                ? EventTimezoneResolver.dayOffset(
                    previousDateTime, existingRideGroup.getStartAt(), previousZone)
                : EventTimezoneResolver.enteredDayOffset(
                    ride.getDateTime(), groupRequest.time(), zone);
        setProperties(
            routes, ride, existingRideGroup, groupRequest, sortOrder, user, zone, dayOffset);
      }
      sortOrder++;
    }
    // The riders of a removed group lose their registration with it (orphanRemoval): each is told,
    // once the ride is published — a draft has nobody registered.
    if (ride.getStatus() == Status.PUBLISHED) {
      for (RideGroup removed : orphanedGroups.values()) {
        List<Long> riders =
            removed.getParticipations().stream().map(p -> p.getUser().getId()).toList();
        if (!riders.isEmpty()) {
          notificationPublisher.publish(
              new RideGroupRemoved(
                  ride.getId(), removed.getId(), removed.getName(), riders, removed.getStartAt()),
              team,
              user);
        }
      }
    }
    ride.getGroups().removeAll(orphanedGroups.values());
    markCreatedRoutes(ride, team, user, request, routes);
    // Once the groups are final — departure, times, routes and speeds all count (API-85).
    publicationEndCalculator.refresh(ride);
    // Tags notify nobody (plan D23): RideUpdated below only looks at the date and the start place.
    tagService.replaceTags(ride, request.tagIds());

    rideRepository.persist(ride);
    SavedVersion.raise(rideRepository.getEntityManager(), ride, versionBeforeSave);

    thumbnailService.requestRideThumbnails(ride, previousThumbnailInput);
    notificationPublisher.publicationStatusChanged(ride, previousStatus, user);
    contentChanges.emit(ChangeType.RIDE, ride.getId(), ChangeNature.EDITED);
    // Only a ride that stays published has riders to warn; the resolver compares the state before
    // with the state after the delay, so an edit undone in the meantime notifies nobody. A group's
    // own time moved alone counts: its riders leave at another time (docs/LEDGER_*.md NOTIF-13).
    if (previousStatus == Status.PUBLISHED
        && ride.getStatus() == Status.PUBLISHED
        && (!previousDateTime.equals(ride.getDateTime())
            || !Objects.equals(previousStartPlaceId, startPlace != null ? startPlace.getId() : null)
            || groupStartMoved(ride, previousGroupStarts)
            || (routeChangeNotifications
                && (routeArrived(ride, previousRoutelessGroups)
                    || routeReplaced(ride, previousGroupRoutes))))) {
      notificationPublisher.publish(
          new RideUpdated(
              ride.getId(),
              previousDateTime,
              previousStartPlaceId,
              previousGroupStarts,
              // Null when the switch is off: no ROUTE nor ROUTE_CHANGED reaches the stored event.
              routeChangeNotifications ? previousRoutelessGroups : null,
              routeChangeNotifications ? previousGroupRoutes : null),
          team,
          user,
          Duration.ofSeconds(updateDelaySeconds));
    }

    return toDto(ride);
  }

  /** Ids of the saved groups with no route. */
  private static Set<Long> routelessGroups(Ride ride) {
    Set<Long> ids = new HashSet<>();
    for (RideGroup group : ride.getGroups()) {
      if (group.getId() != null && group.getRoute() == null) {
        ids.add(group.getId());
      }
    }
    return ids;
  }

  /** Whether a group that had no route now has one. */
  private static boolean routeArrived(Ride ride, Set<Long> previousRoutelessGroups) {
    for (RideGroup group : ride.getGroups()) {
      if (group.getId() != null
          && group.getRoute() != null
          && previousRoutelessGroups.contains(group.getId())) {
        return true;
      }
    }
    return false;
  }

  /** Group id → route id, for the saved groups with a route. */
  private static Map<Long, Long> groupRoutes(Ride ride) {
    Map<Long, Long> routes = new HashMap<>();
    for (RideGroup group : ride.getGroups()) {
      if (group.getId() != null && group.getRoute() != null) {
        routes.put(group.getId(), group.getRoute().getId());
      }
    }
    return routes;
  }

  /** Whether a group that had a route now has another one. */
  private static boolean routeReplaced(Ride ride, Map<Long, Long> previousGroupRoutes) {
    for (RideGroup group : ride.getGroups()) {
      Long previous = group.getId() != null ? previousGroupRoutes.get(group.getId()) : null;
      if (previous != null
          && group.getRoute() != null
          && !previous.equals(group.getRoute().getId())) {
        return true;
      }
    }
    return false;
  }

  /** Group id → start, for the groups the ride has — saved ones only. */
  private static Map<Long, Instant> groupStarts(Ride ride) {
    Map<Long, Instant> starts = new HashMap<>();
    for (RideGroup group : ride.getGroups()) {
      if (group.getId() != null) {
        starts.put(group.getId(), group.getStartAt());
      }
    }
    return starts;
  }

  /** Whether a group the ride already had leaves at another time than before the save. */
  private static boolean groupStartMoved(Ride ride, Map<Long, Instant> previousGroupStarts) {
    for (RideGroup group : ride.getGroups()) {
      Instant previous = group.getId() != null ? previousGroupStarts.get(group.getId()) : null;
      if (previous != null && !previous.equals(group.getStartAt())) {
        return true;
      }
    }
    return false;
  }

  /**
   * Changes the status alone — groups, route and media stay as they are. Same side effects as a
   * status change through {@link #updateRide}: a scheduled publication is dropped unless the ride
   * goes back to draft, and the transition is announced through the notification outbox.
   */
  @Transactional
  @CheckAccess(entityType = EntityType.RIDE, action = ActionType.UPDATE)
  public RideDto updateStatus(String teamSlug, String rideSlug, Status status) {
    Team team = teamService.getTeam(teamSlug);
    Ride ride = findBySlug(team, rideSlug);
    Status previousStatus = ride.getStatus();
    ride.setStatus(status);
    if (status != Status.DRAFT) {
      ride.setPublishAt(null);
    }
    rideRepository.persist(ride);
    notificationPublisher.publicationStatusChanged(ride, previousStatus, pedalonsContext.getUser());
    contentChanges.emit(ChangeType.RIDE, ride.getId(), ChangeNature.STATUS);
    return toDto(ride);
  }

  @Transactional
  @CheckAccess(entityType = EntityType.RIDE, action = ActionType.UPDATE)
  public RideDto updateSlug(String teamSlug, String slug, String newSlug) {
    Team team = teamService.getTeam(teamSlug);
    RideDto updated = super.updateSlug(team, slug, newSlug);
    if (!updated.getSlug().equals(slug)) {
      // Every later signal carries the new slug: a page open under the old one learns the move
      // (docs/LEDGER_*.md API-260).
      contentChanges.emit(
          ContentChange.slugChanged(ChangeType.RIDE, TsidUtils.toLong(updated.getId()), slug));
    }
    return updated;
  }

  @Transactional
  @CheckAccess(entityType = EntityType.RIDE, action = ActionType.DELETE)
  public void deleteRide(String teamSlug, String rideSlug) {
    Team team = teamService.getTeam(teamSlug);
    Ride ride = findBySlug(team, rideSlug);

    ride.setDeleted(true);
    rideRepository.persist(ride);
    // A draft has no audience and a cancelled ride was already told (NOTIF-32).
    if (ride.getStatus() == Status.PUBLISHED) {
      notificationPublisher.rideWithdrawn(
          ride, RideCancelled.Withdrawal.DELETED, pedalonsContext.getUser());
    }
    contentChanges.emit(ChangeType.RIDE, ride.getId(), ChangeNature.DELETED);
  }

  @CheckAccess(entityType = EntityType.RIDE, action = ActionType.DELETE)
  @Transactional
  public void purgeRide(String teamSlug, String rideSlug) {
    Team team = teamService.getTeam(teamSlug);
    Ride ride = findForPurge(team, rideSlug, true);
    // Announced before the rows go: the notification is built by loading the object (the trash
    // of another organizer drops the line, docs/LEDGER_*.md API-260).
    contentChanges.emit(ChangeType.RIDE, ride.getId(), ChangeNature.DELETED);
    List<Long> participationIds =
        ride.getGroups().stream()
            .flatMap(g -> g.getParticipations().stream())
            .map(p -> p.getId())
            .toList();
    purge.purgeSatellites(
        team,
        List.of(ride.getId()),
        ReportTargetType.RIDE,
        "rideId",
        ride.getId(),
        participationIds);
    // gps_route_syncs rows are left to the planner, which has the worker remove the route at the
    // service before deleting them.
    purge.remove(ride, "Ride");
  }

  @CheckAccess(entityType = EntityType.RIDE, action = ActionType.DELETE)
  @Transactional
  public RideDto undeleteRide(String teamSlug, String rideSlug) {
    Team team = teamService.getTeam(teamSlug);
    Ride ride = findBySlugIncludeDeleted(team, rideSlug);
    requireNotRemovedByModeration(ride);
    // A deleted ride does not hold its routes back (RouteVisibilityCompatibility): one may have
    // gone
    // TEAM since. Refused then, with the list — no request body to carry alignVisibility, so the
    // routes are raised first (docs/LEDGER_*.md API-176).
    routeVisibilityCompatibility.fitRoutes(team, ride.getVisibility(), routesOf(ride), false);
    ride.setDeleted(false);
    rideRepository.persist(ride);
    // Restored with its status untouched: a published ride is visible at once, and its riders may
    // have been told it was off (NOTIF-32).
    if (ride.getStatus() == Status.PUBLISHED) {
      notificationPublisher.rideReinstated(ride, pedalonsContext.getUser());
    }
    contentChanges.emit(ChangeType.RIDE, ride.getId(), ChangeNature.RESTORED);
    return toDto(ride);
  }

  /**
   * How many of the people a cancellation would tell can be reached by push (docs/LEDGER_*.md
   * NOTIF-34): the audience of the notification — registered members whose group has not left, the
   * caller left out. Those who muted the team count: a cancellation reaches them. No number once a
   * registered rider's group has left.
   */
  @CheckAccess(entityType = EntityType.RIDE, action = ActionType.UPDATE)
  public PushReachDto cancellationReach(String teamSlug, String rideSlug) {
    Team team = teamService.getTeam(teamSlug);
    Ride ride = findBySlug(team, rideSlug);
    if (ride.isDeleted() || ride.getStatus() != Status.PUBLISHED) {
      return pushReachService.of(List.of(), null);
    }
    Instant now = Instant.now();
    Long callerId = pedalonsContext.getUser().getId();
    List<RideParticipationRepository.RegisteredStart> riders =
        participationRepository.findRegisteredMemberStarts(ride.getId());
    List<Long> ahead =
        riders.stream()
            .filter(rider -> rider.startAt().isAfter(now))
            .map(rider -> rider.user().getId())
            .filter(id -> !id.equals(callerId))
            .toList();
    // Once a group with someone registered has left, no number: moving a start back and forth
    // would otherwise count any set of people apart, down to one.
    if (riders.stream().anyMatch(rider -> !rider.startAt().isAfter(now))) {
      return pushReachService.withheld(ahead.size());
    }
    return pushReachService.of(ahead, null);
  }

  /**
   * Writes to the people registered to a ride, or to one of its groups (docs/LEDGER_*.md
   * NOTIF-33): whoever may edit the ride, while it is published and the group has not left. Sent in
   * this transaction — see {@code NotificationDispatchService.sendRideMessage}. The text is never
   * logged.
   *
   * <p>The count returned is that of the people written to <em>before</em> those who blocked the
   * sender are left out, so that nobody can tell they were blocked.
   */
  @Transactional
  @CheckAccess(entityType = EntityType.RIDE, action = ActionType.UPDATE)
  public RideMessageAnswer sendMessage(
      String teamSlug, String rideSlug, RideMessageRequest request) {
    Team team = teamService.getTeam(teamSlug);
    Ride ride = findBySlug(team, rideSlug);
    Instant now = Instant.now();
    Long groupId = null;
    // A team admin still finds a deleted ride, which keeps its status: its riders were told it is
    // off.
    if (ride.isDeleted() || ride.getStatus() != Status.PUBLISHED) {
      throw new ConflictException(ErrorCode.RIDE_MESSAGE_CLOSED);
    }
    if (request.groupId() != null) {
      groupId = TsidUtils.toLong(request.groupId());
      Long id = groupId;
      RideGroup group =
          rideGroupRepository
              .findByIdAndRide(id, ride.getId())
              .orElseThrow(() -> new NotFoundException(EntityType.RIDE_GROUP, id));
      if (group.hasLeft(now)) {
        throw new ConflictException(ErrorCode.RIDE_MESSAGE_CLOSED);
      }
    } else if (!ride.getGroups().isEmpty()
        && ride.getGroups().stream().allMatch(group -> group.hasLeft(now))) {
      throw new ConflictException(ErrorCode.RIDE_MESSAGE_CLOSED);
    }
    User sender = pedalonsContext.getUser();
    checkMessageLimits(sender, ride);

    List<RideParticipationRepository.RegisteredStart> recipients =
        participationRepository.findMessageRecipients(ride.getId(), groupId, now).stream()
            .filter(rider -> !rider.user().getId().equals(sender.getId()))
            .toList();
    if (recipients.isEmpty()) {
      throw new ConflictException(ErrorCode.RIDE_MESSAGE_NO_RECIPIENT);
    }
    Set<Long> blockers =
        userBlockRepository.findBlockersOf(
            sender.getId(), recipients.stream().map(rider -> rider.user().getId()).toList());
    notificationDispatchService.sendRideMessage(
        ride,
        recipients.stream().filter(rider -> !blockers.contains(rider.user().getId())).toList(),
        sender,
        request.message());
    return new RideMessageAnswer(recipients.size());
  }

  /**
   * Refuses the message once either 24-hour limit is reached; a refused send counts for nothing.
   * The sender then the ride are locked until the commit, always in that order, so that sends in
   * flight together cannot all miss one another.
   */
  private void checkMessageLimits(User sender, Ride ride) {
    advisoryLock.lockUntilEndOfTransaction("ride-message:sender:" + sender.getId());
    advisoryLock.lockUntilEndOfTransaction("ride-message:ride:" + ride.getId());
    Instant now = Instant.now();
    Instant since = now.minus(MESSAGE_WINDOW);
    long wait =
        Math.max(
            messageWaitSeconds(
                notificationEventRepository.findMessageTimesByRide(ride.getId(), since),
                maxMessagesPerRide,
                now),
            messageWaitSeconds(
                notificationEventRepository.findMessageTimesByActor(sender.getId(), since),
                maxMessagesPerSender,
                now));
    if (wait > 0) {
      throw new TooManyRequestsException(ErrorCode.RIDE_MESSAGE_RATE_LIMITED, wait);
    }
  }

  /**
   * Seconds until one more message fits: when the oldest of those that must leave the window does,
   * rounded up, one at least; zero under the limit. {@code times} is oldest first.
   */
  private static long messageWaitSeconds(List<Instant> times, int max, Instant now) {
    if (times.size() < max) {
      return 0;
    }
    if (times.isEmpty()) {
      return MESSAGE_WINDOW.toSeconds(); // A limit of zero: messages are turned off.
    }
    Instant freed = times.get(times.size() - Math.max(1, max)).plus(MESSAGE_WINDOW);
    return Math.max(1, (Duration.between(now, freed).toMillis() + 999) / 1000);
  }

  @Transactional
  @CheckAccess(entityType = EntityType.RIDE, action = ActionType.JOIN)
  public RideParticipationDto joinGroup(String teamSlug, String rideSlug, Long groupId) {
    Team team = teamService.getTeam(teamSlug);
    Ride ride = findBySlug(team, rideSlug);
    // Before the group is read and its participations loaded: concurrent joins of this ride queue
    // here, and each check below sees the joins committed before it (docs/LEDGER_*.md API-98,
    // API-99).
    rideRepository.lockForJoin(ride);
    // The access check read the status before the lock: a cancellation or unpublish committed in
    // between is only visible now.
    if (ride.getStatus() != Status.PUBLISHED) {
      throw new ForbiddenException();
    }

    RideGroup group =
        rideGroupRepository
            .findByIdAndRide(groupId, ride.getId())
            .orElseThrow(() -> new NotFoundException(EntityType.RIDE_GROUP, groupId));

    Optional<RideParticipation> existingParticipation =
        participationRepository.findByUserAndRide(pedalonsContext.getUserId(), ride.getId());

    if (existingParticipation.isPresent()) {
      throw new ConflictException(ALREADY_REGISTERED);
    }
    checkJoinable(group);

    return RideParticipationDto.from(register(group, team));
  }

  /**
   * Moves the caller from their group of the ride to {@code groupId}, in one transaction
   * (docs/LEDGER_*.md API-171): leaving then joining in two calls left them registered nowhere
   * when the second failed. Under the same lock and the same checks as {@link #joinGroup} for the
   * group joined; any refusal — full, gone, another ride's group — rolls back, the registration
   * left as it was.
   *
   * <p>The old registration is deleted and a new one written, which is what leaving then joining
   * did: the organisers get one « a rejoint le groupe … » naming the new group, and a
   * notification of the old registration still queued resolves to nobody ({@link RideJoined} is
   * keyed by the registration). Switching to the group already joined changes nothing and
   * notifies nobody.
   *
   * @return the registration in {@code groupId}, and whether it is a new one
   */
  @Transactional
  @CheckAccess(entityType = EntityType.RIDE, action = ActionType.JOIN)
  public RideSwitchAnswer switchGroup(String teamSlug, String rideSlug, Long groupId) {
    Team team = teamService.getTeam(teamSlug);
    Ride ride = findBySlug(team, rideSlug);
    // As joinGroup: concurrent joins and switches of this ride queue here, before any group is
    // read (docs/LEDGER_*.md API-98, API-99).
    rideRepository.lockForJoin(ride);
    if (ride.getStatus() != Status.PUBLISHED) {
      throw new ForbiddenException();
    }

    RideGroup target =
        rideGroupRepository
            .findByIdAndRide(groupId, ride.getId())
            .orElseThrow(() -> new NotFoundException(EntityType.RIDE_GROUP, groupId));
    RideParticipation current =
        participationRepository
            .findByUserAndRide(pedalonsContext.getUserId(), ride.getId())
            .orElseThrow(() -> new BusinessException(NOT_REGISTERED));
    if (current.getRideGroup().getId().equals(target.getId())) {
      return new RideSwitchAnswer(RideParticipationDto.from(current), false);
    }
    checkJoinable(target);

    RideGroup origin = current.getRideGroup();
    origin.getParticipations().remove(current);
    participationRepository.delete(current);
    return new RideSwitchAnswer(RideParticipationDto.from(register(target, team)), true);
  }

  /**
   * What a group must be for the caller to join it, once the ride is locked: not gone — the
   * group's own start, so a later group stays open once the ride's first one has left
   * (docs/LEDGER_*.md API-170) — and not full.
   */
  private void checkJoinable(RideGroup group) {
    // The clients hide « Rejoindre » once the group has left; the rule is here. Leaving stays
    // open, to correct who actually came. RideGroup.hasLeft is also what the permissions block of a
    // ride detail reads (docs/LEDGER_*.md API-176).
    if (group.hasLeft(Instant.now())) {
      throw new ConflictException(ErrorCode.RIDE_PAST);
    }
    checkCapacity(group);
  }

  private RideParticipation register(RideGroup group, Team team) {
    RideParticipation participation = new RideParticipation(group, pedalonsContext.getUser());
    group.addParticipation(participation);
    participationRepository.persist(participation);
    notificationPublisher.publish(
        new RideJoined(participation.getId()), team, pedalonsContext.getUser());
    return participation;
  }

  private void checkCapacity(RideGroup group) {
    if (!group.hasCapacity()) {
      throw new ConflictException(ErrorCode.GROUP_FULL);
    }
  }

  @Transactional
  @CheckAccess(entityType = EntityType.RIDE, action = ActionType.LEAVE)
  public void leaveGroup(String teamSlug, String rideSlug, Long groupId) {
    // The access check vouched for the ride of the URL only: the group must be one of its own, or a
    // published ride of a team the caller belongs to would unregister them from any other ride —
    // cancelled, draft, or of a team they left (docs/LEDGER_*.md SEC-38).
    Team team = teamService.getTeam(teamSlug);
    Ride ride = findBySlug(team, rideSlug);
    RideGroup group =
        rideGroupRepository
            .findByIdAndRide(groupId, ride.getId())
            .orElseThrow(() -> new NotFoundException(EntityType.RIDE_GROUP, groupId));

    RideParticipation participation =
        participationRepository
            .findByUserAndGroup(pedalonsContext.getUserId(), group.getId())
            .orElseThrow(() -> new BusinessException(NOT_REGISTERED));

    participationRepository.delete(participation);
  }
}
