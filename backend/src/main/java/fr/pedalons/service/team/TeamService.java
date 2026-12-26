package fr.pedalons.service.team;

import static fr.pedalons.dto.error.ErrorCode.*;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.common.exception.BadRequestException;
import fr.pedalons.common.exception.BusinessException;
import fr.pedalons.common.exception.ConflictException;
import fr.pedalons.domain.common.TeamEntity;
import fr.pedalons.domain.place.Place;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.team.TeamSlugRedirect;
import fr.pedalons.domain.team.UserTeam;
import fr.pedalons.domain.trip.Trip;
import fr.pedalons.domain.trip.TripStage;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.common.PedalonsPage;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.limits.response.PlannerQuotaDto;
import fr.pedalons.dto.teams.request.TeamRequest;
import fr.pedalons.dto.teams.response.JoinRequestDto;
import fr.pedalons.dto.teams.response.MemberCountByRoleDto;
import fr.pedalons.dto.teams.response.TeamDetailDto;
import fr.pedalons.dto.teams.response.TeamListResponse;
import fr.pedalons.dto.teams.response.TeamTimezoneChangeItemDto;
import fr.pedalons.dto.teams.response.TeamTimezoneChangePreviewDto;
import fr.pedalons.dto.teams.response.TeamTimezoneDto;
import fr.pedalons.dto.teams.response.TimezoneChangeEntityType;
import fr.pedalons.enums.ActionType;
import fr.pedalons.enums.EntityType;
import fr.pedalons.enums.SortDirection;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.enums.TeamSortBy;
import fr.pedalons.enums.Visibility;
import fr.pedalons.infrastructure.exception.*;
import fr.pedalons.repository.migration.BiketeamMigrationMapRepository;
import fr.pedalons.repository.place.PlaceRepository;
import fr.pedalons.repository.team.TeamJoinRequestRepository;
import fr.pedalons.repository.team.TeamQuery;
import fr.pedalons.repository.team.TeamRepository;
import fr.pedalons.repository.team.TeamStatsRepository;
import fr.pedalons.repository.team.UserTeamRepository;
import fr.pedalons.service.asset.AssetService;
import fr.pedalons.service.common.SlugService;
import fr.pedalons.service.common.TeamPermissions;
import fr.pedalons.service.limits.PlanLimits;
import fr.pedalons.service.limits.PlannerQuota;
import fr.pedalons.service.security.CallerSession;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.SecurityVerifier;
import fr.pedalons.service.security.annotation.CheckAccess;
import fr.pedalons.service.team.request.MinRole;
import fr.pedalons.service.team.response.TeamAndRole;
import fr.pedalons.service.team.response.TeamStats;
import fr.pedalons.service.timezone.EventTimezoneResolver;
import fr.pedalons.service.timezone.TeamTimezoneChange;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;
import java.time.DateTimeException;
import java.time.Instant;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jspecify.annotations.Nullable;

@ApplicationScoped
public class TeamService {

  @Inject UserTeamRepository userTeamRepository;

  @Inject BiketeamMigrationMapRepository biketeamMigrationMapRepository;

  @Inject protected TeamRepository teamRepository;

  @Inject TeamStatsRepository teamStatsRepository;

  @Inject protected AssetService assetService;

  @Inject protected SlugService slugService;

  @Inject PedalonsQueryContext pedalonsContext;

  @Inject EntityManager em;

  @Inject EventTimezoneResolver eventTimezoneResolver;

  @Inject TeamTimezoneChange teamTimezoneChange;

  @Inject PlanLimits planLimits;

  @Inject PlannerQuota plannerQuota;

  @Inject SecurityVerifier securityVerifier;

  @Inject PlaceRepository placeRepository;

  @Inject CallerSession callerSession;

  @Inject JoinRequestSettler joinRequestSettler;

  @Inject TeamJoinRequestRepository joinRequestRepository;

  @ConfigProperty(name = "pedalons.teams.join-requests.retry-days", defaultValue = "30")
  int joinRequestRetryDays;

