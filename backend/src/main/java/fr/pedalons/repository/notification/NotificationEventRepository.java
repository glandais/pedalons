package fr.pedalons.repository.notification;

import fr.pedalons.domain.notification.NotificationEventEntry;
import fr.pedalons.enums.NotificationEventStatus;
import fr.pedalons.enums.NotificationType;
import io.hypersistence.tsid.TSID;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.jspecify.annotations.Nullable;

@ApplicationScoped
public class NotificationEventRepository implements PanacheRepository<NotificationEventEntry> {

  /**
   * Queues an event unless one with the same dedup key already exists. Returns whether a row was
   * written.
   *
   * <p>Native on purpose. A JPA {@code persist} of a duplicate would fail at flush with a constraint
   * violation, and that failure would belong to the caller's transaction — the one cancelling the
   * ride. {@code ON CONFLICT DO NOTHING} makes the duplicate a no-op instead, race included.
   */
  public boolean insertIfAbsent(
      Long domainId,
      NotificationType type,
      String dedupKey,
      String payloadJson,
      @Nullable Long actorId,
      @Nullable Long teamId,
      Instant now) {
    return insertIfAbsent(domainId, type, dedupKey, payloadJson, actorId, teamId, now, now);
  }

  /** As above, not claimed before {@code notBefore} — a delay in which later edits fold in. */
  public boolean insertIfAbsent(
      Long domainId,
      NotificationType type,
      String dedupKey,
      String payloadJson,
      @Nullable Long actorId,
      @Nullable Long teamId,
      Instant now,
      Instant notBefore) {
    return getEntityManager()
            .createNativeStatement(
                """
                insert into notification_events
                  (id, domain_id, type, status, dedup_key, payload, actor_id, team_id, attempts,
                   created_at, next_attempt_at, version)
                values
                  (:id, :domainId, :type, :status, :dedupKey, cast(:payload as jsonb), :actorId,
                   :teamId, 0, :now, :notBefore, 0)
                on conflict (dedup_key) do nothing
                """)
            .setParameter("id", TSID.Factory.getTsid().toLong())
            .setParameter("domainId", domainId)
            .setParameter("type", type.name())
            .setParameter("status", NotificationEventStatus.PENDING.name())
            .setParameter("dedupKey", dedupKey)
            .setParameter("payload", payloadJson)
            .setParameter("actorId", actorId)
            .setParameter("teamId", teamId)
            .setParameter("now", Timestamp.from(now))
            .setParameter("notBefore", Timestamp.from(notBefore))
            .execute()
        == 1;
  }

  /**
   * Locks, for the caller's transaction, the event holding {@code dedupKey} that is not finished
   * yet: waiting, or claimed but not fanned out. Returns whether there was one.
   *
   * <p>For an event that coalesces: an edit that folds into such a row holds it until it commits,
   * so the dispatcher can neither claim it ({@code skip locked}) nor read the subject ({@link
   * #lockClaimed}) before the edit is visible. While the fan-out runs, this waits for it; the key
   * has then been given back, no row matches any more, and the caller inserts again. See
   * docs/LEDGER_*.md NOTIF-10 and NOTIF-11.
   *
   * <p>The lock is that of an update: the event starts its attempts over, so an edit does not
   * inherit the failures of the one it folds into and go unannounced with it.
   *
   * @param editsJson a JSON array of one {@code FoldedEdit}, appended by that same update
   *     (docs/LEDGER_*.md NOTIF-27); null to leave the column as is
   */
  public boolean foldIntoUnfinished(String dedupKey, @Nullable String editsJson) {
    // Two texts rather than a typed null; one statement either way, since it is the lock.
    String append =
        editsJson == null
            ? ""
            : ", folded_edits = coalesce(folded_edits, cast('[]' as jsonb)) || cast(:edits as"
                + " jsonb)";
    var statement =
        getEntityManager()
            .createNativeStatement(
                "update notification_events set attempts = 0"
                    + append
                    + " where dedup_key = :dedupKey and status in ('PENDING', 'PROCESSING')")
            .setParameter("dedupKey", dedupKey);
    if (editsJson != null) {
      statement.setParameter("edits", editsJson);
    }
    return statement.execute() > 0;
  }

