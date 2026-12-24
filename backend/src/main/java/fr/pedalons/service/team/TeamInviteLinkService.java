package fr.pedalons.service.team;

import fr.pedalons.common.TokenUtils;
import fr.pedalons.common.exception.BusinessException;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.team.TeamInviteLink;
import fr.pedalons.domain.team.UserTeam;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.teams.request.CreateInviteLinkRequest;
import fr.pedalons.dto.teams.response.InviteLinkPreviewDto;
import fr.pedalons.dto.teams.response.MemberDto;
import fr.pedalons.dto.teams.response.TeamInviteLinkDto;
import fr.pedalons.enums.ActionType;
import fr.pedalons.enums.EntityType;
import fr.pedalons.repository.team.TeamInviteLinkRepository;
import fr.pedalons.repository.team.TeamRepository;
import fr.pedalons.repository.team.UserTeamRepository;
import fr.pedalons.repository.user.UserRepository;
import fr.pedalons.service.security.ClientAddress;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.annotation.CheckAccess;
import fr.pedalons.service.security.annotation.Logged;
import fr.pedalons.service.security.annotation.Public;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;

/**
 * The team's invitation link (docs/LEDGER_*.md API-340): one per team, with an end date, revocable,
 * pasted in the club's messaging. No e-mail is sent and it gives the Member role only.
 *
 * <p>Managing it takes the right of the e-mail invitations. Opening it joins nobody — a mail or
 * chat preview robot reads at most the team's name: joining is an explicit POST by a signed-in
 * person. Every link that cannot be used answers the same {@code TEAM_INVITE_INVALID}, which says
 * nothing of a team. Never log a token or a link's URL.
 */
@ApplicationScoped
public class TeamInviteLinkService {

  /** The site's page for a link; {@code token} is a parameter the access logs redact. */
  private static final String JOIN_PATH = "/join?token=";

  @Inject TeamInviteLinkRepository linkRepository;

  @Inject TeamRepository teamRepository;

  @Inject UserTeamRepository userTeamRepository;

  @Inject UserRepository userRepository;

  @Inject TeamService teamService;

  @Inject TeamMembershipService membershipService;

  @Inject InviteLinkGuard guard;

  @Inject ClientAddress clientAddress;

  @Inject DomainResolver domainResolver;

  @Inject PedalonsQueryContext pedalonsContext;

  // ---------------------------------------------------------------- administration

  @CheckAccess(entityType = EntityType.USER_TEAM, action = ActionType.CREATE)
  public TeamInviteLinkDto get(String teamSlug) {
    Team team = teamService.getTeam(teamSlug);
    return linkRepository
        .findLiveByTeam(team.getId())
        .map(this::toDto)
        .orElseGet(TeamInviteLinkDto::none);
  }

  /** A new link, which replaces the team's: the previous one stops working at once. */
  @CheckAccess(entityType = EntityType.USER_TEAM, action = ActionType.CREATE)
  @Transactional
  public TeamInviteLinkDto create(String teamSlug, CreateInviteLinkRequest request) {
    Team team = teamService.getTeam(teamSlug);
    // Two creations at once would both find no row to delete and collide on the team.
    teamRepository.lockForMembership(team.getId());
    linkRepository.deleteByTeam(team.getId());
    TeamInviteLink link =
        new TeamInviteLink(
            userRepository.findById(pedalonsContext.getUser().getId()),
            team,
            TokenUtils.generateSecureToken(),
            Instant.now()
                .plus(request.validityDays(), ChronoUnit.DAYS)
                .truncatedTo(ChronoUnit.MICROS));
    linkRepository.persist(link);
    return toDto(link);
  }

  /** Idempotent: nothing to revoke is not an error. */
  @CheckAccess(entityType = EntityType.USER_TEAM, action = ActionType.CREATE)
  @Transactional
  public void revoke(String teamSlug) {
    Team team = teamService.getTeam(teamSlug);
    teamRepository.lockForMembership(team.getId());
    linkRepository.deleteByTeam(team.getId());
  }

  // ---------------------------------------------------------------- the holder's side

  /**
   * What the page opened by the link shows, signed in or not: the team's name, and its slug to a
   * member only. Reads, never writes.
   */
  @Public
  public InviteLinkPreviewDto preview(String token) {
    Team team = requireLive(token).getTeam();
    User user = pedalonsContext.getUserNullable();
    boolean member =
        user != null
            && userTeamRepository.findByUserAndTeam(user.getId(), team.getId()).isPresent();
    return new InviteLinkPreviewDto(team.getName(), member ? team.getSlug() : null);
  }

  /**
   * Makes the signed-in person a member of the link's team. Idempotent: someone already a member
   * gets their membership back, role untouched.
   */
  @Logged
  @Transactional
  public MemberDto join(String token) {
    TeamInviteLink link = requireLive(token);
    Team team = link.getTeam();
    User user = pedalonsContext.getUser();
    // Before reading the membership: a double click would otherwise insert it twice.
    teamRepository.lockForMembership(team.getId());
    // Revoked or replaced while waiting for the lock.
    if (!linkRepository.isLive(link.getId())) {
      throw new BusinessException(ErrorCode.TEAM_INVITE_INVALID);
    }
    Optional<UserTeam> existing = userTeamRepository.findByUserAndTeam(user.getId(), team.getId());
    if (existing.isPresent()) {
      return MemberDto.from(existing.get());
    }
    return membershipService.addMemberFromLink(team, user, link.getCreatedBy());
  }

  // ---------------------------------------------------------------- internals

  /**
   * The link is looked up before the guard, which only ever refuses a link that leads nowhere: a
   * club behind one address that wore out a dead link must still get in by the new one. A token of
   * 256 bits is not found by trying, so the answer to a good one gives nothing away.
   */
  private TeamInviteLink requireLive(String token) {
    Long domainId = pedalonsContext.getDomainId();
    return linkRepository
        .findLiveByToken(domainId, token)
        .orElseThrow(() -> {
          String address = clientAddress.counterKey();
          guard.requireAllowed(domainId, address);
          guard.recordFailure(domainId, address);
          return new BusinessException(ErrorCode.TEAM_INVITE_INVALID);
        });
  }

  private TeamInviteLinkDto toDto(TeamInviteLink link) {
    return new TeamInviteLinkDto(
        true,
        domainResolver.getEffectiveBaseUrl() + JOIN_PATH + link.getToken(),
        link.getExpiresAt());
  }
}