  /**
   * Resolves a team by slug.
   *
   * <p>Deliberately NOT memoized per request, even though a team-scoped endpoint resolves the same
   * slug two or three times (the {@code @CheckAccess} interceptor, then the service method). Caching
   * it broke two invariants the tests pin down: {@link #requirePinnedTeam} is an authorization guard
   * that must run on every resolution, not just the first, and a team mutated through a different
   * transaction mid-request (see {@code TripServiceTest.shouldThrowOnLeaveWhenTripsDisabled}) must
   * be re-read rather than served stale. One extra indexed SELECT is the cheaper trade.
   */
  public Team getTeam(String teamSlug) {
    Long domainId = pedalonsContext.getDomainId();
    Team team =
        teamRepository
            .findBySlugAndDomain(domainId, teamSlug)
            .or(() ->
                slugService.resolveTeamRedirect(domainId, teamSlug).map(TeamSlugRedirect::getTeam))
            .orElseThrow(() -> new NotFoundException(EntityType.TEAM, teamSlug));
    // A pinned alias host serves only its team; every other team of the parent domain is invisible,
    // even after a slug redirect. Checked here so all team-scoped endpoints inherit it.
    requirePinnedTeam(team.getId(), () -> new NotFoundException(EntityType.TEAM, teamSlug));
    return team;
  }

  protected TeamAndRole getTeamAndRole(Long id) {
    boolean platformAdmin = isPlatformAdmin();
    requirePinnedTeam(id, () -> new NotFoundException(EntityType.TEAM, id));
    return teamRepository
        .findOne(
            pedalonsContext.getDomainId(), id, pedalonsContext.getUserIdNullable(), platformAdmin)
        .orElseThrow(() -> new NotFoundException(EntityType.TEAM, id));
  }

  private void requirePinnedTeam(Long teamId, Supplier<RuntimeException> notFound) {
    Long pinnedTeamId = pedalonsContext.getPinnedTeamIdNullable();
    if (pinnedTeamId != null && !pinnedTeamId.equals(teamId)) {
      throw notFound.get();
    }
  }

  private boolean isPlatformAdmin() {
    return pedalonsContext.isPlatformAdmin();
  }

  @Transactional
  @CheckAccess(entityType = EntityType.TEAM, action = ActionType.CREATE)
  public TeamDetailDto createTeam(TeamRequest request) {
    Domain domain = pedalonsContext.getDomain();
    if (domain.isSingleTeam() && teamRepository.existsByDomain(domain.getId())) {
      throw new BusinessException(TEAM_CREATION_DISABLED);
    }
    // No cap on how many teams one person creates or administers (docs/LEDGER_*.md API-230).
    User creator = pedalonsContext.getUser();
    Long domainId = domain.getId();
    String slug =
        slugService.generateSlug(
            request.name(),
            SlugService.TEAM_FALLBACK,
            s ->
                teamRepository.existsBySlugAndDomain(domainId, s)
                    || slugService.isReservedTeamSlug(s));
    slugService.clearTeamRedirect(domainId, slug);

    Team team = new Team(domain, creator, request.name(), slug, request.visibility());
    // Born open, FREE (docs/LEDGER_*.md BILL-10): the plan's caps protect the platform, not a
    // closed door the platform admin has to open. Its admins choose its visibility, at creation
    // and after, whatever the plan (docs/LEDGER_*.md API-227, API-228). Born joinable unless the
    // request says otherwise.
    team.setJoinable(request.joinable() == null || request.joinable());
    applyFeatureFlags(team, request);
    team.setGeometry(request.geometry());
    String timezone = request.timezone();
    if (timezone != null) {
      team.setTimezone(validZone(timezone).getId());
      // Built by the constructor, with the default zone.
      team.getAboutPage().setTimezone(team.getTimezone());
    }

    teamRepository.persistAndFlush(team);
    assetService.updateAssets(team.getAboutPage(), request.media());
    teamRepository.persist(team);

    UserTeam membership = new UserTeam(creator, creator, team, TeamRole.ADMIN);
    userTeamRepository.persist(membership);
    // The creator's role in the new team is to be read, not remembered as absent
    // (docs/LEDGER_*.md API-177).
    pedalonsContext.invalidateTeamRoles();

    // The meeting place, in the same transaction, set as the default start and end
    // (docs/LEDGER_*.md API-303).
    var meetingPlace = request.meetingPlace();
    if (meetingPlace != null) {
      Place place = new Place(creator, team, meetingPlace.name(), true, true);
      place.setAddress(meetingPlace.address());
      place.setGeometry(request.geometry());
      placeRepository.persist(place);
      team.setDefaultStartPlace(place);
      team.setDefaultEndPlace(place);
      teamRepository.persist(team);
    }

    // The creator administers it, so may create routes: the quota is theirs to see.
    return TeamDetailDto.from(
        new TeamAndRole(team, TeamRole.ADMIN, 1L),
        TeamPermissions.of(team, TeamRole.ADMIN, isPlatformAdmin(), callerSession.scopes()),
        assetService,
        false,
        TeamStats.EMPTY,
        null,
        planLimits.forTeam(team),
        plannerQuota.teamQuota(team),
        // The creator administers the team, so lists its places: the default ones show.
        true,
        null);
  }

