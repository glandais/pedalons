package fr.pedalons.repository.notification;

import fr.pedalons.domain.notification.TeamCommentWebhookDelivery;
import fr.pedalons.enums.NotificationDeliveryStatus;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;

/** The team comment webhooks' send queue (NOTIF-23) — the same claim, mark and recovery as {@code NotificationDeliveryRepository}. */
@ApplicationScoped
public class TeamCommentWebhookDeliveryRepository
    implements PanacheRepository<TeamCommentWebhookDelivery> {

  @SuppressWarnings("unchecked")
  public List<Long> lockDue(Instant now, int limit) {
    return getEntityManager()
        .createNativeQuery(
            """
            select id from team_comment_webhook_deliveries
            where status = 'PENDING' and next_attempt_at <= :now
            order by next_attempt_at
            limit :limit
            for update skip locked
            """,
            Long.class)
        .setParameter("now", Timestamp.from(now))
        .setParameter("limit", limit)
        .getResultList();
  }

  public int markSending(List<Long> ids, Instant now) {
    return update(
        "status = ?1, attempts = attempts + 1, lastAttemptAt = ?2 where id in ?3",
        NotificationDeliveryStatus.SENDING,
        now,
        ids);
  }

  /** With the event snapshot and the webhook, in one query. */
  public List<TeamCommentWebhookDelivery> findWithContent(List<Long> ids) {
    return getEntityManager()
        .createQuery(
            "select d from TeamCommentWebhookDelivery d"
                + " join fetch d.event"
                + " join fetch d.webhook w"
                + " join fetch w.team t"
                + " join fetch t.domain"
                + " where d.id in :ids"
                + " order by d.nextAttemptAt, d.id",
            TeamCommentWebhookDelivery.class)
        .setParameter("ids", ids)
        .getResultList();
  }

  public int resetStuck(Instant lastAttemptBefore, int maxAttempts) {
    update(
        "status = ?1, errorMessage = ?2 where status = ?3 and lastAttemptAt < ?4 and attempts >="
            + " ?5",
        NotificationDeliveryStatus.FAILED,
        "Stuck in SENDING after the last attempt",
        NotificationDeliveryStatus.SENDING,
        lastAttemptBefore,
        maxAttempts);
    return update(
        "status = ?1 where status = ?2 and lastAttemptAt < ?3",
        NotificationDeliveryStatus.PENDING,
        NotificationDeliveryStatus.SENDING,
        lastAttemptBefore);
  }

  public long deleteByEventIds(List<Long> eventIds) {
    return delete("event.id in ?1", eventIds);
  }

  public long deleteByWebhook(Long webhookId) {
    return delete("webhook.id", webhookId);
  }
}
