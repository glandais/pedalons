package fr.pedalons.repository.messaging;

import fr.pedalons.domain.common.TeamEntity;
import fr.pedalons.domain.messaging.Conversation;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.enums.ConversationKind;
import fr.pedalons.enums.ConversationState;
import fr.pedalons.service.messaging.ReadableConversation;
import fr.pedalons.service.messaging.WritableConversation;
import io.hypersistence.tsid.TSID;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

/**
 * The conversations and their two counters (docs/LEDGER_*.md MSG-1).
 *
 * <p>{@code last_seq} numbers the messages, {@code last_rev} the changes. Both are given out under
 * the row's lock, held until the commit: numbers become visible in their own order, so a reader who
 * saw {@code n} has seen everything before it. A sequence, or a TSID, would not promise that: a
 * number drawn first may commit last, and a client past it would never ask for it again.
 */
@ApplicationScoped
public class ConversationRepository implements PanacheRepository<Conversation> {

  /** What the counters are at the instant of the read. */
  public record Head(long firstSeq, long lastSeq, long lastRev) {}

  /** The numbers given to one change. */
  public record Numbers(long seq, long rev) {}

  /** In this domain only. Grants nothing: see {@code ConversationAccess}. */
  public Optional<Conversation> findByDomainAndId(Long domainId, Long id) {
    return find("domain.id = ?1 and id = ?2", domainId, id).firstResultOptional();
  }

  public Optional<Conversation> findByNaturalKey(Long domainId, String naturalKey) {
    return find("domain.id = ?1 and naturalKey = ?2", domainId, naturalKey).firstResultOptional();
  }

  /**
   * The conversation of this natural key, saved when there is none yet. Two people opening it at
   * once get the same one.
   */
  public Conversation getOrCreate(Conversation wanted) {
    Long domainId = wanted.getDomain().getId();
    String key = Objects.requireNonNull(wanted.getNaturalKey());
    Optional<Conversation> found = findByNaturalKey(domainId, key);
    if (found.isPresent()) {
      return found.get();
    }
    TeamEntity entity = Objects.requireNonNull(wanted.getTeamEntity());
    getEntityManager()
        .createNativeStatement(
            """
            insert into conversations
              (id, domain_id, kind, team_id, team_entity_id, ride_group_id, natural_key,
               read_policy, write_policy, listed, state, first_seq, last_seq, last_rev,
               initial_seq, created_at)
            values
              (:id, :domainId, :kind, :teamId, :entityId, cast(:groupId as bigint), :key,
               :readPolicy, :writePolicy, true, :state, 1, 0, 0, 0, now())
            on conflict (domain_id, natural_key) do nothing
            """)
        .setParameter("id", TSID.Factory.getTsid().toLong())
        .setParameter("domainId", domainId)
        .setParameter("kind", wanted.getKind().name())
        .setParameter("teamId", entity.getTeam().getId())
        .setParameter("entityId", entity.getId())
        .setParameter("groupId", wanted.getRideGroupId())
        .setParameter("key", key)
        .setParameter("readPolicy", wanted.getReadPolicy().name())
        .setParameter("writePolicy", wanted.getWritePolicy().name())
        .setParameter("state", wanted.getState().name())
        .execute();
    return findByNaturalKey(domainId, key).orElseThrow();
  }

  /**
   * The conversations on rides of these teams that a list may show: something was written, and the
   * ride ended or was last talked about after {@code recent}. Most recent first. Grants nothing:
   * {@code ConversationAccess.listReadable} sorts out who reads what.
   */
  public List<Conversation> findOnRecentRides(
      Long domainId, Collection<Long> teamIds, Instant recent, int limit) {
    if (teamIds.isEmpty()) {
      return List.of();
    }
    return getEntityManager()
        .createQuery(
            "select c from Conversation c join fetch c.domain join fetch c.team t join fetch"
                + " c.teamEntity e where c.domain.id = :domainId and t.id in (:teamIds) and"
                + " t.messagingEnabledAt is not null and c.kind = :kind and c.lastSeq > 0 and"
                + " (coalesce(e.endDateTime, e.dateTime) > :recent or c.lastMessageAt > :recent)"
                + " order by c.lastMessageAt desc, c.id desc",
            Conversation.class)
        .setParameter("domainId", domainId)
        .setParameter("teamIds", teamIds)
        .setParameter("kind", ConversationKind.CONTEXT)
        .setParameter("recent", recent)
        .setMaxResults(limit)
        .getResultList();
  }

