package fr.pedalons.service.team;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.common.exception.ConflictException;
import fr.pedalons.common.exception.TooManyRequestsException;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.team.TeamJoinRequest;
import fr.pedalons.domain.team.UserTeam;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.common.PedalonsPage;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.teams.request.CreateJoinRequestRequest;
import fr.pedalons.dto.teams.response.JoinRequestDto;
import fr.pedalons.dto.teams.response.JoinRequestListResponse;
import fr.pedalons.dto.teams.response.MemberDto;
import fr.pedalons.dto.teams.response.TeamJoinRequestDto;
import fr.pedalons.enums.ActionType;
import fr.pedalons.enums.EntityType;
import fr.pedalons.enums.JoinRequestStatus;
import fr.pedalons.enums.NotificationChange;
import fr.pedalons.enums.Visibility;
import fr.pedalons.infrastructure.exception.NotFoundException;
import fr.pedalons.infrastructure.hibernate.AdvisoryLock;
import fr.pedalons.repository.notification.NotificationRepository;
import fr.pedalons.repository.team.TeamJoinRequestRepository;
import fr.pedalons.repository.team.TeamRepository;
import fr.pedalons.repository.team.UserTeamRepository;
import fr.pedalons.repository.user.UserRepository;
import fr.pedalons.service.notification.NotificationDispatchService;
import fr.pedalons.service.notification.NotificationService;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.annotation.CheckAccess;
import fr.pedalons.service.security.annotation.Logged;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jspecify.annotations.Nullable;

/**
 * Requests to join a visible team that is not open to free joining (docs/LEDGER_*.md API-341).
 *
 * <p>Every write takes the team row lock first, then, for a new request, the person's advisory
 * lock: always in that order.
 *
 * <p>Reading and deciding is for administrators: gated on {@code USER_TEAM/CREATE}, never on {@code
 * LIST}, which organizers hold.
 */
@ApplicationScoped
public class TeamJoinRequestService {

  /** Largest page of requests. */
  private static final int MAX_PAGE_SIZE = 100;

  @Inject TeamService teamService;

  @Inject TeamMembershipService membershipService;

  @Inject TeamRepository teamRepository;

  @Inject UserTeamRepository userTeamRepository;

  @Inject UserRepository userRepository;

  @Inject TeamJoinRequestRepository requestRepository;

  @Inject NotificationRepository notificationRepository;

  @Inject NotificationDispatchService notificationDispatch;

  @Inject NotificationService notificationService;

  @Inject JoinRequestSettler settler;

  @Inject AdvisoryLock advisoryLock;

  @Inject PedalonsQueryContext pedalonsContext;

  @Inject EntityManager em;

  @ConfigProperty(name = "pedalons.teams.join-requests.retry-days", defaultValue = "30")
  int retryDays;

  @ConfigProperty(name = "pedalons.teams.join-requests.max-per-day", defaultValue = "10")
  int maxPerDay;

  // ---------------------------------------------------------------- the person's side

  /** Asks to join. Asking again while a request is pending returns it, and tells nobody twice. */
  @Logged
  @Transactional
  public JoinRequestDto request(String teamSlug, @Nullable CreateJoinRequestRequest body) {
    Team team = teamService.getTeam(teamSlug);
    Long userId = pedalonsContext.getUser().getId();
    // A private team answers an outsider as a slug that exists nowhere, before any lock is waited
    // for. getTeam does not check visibility.
    requireVisibleTo(team, teamSlug, pedalonsContext.teamRole(team.getId()) != null);

    teamRepository.lockForMembership(team.getId());
    // What the transaction waited for may have closed or trashed the team, or let the caller in.
    em.refresh(team);
    boolean member = userTeamRepository.findByUserAndTeam(userId, team.getId()).isPresent();
    if (team.isDeleted()) {
      throw new NotFoundException(EntityType.TEAM, teamSlug);
    }
    requireVisibleTo(team, teamSlug, member);
    if (member) {
      throw new ConflictException(ErrorCode.ALREADY_MEMBER);
    }
    if (team.isJoinable()) {
      throw new ConflictException(ErrorCode.TEAM_JOIN_REQUEST_NOT_NEEDED);
    }
    Optional<TeamJoinRequest> pending = requestRepository.findPending(team.getId(), userId);
    if (pending.isPresent()) {
      return JoinRequestDto.from(pending.get(), retryDays);
    }
    Instant now = Instant.now();
    if (requestRepository
        .findLatestDeclinedSince(team.getId(), userId, now.minus(retryDays, ChronoUnit.DAYS))
        .isPresent()) {
      throw new ConflictException(ErrorCode.TEAM_JOIN_REQUEST_TOO_SOON);
    }
    // Two teams are two row locks: the daily count needs one of the person's own.
    advisoryLock.lockUntilEndOfTransaction("team_join_requests:user:" + userId);
    if (requestRepository.countCreatedSince(
            pedalonsContext.getDomainId(), userId, now.minus(1, ChronoUnit.DAYS))
        >= maxPerDay) {
      throw new TooManyRequestsException(
          ErrorCode.TEAM_JOIN_REQUEST_RATE_LIMITED, Duration.ofDays(1).toSeconds());
    }

    String message = body == null ? null : body.message();
    TeamJoinRequest request =
        new TeamJoinRequest(
            team,
            userRepository.findById(userId),
            message == null || message.isBlank() ? null : message.strip());
    requestRepository.persistAndFlush(request);
    notificationDispatch.sendJoinRequest(request, NotificationChange.JOIN_REQUESTED);
    return JoinRequestDto.from(request, retryDays);
  }

