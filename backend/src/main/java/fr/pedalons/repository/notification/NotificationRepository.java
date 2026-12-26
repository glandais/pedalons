package fr.pedalons.repository.notification;

import fr.pedalons.domain.notification.Notification;
import fr.pedalons.enums.NotificationChange;
import fr.pedalons.enums.NotificationType;
import fr.pedalons.service.notification.event.TeamInvited;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.persistence.TypedQuery;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

@ApplicationScoped
public class NotificationRepository implements PanacheRepository<Notification> {

  private static final String WHERE_INBOX =
      " where n.recipient.id = :recipientId and n.domainId = :domainId";

  /**
   * Unread: not opened, and not past its rendezvous (docs/LEDGER_*.md NOTIF-15). An expired row
   * keeps a null {@code readAt} — it was never seen — but stops counting. A null {@code expiresAt}
   * never expires: the types with no rendezvous, and every row from before the column.
   */
  private static final String AND_UNREAD =
      " and n.readAt is null and (n.expiresAt is null or n.expiresAt > :now)";

  /** Leaves out what tells an administrator of a request to join: it carries a name. */
  private static final String AND_NOT_JOIN_REQUESTED =
      " and not exists (select 1 from NotificationEventEntry j where j.id = n.event.id"
          + " and j.changes = 'JOIN_REQUESTED')";

  /**
   * Who was told the ride is off — cancelled, unpublished or deleted — and not told since that it is
   * back on (docs/LEDGER_*.md NOTIF-32). Through the {@code rideId} of the event's payload: the
   * subject of a withdrawal is the team. One query for the whole ride.
   */
  @SuppressWarnings("unchecked")
  public Set<Long> findRecipientsOwedReinstatement(Long teamId, Long rideId) {
    List<Number> ids =
        getEntityManager()
            .createNativeQuery(
                """
                select n.recipient_id
                from notifications n
                join notification_events e on e.id = n.event_id
                where e.team_id = :teamId
                  and (e.payload ->> 'rideId') = :rideId
                  and (n.type = 'RIDE_CANCELLED'
                       or (n.type = 'RIDE_UPDATED' and (e.payload ->> 'reinstated') = 'true'))
                group by n.recipient_id
                having max(n.created_at) filter (where n.type = 'RIDE_CANCELLED')
                  > coalesce(max(n.created_at) filter (where n.type = 'RIDE_UPDATED'),
                             cast('-infinity' as timestamptz))
                """)
            .setParameter("teamId", teamId)
            .setParameter("rideId", String.valueOf(rideId))
            .getResultList();
    return ids.stream().map(Number::longValue).collect(Collectors.toSet());
  }

  /**
   * The row of {@code recipientId}'s inbox that is a message {@code authorId} wrote to registered
   * riders of {@code teamId}, event fetched (docs/LEDGER_*.md NOTIF-33).
   */
  public Optional<Notification> findMessage(Long id, Long recipientId, Long teamId, Long authorId) {
    return getEntityManager()
        .createQuery(
            "select n from Notification n join fetch n.event e where n.id = :id"
                + " and n.recipient.id = :recipientId and e.teamId = :teamId"
                + " and e.actorId = :authorId and e.changes = 'MESSAGE'",
            Notification.class)
        .setParameter("id", id)
        .setParameter("recipientId", recipientId)
        .setParameter("teamId", teamId)
        .setParameter("authorId", authorId)
        .getResultStream()
        .findFirst();
  }

  /**
   * A page of the inbox, newest first. The event is join-fetched: it holds everything a row
   * renders, so the page costs one query whatever its size. Ties on {@code createdAt} — every
   * notification of one fan-out shares it — are broken by id, so paging is stable.
   *
   * @param hideJoinRequests for an application or a device (docs/LEDGER_*.md API-341)
   */
  public List<Notification> page(
      Long recipientId,
      Long domainId,
      boolean unreadOnly,
      boolean hideJoinRequests,
      Instant now,
      int page,
      int size) {
    TypedQuery<Notification> query =
        getEntityManager()
            .createQuery(
                "select n from Notification n join fetch n.event"
                    + WHERE_INBOX
                    + (unreadOnly ? AND_UNREAD : "")
                    + (hideJoinRequests ? AND_NOT_JOIN_REQUESTED : "")
                    + " order by n.createdAt desc, n.id desc",
                Notification.class)
            .setParameter("recipientId", recipientId)
            .setParameter("domainId", domainId);
    if (unreadOnly) {
      query.setParameter("now", now);
    }
    return query.setFirstResult(page * size).setMaxResults(size).getResultList();
  }

  public long count(
      Long recipientId, Long domainId, boolean unreadOnly, boolean hideJoinRequests, Instant now) {
    TypedQuery<Long> query =
        getEntityManager()
            .createQuery(
                "select count(n) from Notification n"
                    + WHERE_INBOX
                    + (unreadOnly ? AND_UNREAD : "")
                    + (hideJoinRequests ? AND_NOT_JOIN_REQUESTED : ""),
                Long.class)
            .setParameter("recipientId", recipientId)
            .setParameter("domainId", domainId);
    if (unreadOnly) {
      query.setParameter("now", now);
    }
    return query.getSingleResult();
  }

