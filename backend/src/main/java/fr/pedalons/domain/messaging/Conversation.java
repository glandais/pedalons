package fr.pedalons.domain.messaging;

import fr.pedalons.domain.common.TeamEntity;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.team.Team;
import fr.pedalons.enums.ConversationKind;
import fr.pedalons.enums.ConversationReadPolicy;
import fr.pedalons.enums.ConversationState;
import fr.pedalons.enums.ConversationWritePolicy;
import fr.pedalons.infrastructure.hibernate.Tsid;
import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;
import org.jspecify.annotations.Nullable;

/**
 * A place where people write to each other (docs/LEDGER_*.md MSG-1). Rides, teams, the site and
 * private exchanges share this one row: only who reads it changes.
 *
 * <p><b>Loading one grants nothing.</b> What a caller may read goes through {@code
 * ConversationAccess}, the only maker of the {@code ReadableConversation} the messages are read
 * with.
 *
 * <p>The counters are written by {@code ConversationRepository.advance} alone, in SQL and under
 * the row's lock: they have no setter, and what this object holds of them may be stale.
 */
@Getter
@Entity
@Table(
    name = "conversations",
    uniqueConstraints =
        @UniqueConstraint(
            name = "uk_conversations_natural_key",
            columnNames = {"domain_id", "natural_key"}),
    indexes = {
      @Index(name = "idx_conversations_team", columnList = "team_id, kind"),
      @Index(name = "idx_conversations_team_entity", columnList = "team_entity_id")
    })
@NoArgsConstructor
public class Conversation {

