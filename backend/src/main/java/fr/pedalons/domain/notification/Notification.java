package fr.pedalons.domain.notification;

import fr.pedalons.domain.user.User;
import fr.pedalons.enums.NotificationChange;
import fr.pedalons.enums.NotificationType;
import fr.pedalons.infrastructure.hibernate.Tsid;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.List;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.jspecify.annotations.Nullable;

/**
 * One event, for one recipient: the inbox entry.
 *
 * <p>Carries almost no content of its own — what it says is the {@link NotificationEventEntry}
 * snapshot, shared by every recipient of the same event, but for the start that concerns this
 * recipient when it is not the event's (see {@link #subjectDateTime}). On a 2 000-member team that is one row of text and
 * 2 000 narrow rows, rather than 2 000 copies of a ride's name.
 *
 * <p>{@code type} and {@code domainId} are denormalised from the event so the inbox queries (list,
 * unread count, mark all read) filter on this table alone.
 */
@Setter
@Getter
@Entity
@Table(
    name = "notifications",
    uniqueConstraints = {
      @UniqueConstraint(
          name = "uk_notifications_event_recipient",
          columnNames = {"event_id", "recipient_id"})
    },
    // Plus idx_notifications_type_expires (V105), partial, which @Index cannot express.
    indexes = {
      @Index(name = "idx_notifications_recipient_created", columnList = "recipient_id, created_at"),
      @Index(name = "idx_notifications_recipient_read", columnList = "recipient_id, read_at"),
      @Index(name = "idx_notifications_recipient_expires", columnList = "recipient_id, expires_at")
    })
@NoArgsConstructor
public class Notification {

  @Id @Tsid private Long id;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "event_id", nullable = false)
  private NotificationEventEntry event;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "recipient_id", nullable = false)
  private User recipient;

  @Column(name = "domain_id", nullable = false)
  private Long domainId;

  @Enumerated(EnumType.STRING)
  @Column(name = "type", nullable = false, length = 40)
  private NotificationType type;

  @Column(name = "created_at", nullable = false)
  private Instant createdAt;

  /** Null while unread. */
  @Column(name = "read_at")
  private @Nullable Instant readAt;

  /**
   * The start that concerns this recipient, when it is not the event's {@code subjectDateTime}:
   * the time of their own group, for a registered rider whose group leaves at its own time
   * (docs/LEDGER_*.md NOTIF-13). Null for everyone else, and on every row fanned out before it
   * existed — they read the event's. Read through {@link #effectiveSubjectDateTime()}.
   */
  @Column(name = "subject_date_time")
  private @Nullable Instant subjectDateTime;

  /**
   * When it stops counting as unread: {@link NotificationType#expiresAt} of its type and of {@link
   * #effectiveSubjectDateTime()}, frozen at the fan-out like the date itself (docs/LEDGER_*.md
   * NOTIF-15). Null when it never expires, and on every row fanned out before the column existed.
   * {@link #readAt} keeps its meaning — seen by the recipient — and is never set on expiry.
   */
  @Column(name = "expires_at")
  private @Nullable Instant expiresAt;

  /**
   * What changed for this recipient, when it is not what the event says: {@link
   * NotificationChange} names, comma-separated. A ride update tells each rider what concerns them
   * alone (docs/LEDGER_*.md NOTIF-20). Null for everyone else, and on every row fanned out before
   * it existed — they read the event's. Read through {@link #changeList()}.
   */
  @Column(name = "changes", length = 100)
  private @Nullable String changes;

  public Notification(NotificationEventEntry event, User recipient, Instant createdAt) {
    this.event = event;
    this.recipient = recipient;
    this.domainId = event.getDomainId();
    this.type = event.getType();
    this.createdAt = createdAt;
  }

  /** The date this notification gives its recipient: their own, else the event's. */
  public @Nullable Instant effectiveSubjectDateTime() {
    return subjectDateTime != null ? subjectDateTime : event.getSubjectDateTime();
  }

  /** What changed for this recipient: their own list, else the event's. */
  public List<NotificationChange> changeList() {
    return changes != null ? NotificationEventEntry.parseChanges(changes) : event.changeList();
  }

  public void setChangeList(List<NotificationChange> list) {
    this.changes = NotificationEventEntry.joinChanges(list);
  }

  /** Past its {@link #expiresAt}: no longer counted, nor shown, as unread. */
  public boolean isExpired(Instant now) {
    return expiresAt != null && !expiresAt.isAfter(now);
  }
}
