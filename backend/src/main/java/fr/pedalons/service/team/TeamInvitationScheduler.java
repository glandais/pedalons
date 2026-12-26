package fr.pedalons.service.team;

import fr.pedalons.common.Crons;
import fr.pedalons.repository.team.TeamInvitationRepository;
import fr.pedalons.repository.team.TeamInviteLinkRepository;
import fr.pedalons.repository.team.TeamJoinRequestRepository;
import fr.pedalons.service.notification.NotificationService;
import io.quarkus.logging.Log;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.eclipse.microprofile.config.inject.ConfigProperty;

/**
 * Keeps the invitation table honest.
 *
 * <p>Two jobs, and the first is not cosmetic: the "one live invitation per (team, address)" index
 * keys on the status, so a lapsed invitation goes on occupying the slot until something marks it
 * {@code EXPIRED}. Without this sweep, an address invited once and never answered could never be
 * invited again.
 *
 * <p>Deliberately separate from {@code AuthCleanupScheduler}, which <em>deletes</em> tokens once
 * they are used or expired. Applying that rule here would erase every accepted and every revoked
 * invitation within a day, and who let whom into a team should outlive the invitation itself.
 */
@ApplicationScoped
public class TeamInvitationScheduler {

  @Inject TeamInvitationRepository invitationRepository;

  @Inject TeamInviteLinkRepository inviteLinkRepository;

  @Inject TeamJoinRequestRepository joinRequestRepository;

  @Inject NotificationService notificationService;

  @ConfigProperty(name = "pedalons.teams.join-requests.retry-days", defaultValue = "30")
  int joinRequestRetryDays;

  @ConfigProperty(name = "pedalons.teams.join-requests.pending-days", defaultValue = "90")
  int joinRequestPendingDays;

  @ConfigProperty(name = "pedalons.teams.invitations.retention-days", defaultValue = "365")
  int retentionDays;

  @Scheduled(cron = "0 30 3 * * ?", timeZone = Crons.ZONE)
  @Transactional
  void sweepInvitations() {
    // A lapsed link is already unusable; nothing is kept of it (docs/LEDGER_*.md API-340).
    inviteLinkRepository.deleteExpired();
    sweepJoinRequests();
    long expired = invitationRepository.expireOverdue();
    long purged = invitationRepository.deleteOldTerminal(retentionDays);
    if (expired > 0 || purged > 0) {
      Log.infof("Invitation sweep: %d marked expired, %d old rows purged", expired, purged);
    }
  }

  /** The retention of requests to join (docs/LEDGER_*.md API-341). */
  private void sweepJoinRequests() {
    Instant now = Instant.now();
    long withdrawn = joinRequestRepository.deleteWithdrawnBefore(now.minus(1, ChronoUnit.DAYS));
    long declined =
        joinRequestRepository.deleteDeclinedBefore(
            now.minus(joinRequestRetryDays, ChronoUnit.DAYS));
    List<Long> overdue =
        joinRequestRepository.findPendingIdsBefore(
            now.minus(joinRequestPendingDays, ChronoUnit.DAYS));
    long unanswered = joinRequestRepository.deletePendingByIds(overdue);
    // The name leaves the administrators' inboxes with the request.
    notificationService.forgetJoinRequests(overdue);
    if (withdrawn + declined + unanswered > 0) {
      Log.infof(
          "Join request sweep: %d withdrawn, %d declined, %d unanswered deleted",
          withdrawn, declined, unanswered);
    }
  }
}