  @Transactional
  @CheckAccess(entityType = EntityType.TEAM, action = ActionType.LIST)
  public TeamListResponse listTeams(
      @Nullable MinRole minRole, @Nullable String search, int page, int size) {
    return listTeams(minRole, search, null, null, null, page, size);
  }

  /**
   * @param joinable restricts to teams that do (or do not) accept join requests — the "discover a
   *     team" screen. Null keeps both.
   * @param sortBy null keeps the name order; the team id always ends the key
   */
  @Transactional
  @CheckAccess(entityType = EntityType.TEAM, action = ActionType.LIST)
  public TeamListResponse listTeams(
      @Nullable MinRole minRole,
      @Nullable String search,
      @Nullable Boolean joinable,
      @Nullable TeamSortBy sortBy,
      @Nullable SortDirection sortDir,
      int page,
      int size) {
    // A platform admin's directory of every team is the plain listing; "my teams" (minRole) and
    // discovery (joinable) are personal views and apply the real membership (docs/LEDGER_*.md
    // API-137).
    boolean allTeams = isPlatformAdmin() && minRole == null && joinable == null;
    PedalonsPage<TeamAndRole> teams =
        teamRepository.find(
            TeamQuery.builder()
                .domainId(pedalonsContext.getDomainId())
                .pinnedTeamId(pedalonsContext.getPinnedTeamIdNullable())
                .userId(pedalonsContext.getUserIdNullable())
                .minRole(minRole)
                .search(search)
                .joinable(joinable)
                .sortBy(sortBy)
                .sortDir(sortDir)
                .page(page)
                .size(size)
                .platformAdmin(allTeams)
                .build());
    // A team card counts what the caller's real role shows: explicit, since a one-row page would
    // otherwise be a team-scoped query, where the platform admin's bypass applies.
    Map<Long, TeamStats> stats =
        loadStats(teams.items().stream().map(t -> t.team().getId()).toList(), false);
    // Read once for the page: the session is in the request's cache, no query per row
    // (docs/LEDGER_*.md API-279).
    boolean platformAdmin = isPlatformAdmin();
    var scopes = callerSession.scopes();
    List<TeamDetailDto> dtos =
        teams.items().stream()
            .map(teamAndRole ->
                TeamDetailDto.from(
                    teamAndRole,
                    TeamPermissions.of(
                        teamAndRole.team(), teamAndRole.teamRole(), platformAdmin, scopes),
                    assetService,
                    false,
                    stats.getOrDefault(teamAndRole.team().getId(), TeamStats.EMPTY),
                    planLimits.forTeam(teamAndRole.team())))
            .toList();
    return new TeamListResponse(dtos, teams.total(), page, size);
  }

  @CheckAccess(entityType = EntityType.TEAM, action = ActionType.READ)
  public TeamDetailDto getTeamDetailDto(String teamSlug) {
    Team team = getTeam(teamSlug);
    TeamAndRole teamAndRole = getTeamAndRole(team.getId());
    boolean platformAdmin = isPlatformAdmin();
    // The header of a team the caller opened: a platform admin counts what its lists show them.
    TeamStats stats =
        loadStats(List.of(team.getId()), platformAdmin).getOrDefault(team.getId(), TeamStats.EMPTY);
    // The split per role is the administration panel's: one more query, for administrators only.
    boolean admin =
        platformAdmin || (teamAndRole.teamRole() != null && teamAndRole.teamRole().isAdmin());
    MemberCountByRoleDto memberCountByRole =
        admin
            ? MemberCountByRoleDto.from(teamStatsRepository.countMembersByRole(team.getId()))
            : null;
    // The planner quota is for whoever may draw a route of the team: one query, for this one team.
    PlannerQuotaDto plannerQuota =
        securityVerifier.canAccess(EntityType.ROUTE, ActionType.CREATE, List.of(teamSlug))
            ? this.plannerQuota.teamQuota(team)
            : null;
    return TeamDetailDto.from(
        teamAndRole,
        // What the caller's token may do here, not only their role (docs/LEDGER_*.md API-279).
        TeamPermissions.of(team, teamAndRole.teamRole(), platformAdmin, callerSession.scopes()),
        assetService,
        platformAdmin,
        stats,
        memberCountByRole,
        planLimits.forTeam(team),
        plannerQuota,
        // Places are organizer-only data.
        securityVerifier.canAccess(EntityType.PLACE, ActionType.LIST, List.of(teamSlug)),
        myJoinRequest(team, teamAndRole));
  }

