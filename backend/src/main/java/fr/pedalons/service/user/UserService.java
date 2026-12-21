package fr.pedalons.service.user;

import fr.pedalons.common.exception.BadRequestException;
import fr.pedalons.common.exception.BusinessException;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.gps.response.GpsServiceConnectionDto;
import fr.pedalons.dto.publications.response.TeamPublicationDto;
import fr.pedalons.dto.users.request.UpdateUserRequest;
import fr.pedalons.dto.users.request.UserPreferencesRequest;
import fr.pedalons.dto.users.response.AccountDeletionImpactDto;
import fr.pedalons.dto.users.response.UserDto;
import fr.pedalons.enums.ThemePreference;
import fr.pedalons.enums.UnitSystem;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.repository.auth.OAuthConsentRepository;
import fr.pedalons.repository.gps.GpsServiceConnectionRepository;
import fr.pedalons.repository.team.TeamRepository;
import fr.pedalons.repository.team.UserTeamRepository;
import fr.pedalons.repository.user.UserRepository;
import fr.pedalons.service.gps.sync.GpsRouteSyncService;
import fr.pedalons.service.limits.PlannerQuota;
import fr.pedalons.service.security.CallerSession;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.annotation.Logged;
import fr.pedalons.service.team.TeamService;
import io.quarkus.narayana.jta.QuarkusTransaction;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.transaction.Transactional;
import java.time.DateTimeException;
import java.time.ZoneId;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

@ApplicationScoped
public class UserService {

  private static final Logger LOG = Logger.getLogger(UserService.class);

  /**
   * Accounts {@link #deleteUser} never erases: the store reviewers' demo account, whose data is
   * rebuilt by {@code mobile/screenshots/seed.py} and quoted in the review notes. A reviewer who
   * tries the deletion — App Review checks it works — would otherwise leave the next one nothing
   * to sign in to.
   */
  @ConfigProperty(name = "pedalons.account-deletion.protected-emails")
  Optional<List<String>> protectedEmails;

  @Inject AuthSessionRepository authSessionRepository;

  @Inject OAuthConsentRepository oauthConsentRepository;

  @Inject CallerSession callerSession;

  @Inject UserRepository userRepository;

  @Inject PedalonsQueryContext pedalonsContext;

  @Inject GpsServiceConnectionRepository gpsConnectionRepository;

  @Inject AccountErasureService accountErasureService;

  @Inject UserTeamRepository userTeamRepository;

  @Inject TeamRepository teamRepository;

  @Inject GpsRouteSyncService gpsRouteSyncService;

  @Inject TeamService teamService;

  @Inject PlannerQuota plannerQuota;

  @Logged
  public UserDto getUserDto() {
    return toDto(pedalonsContext.getUser());
  }

  /**
   * The member's own profile, connected GPS services included. Every endpoint that answers with a
   * {@link UserDto} goes through here: the clients replace their whole user with it (the SSR seeds
   * {@code /me} with the refresh's answer), so a profile without its services would show them
   * disconnected and send the member to connect them again.
   */
  public UserDto toDto(User user) {
    // An application's token holds no platform right and sees no connected service
    // (docs/LEDGER_*.md API-270).
    if (callerSession.oauthScopes().isPresent()) {
      return UserDto.forApplication(user, plannerQuota.personalQuota(user));
    }
    // Their route sync state in one query for all of them (docs/LEDGER_*.md API-120).
    List<GpsServiceConnectionDto> connections =
        gpsRouteSyncService.toDtos(
            user.getDomain().getId(), gpsConnectionRepository.findByUser(user.getId()));
    // The personal planner quota: two queries at most (docs/LEDGER_*.md BILL-10).
    return UserDto.from(user, connections, plannerQuota.personalQuota(user));
  }

  @Logged
  @Transactional
  public UserDto updateUser(UpdateUserRequest request) {
    User user = pedalonsContext.getUser();

    String displayName = request.displayName();
    if (displayName != null) {
      user.setDisplayName(displayName);
    }

    UnitSystem unitSystem = request.unitSystem();
    if (unitSystem != null) {
      user.setUnitSystem(unitSystem);
    }

    userRepository.persist(user);
    return toDto(user);
  }

  /**
   * Writes the display preferences the profile screen owns, leaving the rest of the profile alone.
   *
   * <p>A null field means "unchanged", not "clear": see {@link UserPreferencesRequest}. The one exception is
   * the timezone, where a blank string clears it.
   *
   * <p>The account's row is locked and read again first: two saves of the same account sent at once
   * (the web saves each setting as it changes) then follow one another, the second starting from
   * what the first wrote. Without the lock both read the same version and the second failed on
   * {@code User}'s {@code @Version} with a 500 (docs/LEDGER_*.md API-302). Each request carries only
   * the settings it changes, so both apply; a 409 would leave the client nothing to do.
   */
  @Logged
  @Transactional
  public UserDto updatePreferences(UserPreferencesRequest request) {
    User user = lockedCurrentUser();

    UnitSystem unitSystem = request.unitSystem();
    if (unitSystem != null) {
      user.setUnitSystem(unitSystem);
    }
    ThemePreference theme = request.theme();
    if (theme != null) {
      user.setTheme(theme);
    }
    String language = request.language();
    if (language != null) {
      user.setLanguage(language);
    }
    String timezone = request.timezone();
    if (timezone != null && timezone.isBlank()) {
      // Blank clears, like PlaceRequest.notes: back to "never chose", the device's zone applies.
      user.setTimezone(null);
    } else if (timezone != null) {
      try {
        ZoneId.of(timezone);
      } catch (DateTimeException e) {
        throw new BadRequestException(ErrorCode.INVALID_TIMEZONE, e);
      }
      user.setTimezone(timezone);
    }
    Boolean contactable = request.contactableByMembers();
    if (contactable != null) {
      user.setContactableByMembers(contactable);
    }

    userRepository.persist(user);
    return toDto(user);
  }