  /**
   * Takes the pending request back: the team no longer sees it, its notification included. Nothing
   * pending is fine.
   */
  @Logged
  @Transactional
  public void withdraw(String teamSlug) {
    Team team = teamService.getTeam(teamSlug);
    Long userId = pedalonsContext.getUser().getId();
    requireVisibleTo(team, teamSlug, pedalonsContext.teamRole(team.getId()) != null);
    teamRepository.lockForMembership(team.getId());
    requestRepository
        .findPending(team.getId(), userId)
        .ifPresent(request -> {
          request.close(JoinRequestStatus.WITHDRAWN, Instant.now());
          notificationService.forgetJoinRequests(List.of(request.getId()));
        });
  }

  // ---------------------------------------------------------------- administration

  @CheckAccess(entityType = EntityType.USER_TEAM, action = ActionType.CREATE)
  public JoinRequestListResponse list(String teamSlug, int page, int size) {
    Team team = teamService.getTeam(teamSlug);
    int safePage = Math.max(0, page);
    int safeSize = Math.max(1, Math.min(size, MAX_PAGE_SIZE));
    PedalonsPage<TeamJoinRequest> requests =
        requestRepository.findPendingPage(team.getId(), safePage, safeSize);
    List<TeamJoinRequestDto> dtos =
        requests.items().stream().map(TeamJoinRequestDto::from).toList();
    return new JoinRequestListResponse(dtos, requests.total(), safePage, safeSize);
  }

  /** Lets the person in as a member. A full team leaves the request pending. */
  @CheckAccess(entityType = EntityType.USER_TEAM, action = ActionType.CREATE)
  @Transactional
  public MemberDto accept(String teamSlug, String requestId) {
    Team team = teamService.getTeam(teamSlug);
    TeamJoinRequest request = lockPending(team, requestId);
    User user = request.getUser();
    Optional<UserTeam> membership =
        userTeamRepository.findByUserAndTeam(user.getId(), team.getId());
    if (membership.isPresent()) {
      settler.settle(team, user);
      return MemberDto.from(membership.get());
    }
    MemberDto member =
        membershipService.addMemberFromRequest(
            team, user, userRepository.findById(pedalonsContext.getUser().getId()));
    notificationDispatch.sendJoinRequest(request, NotificationChange.JOIN_ACCEPTED);
    return member;
  }

  /** Refuses: the message is erased, and the person may ask again after the delay. */
  @CheckAccess(entityType = EntityType.USER_TEAM, action = ActionType.CREATE)
  @Transactional
  public void decline(String teamSlug, String requestId) {
    Team team = teamService.getTeam(teamSlug);
    TeamJoinRequest request = lockPending(team, requestId);
    User user = request.getUser();
    if (userTeamRepository.findByUserAndTeam(user.getId(), team.getId()).isPresent()) {
      // Already in: there is nothing to refuse, and nothing to tell them.
      settler.settle(team, user);
      return;
    }
    Instant now = Instant.now();
    request.close(JoinRequestStatus.DECLINED, now);
    notificationRepository.expireJoinRequest(request.getId(), now);
    notificationDispatch.sendJoinRequest(request, NotificationChange.JOIN_DECLINED);
  }

  // ---------------------------------------------------------------- internals

  /** The team row, then the request's: a decision and a withdrawal are taken one after the other. */
  private TeamJoinRequest lockPending(Team team, String requestId) {
    Long id = TsidUtils.toLong(requestId);
    teamRepository.lockForMembership(team.getId());
    return requestRepository
        .findPendingByIdForUpdate(team.getId(), id)
        .filter(request -> !request.getUser().isDeleted())
        .orElseThrow(() -> new ConflictException(ErrorCode.TEAM_JOIN_REQUEST_CLOSED));
  }

  /** The exception of {@link TeamService#getTeam} for an unknown slug, word for word. */
  private static void requireVisibleTo(Team team, String teamSlug, boolean member) {
    if (team.getVisibility() == Visibility.TEAM && !member) {
      throw new NotFoundException(EntityType.TEAM, teamSlug);
    }
  }
}