  /**
   * Where the caller's request to join stands: one query, for this one team, and only for someone
   * signed in who is not a member (docs/LEDGER_*.md API-341). Not told to an application nor a
   * device: asking to join is the member's own affair.
   */
  private @Nullable JoinRequestDto myJoinRequest(Team team, TeamAndRole teamAndRole) {
    Long userId = pedalonsContext.getUserIdNullable();
    if (userId == null || teamAndRole.teamRole() != null || pedalonsContext.isDelegated()) {
      return null;
    }
    return joinRequestRepository
        .findCurrent(
            team.getId(), userId, Instant.now().minus(joinRequestRetryDays, ChronoUnit.DAYS))
        .map(request -> JoinRequestDto.from(request, joinRequestRetryDays))
        .orElse(null);
  }

  /**
   * Content counters for a whole page of teams: two queries, whatever the page size.
   *
   * <p>The obvious implementation — ask each team for its rides and its routes — is two queries per
   * row, and it is the reason this indirection exists at all.
   */
  private Map<Long, TeamStats> loadStats(List<Long> teamIds, boolean platformAdmin) {
    return teamStatsRepository.load(
        teamIds,
        pedalonsContext.getDomainId(),
        pedalonsContext.getUserIdNullable(),
        pedalonsContext.getPinnedTeamIdNullable(),
        platformAdmin);
  }

  @Transactional
  @CheckAccess(entityType = EntityType.TEAM, action = ActionType.UPDATE)
  public TeamDetailDto updateTeam(String teamSlug, TeamRequest request) {
    Team team = getTeam(teamSlug);
    if (team.getVisibility() != Visibility.TEAM && request.visibility() == Visibility.TEAM) {
      // Before anything is written: a request to join being made commits first and is dropped
      // below, or waits and then finds the team private (docs/LEDGER_*.md API-341). The team's row
      // comes before a person's lock, as everywhere. Re-read: an edit may have committed meanwhile.
      teamRepository.lockForMembership(team.getId());
      em.refresh(team);
    }

    team.setName(request.name());
    if (team.getVisibility() != Visibility.TEAM && request.visibility() == Visibility.TEAM) {
      makeContentTeamOnly(team);
      joinRequestSettler.settleAll(team);
    }
    team.setVisibility(request.visibility());
    // The about page has no visibility of its own: no endpoint sets it, GET team serves its text to
    // whoever reads the team. It follows the team both ways, or a team reopened after having been
    // private keeps its about page's images closed (docs/LEDGER_*.md API-350).
    team.getAboutPage().setVisibility(request.visibility());
    if (request.joinable() != null) {
      team.setJoinable(request.joinable());
    }
    applyFeatureFlags(team, request);
    team.setGeometry(request.geometry());
    team.setDefaultStartPlace(teamPlace(request.defaultStartPlaceId(), team));
    team.setDefaultEndPlace(teamPlace(request.defaultEndPlaceId(), team));
    String timezone = request.timezone();
    if (timezone != null) {
      changeTimezone(team, validZone(timezone));
    }
    assetService.updateAssets(team.getAboutPage(), request.media());

    teamRepository.persist(team);
    return getTeamDetailDto(teamSlug);
  }

  private @Nullable Place teamPlace(@Nullable String placeId, Team team) {
    if (placeId == null) {
      return null;
    }
    return placeRepository
        .findByIdAndTeam(TsidUtils.toLong(placeId), team.getId())
        .orElseThrow(() -> new NotFoundException(EntityType.PLACE, placeId));
  }

  /**
   * A new zone for the team, and for its upcoming content that no place locates, at constant wall
   * time (plan §9). The team's own pages, ads and routes follow at their next save: their dates
   * are timestamps, not rendezvous (docs/LEDGER_*.md API-60).
   */
  private void changeTimezone(Team team, ZoneId zone) {
    ZoneId previous = EventTimezoneResolver.teamZone(team);
    if (previous.equals(zone)) {
      return;
    }
    // Before the team's zone moves: an entity without a stored zone reads the team's.
    teamTimezoneChange.apply(team, previous, zone);
    team.setTimezone(zone.getId());
  }