  /**
   * Locks a claimed event for its fan-out or its requeue, waiting for any edit that folded into it to commit.
   * Returns false when it is no longer PROCESSING: another dispatcher finished it.
   *
   * <p>To be called before anything about the subject is read: from here to the fan-out's commit no
   * edit can fold, so what is read is the last state this event stands for (docs/LEDGER_*.md
   * NOTIF-11).
   */
  public boolean lockClaimed(Long id) {
    return !getEntityManager()
        .createNativeQuery(
            """
            select id from notification_events
            where id = :id and status = 'PROCESSING'
            for update
            """,
            Long.class)
        .setParameter("id", id)
        .getResultList()
        .isEmpty();
  }

  /**
   * Head of the due queue, locked for this transaction. An event backing off after a failure is not
   * due, so the drain loop moves on to the next one rather than retrying it at once. Same two-part claim as {@code
   * UserExportRepository}: {@code skip locked} for throughput, the compare-and-set in {@link #claim}
   * for correctness.
   */
  public @Nullable Long findNextDueIdSkipLocked(Instant now) {
    return getEntityManager()
        .createNativeQuery(
            """
            select id from notification_events
            where status = 'PENDING' and next_attempt_at <= :now
            order by next_attempt_at
            limit 1
            for update skip locked
            """,
            Long.class)
        .setParameter("now", Timestamp.from(now))
        .getResultStream()
        .findFirst()
        .orElse(null);
  }

  /** Compare-and-set from PENDING to PROCESSING. True if this caller won the row. */
  public boolean claim(Long id, Instant now) {
    return update(
            "status = ?1, startedAt = ?2, attempts = attempts + 1 where id = ?3 and status = ?4",
            NotificationEventStatus.PROCESSING,
            now,
            id,
            NotificationEventStatus.PENDING)
        == 1;
  }

  /** Events claimed but never finished — a crash between claim and completion. */
  public List<NotificationEventEntry> findStuck(Instant startedBefore) {
    return list(
        "status = ?1 and startedAt < ?2", NotificationEventStatus.PROCESSING, startedBefore);
  }

  /** Ids of the events older than the retention window, oldest first, at most {@code limit}. */
  public List<Long> findIdsCreatedBefore(Instant cutoff, int limit) {
    return getEntityManager()
        .createQuery(
            "select e.id from NotificationEventEntry e where e.createdAt < :cutoff"
                + " order by e.createdAt",
            Long.class)
        .setParameter("cutoff", cutoff)
        .setMaxResults(limit)
        .getResultList();
  }

  /**
   * When each message to registered riders written by {@code actorId} since {@code since} was sent,
   * oldest first — what the sender's limit counts (docs/LEDGER_*.md NOTIF-33). Bounded by {@code
   * idx_notification_events_created}.
   */
  public List<Instant> findMessageTimesByActor(Long actorId, Instant since) {
    return find(MESSAGES + " and actorId = ?2 order by createdAt", since, actorId).stream()
        .map(NotificationEventEntry::getCreatedAt)
        .toList();
  }

  /** As {@link #findMessageTimesByActor}, for one ride, whoever wrote. Native: jsonb. */
  @SuppressWarnings("unchecked")
  public List<Instant> findMessageTimesByRide(Long rideId, Instant since) {
    List<NotificationEventEntry> messages =
        getEntityManager()
            .createNativeQuery(
                """
                select * from notification_events
                where created_at > :since and changes = 'MESSAGE'
                  and (payload ->> 'rideId') = :rideId
                order by created_at
                """,
                NotificationEventEntry.class)
            .setParameter("since", Timestamp.from(since))
            .setParameter("rideId", String.valueOf(rideId))
            .getResultList();
    return messages.stream().map(NotificationEventEntry::getCreatedAt).toList();
  }

  /** Every message {@code actorId} has sent that is still kept, oldest first. */
  public List<NotificationEventEntry> findMessagesByActor(Long actorId) {
    return find(MESSAGES + " and actorId = ?2 order by createdAt", Instant.EPOCH, actorId).list();
  }