  /** Every conversation of a ride: its discussion and its groups' channels. */
  public List<Conversation> findByTeamEntity(Long teamEntityId) {
    return list("teamEntity.id = ?1", teamEntityId);
  }

  /** The groups of these rides by id, their captains loaded. */
  public Map<Long, RideGroup> findRideGroups(Collection<Long> rideIds) {
    Map<Long, RideGroup> groups = new LinkedHashMap<>();
    if (!rideIds.isEmpty()) {
      getEntityManager()
          .createQuery(
              "select g from RideGroup g left join fetch g.leader join fetch g.ride"
                  + " where g.ride.id in (:rideIds) order by g.id",
              RideGroup.class)
          .setParameter("rideIds", rideIds)
          .getResultList()
          .forEach(group -> groups.put(group.getId(), group));
    }
    return groups;
  }

  /** What was written so far was taken over from the comments: unread for nobody. */
  public void markImported(Long conversationId) {
    getEntityManager()
        .createNativeStatement("update conversations set initial_seq = last_seq where id = :id")
        .setParameter("id", conversationId)
        .execute();
  }

  /**
   * The counters, from the database rather than from a loaded entity. Read it <b>before</b> the
   * messages it is returned with: a change committed in between is then in the answer and asked for
   * again, where the other order would skip it for good.
   */
  public Head head(ReadableConversation conversation) {
    Object[] row =
        getEntityManager()
            .createNativeQuery(
                "select first_seq, last_seq, last_rev from conversations where id = :id",
                Object[].class)
            .setParameter("id", conversation.id())
            .getSingleResult();
    return new Head(asLong(row[0]), asLong(row[1]), asLong(row[2]));
  }

  /**
   * Locks the conversation for a change until the end of the transaction, and returns its state: it
   * may have been closed since the access check. {@code NO KEY UPDATE}, so that a reader's bookmark,
   * whose foreign key takes a share lock, does not wait for a sender.
   */
  public ConversationState lock(ReadableConversation conversation) {
    return lock(conversation.id());
  }

  /** The same for what no reader asks: a moderator's decision, an erased account. */
  public ConversationState lock(Long conversationId) {
    return ConversationState.valueOf(
        getEntityManager()
            .createNativeQuery(
                "select state from conversations where id = :id for no key update", String.class)
            .setParameter("id", conversationId)
            .getSingleResult());
  }

  /** The numbers of a new message. The caller holds the lock. */
  public Numbers advanceForMessage(WritableConversation conversation, Instant now) {
    return advanceForMessage(conversation.id(), now);
  }

  /** The same for a comment taken over. */
  public Numbers advanceForMessage(Long conversationId, Instant now) {
    Object[] row =
        getEntityManager()
            .createNativeQuery(
                """
                update conversations
                set last_seq = last_seq + 1, last_rev = last_rev + 1, last_message_at = :now
                where id = :id
                returning last_seq, last_rev
                """,
                Object[].class)
            .setParameter("id", conversationId)
            .setParameter("now", Timestamp.from(now))
            .getSingleResult();
    return new Numbers(asLong(row[0]), asLong(row[1]));
  }

  /** The number of a change to a message already there. The caller holds the lock. */
  public long advanceForChange(ReadableConversation conversation) {
    return advanceForChange(conversation.id());
  }

  public long advanceForChange(Long conversationId) {
    return getEntityManager()
        .createNativeQuery(
            "update conversations set last_rev = last_rev + 1 where id = :id returning last_rev",
            Long.class)
        .setParameter("id", conversationId)
        .getSingleResult();
  }

  private static long asLong(Object value) {
    return ((Number) value).longValue();
  }
}