  /**
   * What {@link #changeTimezone} would rewrite for {@code timezone}, without writing anything: the
   * settings screen shows it before the admin confirms (docs/LEDGER_*.md API-60, plan §9). Shares
   * {@link TeamTimezoneChange#plan} with the change itself, so that the two cannot diverge.
   */
  @Transactional
  @CheckAccess(entityType = EntityType.TEAM, action = ActionType.UPDATE)
  public TeamTimezoneChangePreviewDto previewTimezoneChange(String teamSlug, String timezone) {
    Team team = getTeam(teamSlug);
    ZoneId from = EventTimezoneResolver.teamZone(team);
    ZoneId to = validZone(timezone);
    Instant now = Instant.now();
    List<TeamEntity> plan = teamTimezoneChange.plan(team, from, to);
    // Upcoming by the entity's own time, as TeamTimezoneChange.apply decides what moves: a ride one
    // of whose groups has left still counts here as long as its own time is ahead.
    List<TeamEntity> upcoming =
        plan.stream()
            .filter(entity -> !entity.getDateTime().isBefore(now))
            .sorted(Comparator.comparing(TeamService::previewStart))
            .toList();
    return new TeamTimezoneChangePreviewDto(
        from.getId(),
        to.getId(),
        upcoming.size(),
        plan.size() - upcoming.size(),
        upcoming.stream()
            .limit(TeamTimezoneChangePreviewDto.MAX_ITEMS)
            .map(TeamService::previewItem)
            .toList());
  }

  private static TeamTimezoneChangeItemDto previewItem(TeamEntity entity) {
    TimezoneChangeEntityType type =
        switch (entity) {
          case Ride ignored -> TimezoneChangeEntityType.RIDE;
          case TripStage ignored -> TimezoneChangeEntityType.TRIP_STAGE;
          case Trip ignored -> TimezoneChangeEntityType.TRIP;
          default -> TimezoneChangeEntityType.POST;
        };
    String tripTitle = entity instanceof TripStage stage ? stage.getTrip().getName() : null;
    return new TeamTimezoneChangeItemDto(
        type,
        TsidUtils.toString(entity.getId()),
        entity.getSlug(),
        entity.getName(),
        tripTitle,
        previewStart(entity));
  }

  /** The start the preview shows and sorts by: a ride's first departure (docs/LEDGER_*.md API-345). */
  private static Instant previewStart(TeamEntity entity) {
    return entity instanceof Ride ride ? ride.firstStart() : entity.getDateTime();
  }

  private static ZoneId validZone(String timezone) {
    try {
      return ZoneId.of(timezone);
    } catch (DateTimeException e) {
      throw new BadRequestException(ErrorCode.INVALID_TIMEZONE, e);
    }
  }

  /**
   * The zone of a point for the team's editors, else the team's: what the editors label their
   * date fields with while a start place or a route is being chosen (docs/LEDGER_*.md API-60). The
   * same rule as a saved entity, which is resolved by the backend alone.
   */
  @CheckAccess(entityType = EntityType.PLACE, action = ActionType.LIST)
  public TeamTimezoneDto getTimezone(String teamSlug, @Nullable Double lat, @Nullable Double lon) {
    Team team = getTeam(teamSlug);
    if (lat == null || lon == null) {
      return new TeamTimezoneDto(EventTimezoneResolver.teamZone(team).getId());
    }
    return new TeamTimezoneDto(
        eventTimezoneResolver
            .locate(lat, lon)
            .orElseGet(() -> EventTimezoneResolver.teamZone(team))
            .getId());
  }

  /**
   * A team going private takes its content with it: everything becomes team-only, deleted content
   * too, so that restoring it does not bring it back public. Going private is a decision to close
   * the team, and leaving its content readable by link would silently undo it (docs/LEDGER_*.md
   * API-176, decision D3).
   *
   * <p>A private team may still publish an item by link only ({@link
   * fr.pedalons.service.common.ContentVisibilityRules}, docs/LEDGER_*.md API-228), item by item.
   * The reverse move leaves the content as it is: making it public is a decision per item. Only the
   * about page follows the team back ({@link #updateTeam}, docs/LEDGER_*.md API-350).
   */
  private void makeContentTeamOnly(Team team) {
    for (String entity : List.of("TeamEntity", "RideTemplate")) {
      em.createStatement(
              "update "
                  + entity
                  + " e set e.visibility = :team where e.team.id = :teamId"
                  + " and e.visibility <> :team")
          .setParameter("team", Visibility.TEAM)
          .setParameter("teamId", team.getId())
          .execute();
    }
    // A managed entity the bulk update bypassed: brought in line so no later flush writes it back.
    team.getAboutPage().setVisibility(Visibility.TEAM);
  }

