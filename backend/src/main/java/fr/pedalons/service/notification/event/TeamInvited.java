package fr.pedalons.service.notification.event;

import fr.pedalons.enums.NotificationChange;
import fr.pedalons.enums.NotificationType;
import org.jspecify.annotations.Nullable;

/**
 * An invitation to a team was sent. Queued for every invitation, whether or not an account holds
 * the address: the resolver looks the account up, off the request, so the inviter learns nothing
 * about who has one.
 */
public record TeamInvited(long invitationId, @Nullable NotificationChange change)
    implements NotificationEvent {

  public TeamInvited(long invitationId) {
    this(invitationId, null);
  }

  /**
   * A request to join, or its answer (docs/LEDGER_*.md API-341): carried by this type, which every
   * release reads, with {@code invitationId} holding the request's id. Fanned out in the request
   * that causes it, never left queued.
   */
  public static TeamInvited joinRequest(long requestId, NotificationChange change) {
    return new TeamInvited(requestId, change);
  }

  @Override
  public NotificationType type() {
    return NotificationType.TEAM_INVITATION;
  }

  @Override
  public String dedupKey() {
    return change == null
        ? type().name() + ":" + invitationId
        : type().name() + ":JOIN:" + invitationId + ":" + change.name();
  }
}
