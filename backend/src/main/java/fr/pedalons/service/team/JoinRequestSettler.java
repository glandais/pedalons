package fr.pedalons.service.team;

import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.team.TeamJoinRequest;
import fr.pedalons.domain.user.User;
import fr.pedalons.repository.notification.NotificationRepository;
import fr.pedalons.repository.team.TeamJoinRequestRepository;
import fr.pedalons.service.notification.NotificationService;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

/**
 * Closes the requests to join a team that no longer ask anything (docs/LEDGER_*.md API-341). Apart
 * from {@link TeamJoinRequestService} so that every way into a team can call it without a cycle.
 */
@ApplicationScoped
public class JoinRequestSettler {

  @Inject TeamJoinRequestRepository requestRepository;

  @Inject NotificationRepository notificationRepository;

  @Inject NotificationService notificationService;

  /**
   * The person is in the team, however they got there: their requests go, and the administrators'
   * notification stops counting as unread.
   */
  @Transactional(Transactional.TxType.MANDATORY)
  public void settle(Team team, User user) {
    Optional<TeamJoinRequest> pending = requestRepository.findPending(team.getId(), user.getId());
    requestRepository.deleteAllOf(team.getId(), user.getId());
    pending.ifPresent(r -> notificationRepository.expireJoinRequest(r.getId(), Instant.now()));
  }

  /** The team no longer takes requests from outside: the pending ones go, notifications too. */
  @Transactional(Transactional.TxType.MANDATORY)
  public void settleAll(Team team) {
    List<Long> pending = requestRepository.findPendingIds(team.getId());
    if (pending.isEmpty()) {
      return;
    }
    requestRepository.deletePending(team.getId());
    notificationService.forgetJoinRequests(pending);
  }
}