  /** The modules a team opts into — the same on creation as on every later edit. */
  private static void applyFeatureFlags(Team team, TeamRequest request) {
    team.setEnableTrips(request.enableTrips());
    team.setEnableAds(request.enableAds());
    team.setEnablePosts(request.enablePosts());
    team.setEnableRides(request.enableRides());
    team.setEnableRoutes(request.enableRoutes());
    team.setEnableMemberDirectory(request.enableMemberDirectory());
    // Null: left as it is (true on a creation, by the entity default). docs/LEDGER_*.md API-237.
    if (request.enableGroupCapacity() != null) {
      team.setEnableGroupCapacity(request.enableGroupCapacity());
    }
    if (request.enableGroupLeader() != null) {
      team.setEnableGroupLeader(request.enableGroupLeader());
    }
    if (request.enableRideStories() != null) {
      team.setEnableRideStories(request.enableRideStories());
    }
    if (request.enableRollCall() != null) {
      team.setEnableRollCall(request.enableRollCall());
    }
    if (request.postsAsTeamByDefault() != null) {
      team.setPostsAsTeamByDefault(request.postsAsTeamByDefault());
    }
  }

  @Transactional
  @CheckAccess(entityType = EntityType.TEAM, action = ActionType.DELETE)
  public void deleteTeam(String teamSlug) {
    Team team = getTeam(teamSlug);
    if (pedalonsContext.isPlatformAdmin()) {
      trash(team);
    } else {
      delete(team);
    }
  }

  /**
   * Deletes a team the caller has already resolved and authorized — the one deletion shared by
   * {@code DELETE /teams/{slug}} and the erasure of an account that was alone in its teams. A soft
   * delete: the team and everything it holds stay in the database, invisible.
   *
   * <p>Takes the entity, not a slug: the erasure spans the whole domain, and {@link #getTeam} would
   * refuse any team but the pinned one on a pinned alias host.
   *
   * <p><b>Refused for a team migrated from biketeam</b>: once switched over, biketeam redirects the
   * team's old addresses here and would send them to a 404 (docs/LEDGER_*.md MIG-5). Only a platform
   * admin trashes one, through {@link #deleteTeam} or the platform console, for a copy that was
   * never switched over: Pédalons cannot tell the two apart (MIG-18).
   *
   * @throws BusinessException {@code MIGRATED_TEAM} for a migrated team
   */
  @Transactional
  public void delete(Team team) {
    if (biketeamMigrationMapRepository.isMigratedTeam(team.getId())) {
      throw new BusinessException(MIGRATED_TEAM);
    }
    trash(team);
  }

  private void trash(Team team) {
    team.setDeleted(true);
    teamRepository.persist(team);
    // Nobody has a role in a trashed team (docs/LEDGER_*.md API-177).
    pedalonsContext.invalidateTeamRoles();
  }

  @Transactional
  @CheckAccess(entityType = EntityType.TEAM, action = ActionType.UPDATE)
  public TeamDetailDto updateSlug(String teamSlug, String newSlug) {
    Long domainId = pedalonsContext.getDomainId();
    Team team = getTeam(teamSlug);
    String currentSlug = team.getSlug();
    // Validate new slug format
    if (!slugService.isValidSlug(newSlug)) {
      throw new BusinessException(INVALID_SLUG);
    }

    // No change needed
    if (currentSlug.equals(newSlug)) {
      return getTeamDetailDto(teamSlug);
    }

    // Check if new slug is already taken in this domain, deleted teams included — or by a web page
    if (teamRepository.existsBySlugAndDomain(domainId, newSlug)
        || slugService.isReservedTeamSlug(newSlug)) {
      throw new ConflictException(SLUG_TAKEN);
    }

    // Clear any existing redirect TO this new slug (reuse scenario)
    slugService.clearTeamRedirect(domainId, newSlug);

    // Create redirect from old slug to this team
    slugService.createTeamRedirect(team, currentSlug);

    // Update the slug
    team.setSlug(newSlug);
    teamRepository.persist(team);

    return getTeamDetailDto(teamSlug);
  }
}