  /** The current user, its row locked {@code FOR UPDATE} and read again within this transaction. */
  private User lockedCurrentUser() {
    User current = pedalonsContext.getUser();
    EntityManager em = userRepository.getEntityManager();
    if (em.contains(current)) {
      em.refresh(current, LockModeType.PESSIMISTIC_WRITE);
      return current;
    }
    // Resolved before this transaction began: detached, so load it again under the lock.
    return em.find(User.class, current.getId(), LockModeType.PESSIMISTIC_WRITE);
  }

  /** What {@link #deleteUser} would do to the current user's teams, for the confirmation. */
  @Logged
  @Transactional
  public AccountDeletionImpactDto getDeletionImpact() {
    User user = pedalonsContext.getUser();
    Long domainId = pedalonsContext.getDomainId();
    // Three queries whatever the number of teams. A migrated team is named once, in its own list:
    // what the member must do about it is not what they do about the others.
    List<Team> migrated =
        userTeamRepository.findMigratedTeamsAdministeredAlone(user.getId(), domainId);
    Set<Long> migratedIds = migrated.stream().map(Team::getId).collect(Collectors.toSet());
    List<TeamPublicationDto> blockingTeams =
        userTeamRepository.findTeamsLeftWithoutAdmin(user.getId(), domainId).stream()
            .filter(team -> !migratedIds.contains(team.getId()))
            .map(TeamPublicationDto::ofMember)
            .toList();
    List<TeamPublicationDto> deletedTeams =
        userTeamRepository.findTeamsAdministeredAlone(user.getId(), domainId).stream()
            .filter(team -> !migratedIds.contains(team.getId()))
            .map(TeamPublicationDto::ofMember)
            .toList();
    List<TeamPublicationDto> migratedTeams =
        migrated.stream().map(TeamPublicationDto::ofMember).toList();
    return new AccountDeletionImpactDto(
        !blockingTeams.isEmpty() || !migratedTeams.isEmpty(),
        blockingTeams,
        deletedTeams,
        migratedTeams);
  }

  /**
   * Deletes the current account. Three steps, so that no transaction stays open while a GPS service
   * is called (docs/LEDGER_*.md API-120): the refusals are checked first, in their own transaction,
   * so that nothing is removed from a service for an account whose deletion is then refused; the
   * routes the automatic sync placed at the member's services are removed next, with no
   * transaction open and within a bounded time; the deletion itself runs last, in one transaction,
   * the refusals checked again, the member's teams locked first.
   */
  @Logged
  public void deleteUser() {
    User current = pedalonsContext.getUser();
    Long userId = current.getId();
    Long domainId = pedalonsContext.getDomainId();
    if (isProtected(current)) {
      // The reviewer sees the deletion go through — signed out, as after a real one — but nothing
      // is erased: they sign in again with the same credentials and find the same data.
      LOG.infof("Deletion of protected account %d skipped; its sessions are revoked", userId);
      QuarkusTransaction.requiringNew()
          .run(() -> {
            authSessionRepository.revokeAllByUserId(userId);
            oauthConsentRepository.deleteByUser(userId);
          });
      return;
    }
    QuarkusTransaction.requiringNew().run(() -> checkDeletable(userId, domainId));
    accountErasureService.removeSyncedRoutes(userId);
    QuarkusTransaction.requiringNew()
        .run(() -> {
          // Held until the memberships are gone: another admin of these teams leaving or erasing
          // their account waits, or is waited for (docs/LEDGER_*.md API-318).
          teamRepository.lockTeamsOf(userId);
          checkDeletable(userId, domainId);
          // A team they administer alone would be left with no member at all: it goes with the
          // account, through the same deletion as DELETE /teams/{slug}. The confirmation named
          // these teams (GET /users/me/deletion-impact).
          for (Team team : userTeamRepository.findTeamsAdministeredAlone(userId, domainId)) {
            teamService.delete(team);
          }
          // Erased now, not flagged for later: nothing ever came back for a flagged account,
          // and the policy, the app and the store listings all promise the data is gone.
          accountErasureService.erase(userRepository.findById(userId));
        });
    // The request context memoizes the active user; it is no longer active.
    pedalonsContext.invalidateUser();
  }

  private boolean isProtected(User user) {
    String email = user.getEmail().toLowerCase(Locale.ROOT);
    return protectedEmails.orElse(List.of()).stream()
        .anyMatch(protectedEmail -> protectedEmail.trim().toLowerCase(Locale.ROOT).equals(email));
  }

  private void checkDeletable(Long userId, Long domainId) {
    // A team that came from biketeam is where biketeam redirects its old addresses: the erasure
    // must not trash it, even with no other member (it would, below). Checked first, since what
    // the member must do differs: name another admin, or — a platform admin — cancel the
    // switch-over on biketeam before deleting the team.
    if (!userTeamRepository.findMigratedTeamsAdministeredAlone(userId, domainId).isEmpty()) {
      throw new BusinessException(ErrorCode.SOLE_MIGRATED_TEAM_ADMIN);
    }
    // The erasure drops every membership and promotes nobody: the last admin of a team others
    // still belong to would leave them a team no one can run. They name another admin, or delete
    // the team, first — the same rule as leaving the team (LAST_ADMIN).
    if (!userTeamRepository.findTeamsLeftWithoutAdmin(userId, domainId).isEmpty()) {
      throw new BusinessException(ErrorCode.SOLE_TEAM_ADMIN);
    }
  }
}