  /**
   * The requests to join {@code actorId} made that the administrators were told of: they carry the
   * person's name (docs/LEDGER_*.md API-341).
   */
  public List<NotificationEventEntry> findJoinRequestsByActor(Long actorId) {
    return find("actorId = ?1 and changes = 'JOIN_REQUESTED'", actorId).list();
  }

  /** The events holding one of these dedup keys. */
  public List<NotificationEventEntry> findByDedupKeys(List<String> dedupKeys) {
    return dedupKeys.isEmpty() ? List.of() : find("dedupKey in ?1", dedupKeys).list();
  }

  /** The events that are a message to registered riders: alone to have {@code MESSAGE}. */
  private static final String MESSAGES = "createdAt > ?1 and changes = 'MESSAGE'";

  /** The sent event still holding {@code dedupKey}, if any. */
  public Optional<NotificationEventEntry> findSent(String dedupKey) {
    return find("dedupKey = ?1 and status = ?2", dedupKey, NotificationEventStatus.DONE)
        .firstResultOptional();
  }

  /** Whether an event queued since {@code since} still holds {@code dedupKey}: waiting, or sent. */
  public boolean existsQueuedSince(String dedupKey, Instant since) {
    return count("dedupKey = ?1 and createdAt >= ?2", dedupKey, since) > 0;
  }

  /**
   * Ids of the events of a team that point at a purged entity: through the key of its own payload
   * ({@code rideId}, {@code tripId}, {@code postId}), through one of its comments or through one of
   * its participations. Native: the payload is jsonb. Ids are compared as text, whatever the way
   * Jackson wrote them. Also through the snapshot columns {@code subject_type} and {@code
   * subject_slug} (the events of someone who left the ride, of a deleted comment) and, for a
   * report, through the {@code targetId} of its payload.
   */
  public List<Long> findIdsForPurge(
      Long teamId,
      @Nullable String payloadKey,
      Long subjectId,
      java.util.Collection<Long> commentIds,
      java.util.Collection<Long> participationIds,
      @Nullable String subjectType,
      java.util.Collection<String> slugs,
      java.util.Collection<Long> targetIds) {
    boolean bySlug = subjectType != null && !slugs.isEmpty();
    StringBuilder sql =
        new StringBuilder("select id from notification_events where team_id = :teamId and (false");
    if (payloadKey != null) {
      sql.append(" or (payload ->> cast(:key as text)) = :subjectId");
    }
    if (!commentIds.isEmpty()) {
      sql.append(" or (payload ->> 'commentId') in (:commentIds)");
    }
    if (!participationIds.isEmpty()) {
      sql.append(" or (payload ->> 'participationId') in (:participationIds)");
    }
    if (bySlug) {
      sql.append(" or (subject_type = :subjectType and subject_slug in (:slugs))");
    }
    if (!targetIds.isEmpty()) {
      sql.append(" or (type = 'CONTENT_REPORTED' and (payload ->> 'targetId') in (:targetIds))");
    }
    sql.append(")");
    // A ride's withdrawal (NOTIF-32, « RIDE_CANCELLED:id:DELETED ») outlives the purge of its ride:
    // its riders must still learn of it, and it links to no page of the ride.
    sql.append(" and dedup_key not like 'RIDE_CANCELLED:%:%'");
    var query =
        getEntityManager()
            .createNativeQuery(sql.toString(), Long.class)
            .setParameter("teamId", teamId);
    if (payloadKey != null) {
      query.setParameter("key", payloadKey).setParameter("subjectId", String.valueOf(subjectId));
    }
    if (!commentIds.isEmpty()) {
      query.setParameter("commentIds", commentIds.stream().map(String::valueOf).toList());
    }
    if (!participationIds.isEmpty()) {
      query.setParameter(
          "participationIds", participationIds.stream().map(String::valueOf).toList());
    }
    if (bySlug) {
      query.setParameter("subjectType", subjectType).setParameter("slugs", slugs);
    }
    if (!targetIds.isEmpty()) {
      query.setParameter("targetIds", targetIds.stream().map(String::valueOf).toList());
    }
    return query.getResultList();
  }
}
