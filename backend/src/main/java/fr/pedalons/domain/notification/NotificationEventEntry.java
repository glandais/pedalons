package fr.pedalons.domain.notification;

import fr.pedalons.enums.NotificationChange;
import fr.pedalons.enums.NotificationEventStatus;
import fr.pedalons.enums.NotificationSubjectType;
import fr.pedalons.enums.NotificationType;
import fr.pedalons.infrastructure.hibernate.JsonNodeMutabilityPlan;
import fr.pedalons.infrastructure.hibernate.Tsid;
import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Objects;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.Mutability;
import org.hibernate.type.SqlTypes;
import org.jspecify.annotations.Nullable;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.JsonNodeFactory;

/**
 * One business event waiting to be — or having been — turned into notifications: the outbox.
 *
 * <p>Written by {@code NotificationPublisher} inside the business transaction, with only the typed
 * payload (identifiers) and the dedup key. Never persisted through JPA: the publisher issues an
 * {@code INSERT … ON CONFLICT DO NOTHING}, because a duplicate must not throw inside a transaction
 * that is busy cancelling a ride.
 *
 * <p>The {@code subject*}, {@code team*}, {@code actorName}, {@code excerpt}, {@code baseUrl} and
 * {@code siteName} columns are the snapshot taken by the dispatcher when it fans the event out.
 * They are what the inbox renders, joined once per page — not a per-row lookup of rides, trips and
 * teams — and they describe the subject as it was when the notification was sent, which is also
 * what an e-mail already in someone's mailbox says. They stay null for an event that never got past
 * {@link NotificationEventStatus#PENDING} or was {@link NotificationEventStatus#SKIPPED}.
 *
 * <p>Standalone (hard delete, no {@code BaseEntity}): it has no creator in the {@code createdBy}
 * sense — the actor may be absent (a scheduler) — and it is purged by the retention sweep.
 */
@Setter
@Getter
@Entity
@Table(
    name = "notification_events",
    uniqueConstraints = {
      @UniqueConstraint(
          name = "uk_notification_events_dedup_key",
          columnNames = {"dedup_key"})
    },
    indexes = {
      @Index(name = "idx_notification_events_queue", columnList = "status, next_attempt_at"),
      @Index(name = "idx_notification_events_created", columnList = "created_at")
    })
@NoArgsConstructor
public class NotificationEventEntry {

  @Id @Tsid private Long id;

  @Column(name = "domain_id", nullable = false)
  private Long domainId;

  @Enumerated(EnumType.STRING)
  @Column(name = "type", nullable = false, length = 40)
  private NotificationType type;

  @Enumerated(EnumType.STRING)
  @Column(name = "status", nullable = false, length = 20)
  private NotificationEventStatus status = NotificationEventStatus.PENDING;

  /**
   * {@code TYPE:subjectId} for the types of the first pass — see {@code NotificationEvent}. An event
   * that notified nobody — {@link NotificationEventStatus#SKIPPED} or {@link
   * NotificationEventStatus#FAILED} — has its key suffixed with its id, which releases it: a ride
   * unpublished before dispatch and published again later must still be announced.
   */
  @Column(name = "dedup_key", nullable = false, length = 200)
  private String dedupKey;

  /** The event record, serialized. Read back into its record class by {@code type}. */
  @JdbcTypeCode(SqlTypes.JSON)
  @Mutability(JsonNodeMutabilityPlan.class)
  @Column(name = "payload", columnDefinition = "jsonb", nullable = false)
  private JsonNode payload;

  /**
   * The ride edits folded into this event since it was queued, as a JSON array of {@code
   * FoldedEdit}; null when none (docs/LEDGER_*.md NOTIF-27). Written by the folding statement only.
   */
  @JdbcTypeCode(SqlTypes.JSON)
  @Mutability(JsonNodeMutabilityPlan.class)
  @Column(name = "folded_edits", columnDefinition = "jsonb", updatable = false, insertable = false)
  private @Nullable JsonNode foldedEdits;

  /** Who caused it — excluded from the recipients. Null when a scheduler did. */
  @Column(name = "actor_id")
  private @Nullable Long actorId;

  @Column(name = "team_id")
  private @Nullable Long teamId;

  @Column(name = "attempts", nullable = false)
  private int attempts;

  @Column(name = "created_at", nullable = false)
  private Instant createdAt;

  /** Not claimed before this: set on insert, pushed back by a failed attempt. */
  @Column(name = "next_attempt_at", nullable = false)
  private Instant nextAttemptAt;

  @Column(name = "started_at")
  private @Nullable Instant startedAt;