  /**
   * Marks one notification read if it belongs to this recipient. Returns false when it does not
   * exist <em>for them</em> — someone else's notification is indistinguishable from a missing one.
   * Already-read is a success and keeps its first {@code readAt}.
   */
  public boolean markRead(Long id, Long recipientId, Long domainId, Instant now) {
    long owned =
        count("id = ?1 and recipient.id = ?2 and domainId = ?3", id, recipientId, domainId);
    if (owned == 0) {
      return false;
    }
    update("readAt = ?1 where id = ?2 and readAt is null", now, id);
    return true;
  }

  public int markAllRead(Long recipientId, Long domainId, Instant now) {
    return update(
        "readAt = ?1 where recipient.id = ?2 and domainId = ?3 and readAt is null",
        now,
        recipientId,
        domainId);
  }

  /**
   * Ids of up to {@code limit} inbox rows of {@code type} that expired before {@code cutoff}, oldest
   * first — a slice of the purge of rows with no value as history (docs/LEDGER_*.md NOTIF-15).
   */
  public List<Long> findIdsExpiredBefore(NotificationType type, Instant cutoff, int limit) {
    return getEntityManager()
        .createQuery(
            "select n.id from Notification n where n.type = :type and n.expiresAt < :cutoff"
                + " order by n.expiresAt",
            Long.class)
        .setParameter("type", type)
        .setParameter("cutoff", cutoff)
        .setMaxResults(limit)
        .getResultList();
  }

  public long deleteByIds(List<Long> ids) {
    return delete("id in ?1", ids);
  }

  public long deleteByEventIds(List<Long> eventIds) {
    return delete("event.id in ?1", eventIds);
  }

  /** The whole inbox, newest first, for the recipient's data export. Retention bounds its size. */
  public List<Notification> findAllByRecipient(Long recipientId, Long domainId) {
    return getEntityManager()
        .createQuery(
            "select n from Notification n join fetch n.event"
                + WHERE_INBOX
                + " order by n.createdAt desc, n.id desc",
            Notification.class)
        .setParameter("recipientId", recipientId)
        .setParameter("domainId", domainId)
        .getResultList();
  }

  public long deleteByRecipient(Long recipientId) {
    return delete("recipient.id", recipientId);
  }

  /**
   * An invitation was answered, revoked or replaced: its notification has nothing left to ask, and
   * stops counting as unread (docs/LEDGER_*.md NOTIF-18). Found by the event's unique dedup key.
   */
  public int expireInvitation(Long invitationId, Instant now) {
    return getEntityManager()
        .createNativeStatement(
            """
            update notifications n set expires_at = :now
            from notification_events e
            where n.event_id = e.id and e.dedup_key = :dedupKey
              and (n.expires_at is null or n.expires_at > :now)
            """)
        .setParameter("now", Timestamp.from(now))
        .setParameter("dedupKey", new TeamInvited(invitationId).dedupKey())
        .execute();
  }

  /**
   * A request to join was answered: what it asked the administrators stops counting as unread
   * (docs/LEDGER_*.md API-341). A withdrawn or dropped one is deleted instead.
   */
  public int expireJoinRequest(Long requestId, Instant now) {
    return getEntityManager()
        .createNativeStatement(
            """
            update notifications n set expires_at = :now
            from notification_events e
            where n.event_id = e.id and e.dedup_key = :dedupKey
              and (n.expires_at is null or n.expires_at > :now)
            """)
        .setParameter("now", Timestamp.from(now))
        .setParameter(
            "dedupKey",
            TeamInvited.joinRequest(requestId, NotificationChange.JOIN_REQUESTED).dedupKey())
        .execute();
  }

  /**
   * Reports of this team were decided: every moderator's notification about a target with no open
   * report left stops counting as unread, whoever decided (docs/LEDGER_*.md NOTIF-18). Derived from
   * the reports rather than from the target decided, because a removal also closes the reports of
   * the comments that went with it. A report kept to administrators counts only for one, or for a
   * platform admin (docs/LEDGER_*.md API-341). Call it once the decisions are flushed.
   */
  public int expireDecidedReports(Long teamId, Instant now) {
    return getEntityManager()
        .createNativeStatement(
            """
            update notifications n set expires_at = :now
            from notification_events e
            where n.event_id = e.id and e.type = 'CONTENT_REPORTED' and e.team_id = :teamId
              and (n.expires_at is null or n.expires_at > :now)
              and not exists (
                select 1 from content_reports r
                where r.team_id = e.team_id and r.status = 'OPEN'
                  and r.target_type = (e.payload ->> 'targetType')
                  and cast(r.target_id as text) = (e.payload ->> 'targetId')
                  and (not r.admin_only
                    or exists (
                      select 1 from user_teams ut
                      where ut.team_id = e.team_id and ut.user_id = n.recipient_id
                        and ut.role = 'ADMIN')
                    or exists (
                      select 1 from users u
                      where u.id = n.recipient_id and u.platform_role = 'PLATFORM_ADMIN')))
            """)
        .setParameter("now", Timestamp.from(now))
        .setParameter("teamId", teamId)
        .execute();
  }
}