  @Id @Tsid private Long id;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "domain_id", nullable = false, updatable = false)
  @OnDelete(action = OnDeleteAction.CASCADE)
  private Domain domain;

  @Enumerated(EnumType.STRING)
  @Column(name = "kind", nullable = false, updatable = false, length = 16)
  private ConversationKind kind;

  /** Null for {@code PLATFORM} and {@code PRIVATE}. */
  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "team_id", updatable = false)
  @OnDelete(action = OnDeleteAction.CASCADE)
  private @Nullable Team team;

  /** The ride, trip or stage of a {@code CONTEXT}. */
  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "team_entity_id", updatable = false)
  @OnDelete(action = OnDeleteAction.CASCADE)
  private @Nullable TeamEntity teamEntity;

  /**
   * The group of a ride. A plain id, not a foreign key: a group is hard-deleted, and an {@code ON
   * DELETE SET NULL} would turn its conversation into one of everybody registered to the ride. An
   * id that no longer finds its group closes it to all but the organizers.
   */
  @Column(name = "ride_group_id", updatable = false)
  private @Nullable Long rideGroupId;

  /**
   * What makes the conversation unique in its domain, when it is: one per ride, group and
   * audience, one between two people. Null for the others.
   */
  @Column(name = "natural_key", updatable = false, length = 80)
  private @Nullable String naturalKey;

  @Column(name = "title", length = 80)
  private @Nullable String title;

  /** Not updatable: widening it would show old messages to people they were not written for. */
  @Enumerated(EnumType.STRING)
  @Column(name = "read_policy", nullable = false, updatable = false, length = 16)
  private ConversationReadPolicy readPolicy;

  @Enumerated(EnumType.STRING)
  @Column(name = "write_policy", nullable = false, length = 16)
  private ConversationWritePolicy writePolicy;

  /** Whether those who may not read a channel on invitation still see that it exists. */
  @Column(name = "listed", nullable = false)
  private boolean listed = true;

  @Enumerated(EnumType.STRING)
  @Column(name = "state", nullable = false, length = 12)
  private ConversationState state = ConversationState.OPEN;

  /** The first message still kept: raised by the retention. */
  @Column(name = "first_seq", nullable = false, updatable = false)
  private long firstSeq = 1;

  /** The number of the last message. */
  @Column(name = "last_seq", nullable = false, updatable = false)
  private long lastSeq = 0;

  /** The number of the last change, whatever it is: a message, an edit, a deletion. */
  @Column(name = "last_rev", nullable = false, updatable = false)
  private long lastRev = 0;

  /**
   * Messages up to this one were comments, taken over when the team turned messaging on: they are
   * unread for nobody. Written by {@code ConversationRepository.markImported} alone.
   */
  @Column(name = "initial_seq", nullable = false, updatable = false)
  private long initialSeq = 0;

  @Column(name = "last_message_at", updatable = false)
  private @Nullable Instant lastMessageAt;

  @CreationTimestamp
  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt = Instant.now();

  private Conversation(
      Domain domain,
      ConversationKind kind,
      @Nullable Team team,
      ConversationReadPolicy readPolicy,
      ConversationWritePolicy writePolicy) {
    this.domain = domain;
    this.kind = kind;
    this.team = team;
    this.readPolicy = readPolicy;
    this.writePolicy = writePolicy;
  }

  /** On a ride, a trip or a stage; on one group of a ride when {@code rideGroupId} is given. */
  public static Conversation ofContext(
      TeamEntity entity, @Nullable Long rideGroupId, ConversationReadPolicy readPolicy) {
    require(
        readPolicy == ConversationReadPolicy.REGISTERED
            || (readPolicy == ConversationReadPolicy.TEAM && rideGroupId == null));
    Team team = entity.getTeam();
    Conversation conversation =
        new Conversation(
            team.getDomain(),
            ConversationKind.CONTEXT,
            team,
            readPolicy,
            ConversationWritePolicy.READERS);
    conversation.teamEntity = entity;
    conversation.rideGroupId = rideGroupId;
    conversation.naturalKey =
        "entity:"
            + entity.getId()
            + (rideGroupId == null ? "" : ":group:" + rideGroupId)
            + ":"
            + readPolicy;
    return conversation;
  }

  /** The natural key of what everybody in the team reads about this ride, trip or stage. */
  public static String discussionKey(TeamEntity entity) {
    return "entity:" + entity.getId() + ":" + ConversationReadPolicy.TEAM;
  }

  /** A channel of a team. */
  public static Conversation ofTeam(
      Team team,
      String title,
      ConversationReadPolicy readPolicy,
      ConversationWritePolicy writePolicy,
      boolean listed) {
    require(
        readPolicy != ConversationReadPolicy.DOMAIN
            && readPolicy != ConversationReadPolicy.REGISTERED);
    Conversation conversation =
        new Conversation(team.getDomain(), ConversationKind.TEAM, team, readPolicy, writePolicy);
    conversation.title = title;
    conversation.listed = listed;
    return conversation;
  }

  /** A channel of the site. */
  public static Conversation ofPlatform(
      Domain domain, String title, ConversationWritePolicy writePolicy) {
    require(writePolicy != ConversationWritePolicy.ORGANIZERS);
    Conversation conversation =
        new Conversation(
            domain, ConversationKind.PLATFORM, null, ConversationReadPolicy.DOMAIN, writePolicy);
    conversation.title = title;
    return conversation;
  }

  /** The one exchange between these two people. */
  public static Conversation between(Domain domain, Long userId, Long otherId) {
    require(!userId.equals(otherId));
    Conversation conversation = privateGroup(domain, null);
    conversation.naturalKey =
        "direct:" + Math.min(userId, otherId) + ":" + Math.max(userId, otherId);
    return conversation;
  }

  /** A private exchange between a few people. */
  public static Conversation privateGroup(Domain domain, @Nullable String title) {
    Conversation conversation =
        new Conversation(
            domain,
            ConversationKind.PRIVATE,
            null,
            ConversationReadPolicy.MEMBERS,
            ConversationWritePolicy.READERS);
    conversation.title = title;
    conversation.listed = false;
    return conversation;
  }

  /** Locks, archives or reopens it. */
  public void changeState(ConversationState state) {
    this.state = state;
  }

  private static void require(boolean valid) {
    if (!valid) {
      throw new IllegalArgumentException("Not an audience this kind of conversation can have");
    }
  }
}