  @Column(name = "processed_at")
  private @Nullable Instant processedAt;

  /** Operator diagnostics. Never returned by the API. */
  @Column(name = "error_message", length = 500)
  private @Nullable String errorMessage;

  // ------------------------------------------------------------------ snapshot, set on fan-out

  @Column(name = "actor_name", length = 250)
  private @Nullable String actorName;

  @Column(name = "team_slug", length = 250)
  private @Nullable String teamSlug;

  @Column(name = "team_name", length = 250)
  private @Nullable String teamName;

  @Enumerated(EnumType.STRING)
  @Column(name = "subject_type", length = 20)
  private @Nullable NotificationSubjectType subjectType;

  @Column(name = "subject_slug", length = 250)
  private @Nullable String subjectSlug;

  @Column(name = "subject_name", length = 250)
  private @Nullable String subjectName;

  /**
   * The stage of the subject trip whose thread the comment is on, which the links open; null for
   * everything else, and on a row fanned out before the column existed (docs/LEDGER_*.md MOB-273).
   */
  @Column(name = "stage_slug", length = 250)
  private @Nullable String stageSlug;

  @Column(name = "subject_date_time")
  private @Nullable Instant subjectDateTime;

  /**
   * The IANA zone the subject's rendezvous reads in, frozen with {@code subjectDateTime}: null for a
   * TEAM or REPORT subject, and on a row fanned out by a backend that predates the column
   * (docs/LEDGER_*.md API-60).
   */
  @Column(name = "subject_timezone", length = 64)
  private @Nullable String subjectTimezone;

  /** A short quote — the reply, for {@code COMMENT_REPLY}. */
  @Column(name = "excerpt", length = 500)
  private @Nullable String excerpt;

  /** The site the links point to: the alias pinned on the team if any, else the domain. */
  @Column(name = "base_url", length = 500)
  private @Nullable String baseUrl;

  @Column(name = "site_name", length = 250)
  private @Nullable String siteName;

  /** What a {@code RIDE_UPDATED} says changed: {@link NotificationChange} names, comma-separated. */
  @Column(name = "changes", length = 100)
  private @Nullable String changes;

  public List<NotificationChange> changeList() {
    return parseChanges(changes);
  }

  static List<NotificationChange> parseChanges(@Nullable String names) {
    if (names == null || names.isBlank()) {
      return List.of();
    }
    // A name this release does not know — written by a newer one during a rolling deploy — is
    // left out rather than failing the whole dispatch.
    return Arrays.stream(names.split(","))
        .map(String::trim)
        .map(NotificationEventEntry::changeOrNull)
        .filter(Objects::nonNull)
        .toList();
  }

  private static @Nullable NotificationChange changeOrNull(String name) {
    try {
      return NotificationChange.valueOf(name);
    } catch (IllegalArgumentException e) {
      return null;
    }
  }

  static @Nullable String joinChanges(List<NotificationChange> list) {
    return list.isEmpty()
        ? null
        : String.join(",", list.stream().map(NotificationChange::name).toList());
  }

  public void setChangeList(List<NotificationChange> list) {
    this.changes = joinChanges(list);
  }

  /**
   * A ride's group names, in the ride's display order, as a JSON array of strings — frozen for the
   * team webhook's announcement of a new ride (docs/LEDGER_*.md NOTIF-22). Null: not frozen, on a
   * row fanned out before the column existed or for any other type.
   */
  @JdbcTypeCode(SqlTypes.JSON)
  @Mutability(JsonNodeMutabilityPlan.class)
  @Column(name = "group_names", columnDefinition = "jsonb")
  private @Nullable JsonNode groupNames;

  /**
   * The last day of a trip, in the subject's zone, frozen for its announcement; null when unknown
   * or when it is the day the trip leaves.
   */
  @Column(name = "subject_end_date")
  private @Nullable LocalDate subjectEndDate;

  /** The frozen group names; empty when none were frozen. */
  public List<String> groupNameList() {
    if (groupNames == null || !groupNames.isArray()) {
      return List.of();
    }
    List<String> names = new ArrayList<>();
    for (JsonNode name : groupNames) {
      if (name.isString()) {
        names.add(name.asString());
      }
    }
    return List.copyOf(names);
  }

  public void setGroupNameList(List<String> names) {
    if (names.isEmpty()) {
      this.groupNames = null;
      return;
    }
    ArrayNode array = JsonNodeFactory.instance.arrayNode();
    names.forEach(array::add);
    this.groupNames = array;
  }

  @Version private Long version;
}
