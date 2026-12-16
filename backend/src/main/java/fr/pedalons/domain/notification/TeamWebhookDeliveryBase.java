package fr.pedalons.domain.notification;

import fr.pedalons.enums.NotificationDeliveryStatus;
import fr.pedalons.infrastructure.hibernate.Tsid;
import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.jspecify.annotations.Nullable;

/** The life cycle both webhook queues share: claimed, sent outside any transaction, marked. */
@Setter
@Getter
@MappedSuperclass
@NoArgsConstructor
public abstract class TeamWebhookDeliveryBase {

  @Id @Tsid private Long id;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "event_id", nullable = false)
  private NotificationEventEntry event;

  @Enumerated(EnumType.STRING)
  @Column(name = "status", nullable = false, length = 20)
  private NotificationDeliveryStatus status = NotificationDeliveryStatus.PENDING;

  @Column(name = "attempts", nullable = false)
  private int attempts;

  @Column(name = "next_attempt_at", nullable = false)
  private Instant nextAttemptAt;

  @Column(name = "last_attempt_at")
  private @Nullable Instant lastAttemptAt;

  @Column(name = "sent_at")
  private @Nullable Instant sentAt;

  /** Operator diagnostics. Never returned by the API. */
  @Column(name = "error_message", length = 500)
  private @Nullable String errorMessage;

  @Column(name = "created_at", nullable = false)
  private Instant createdAt;

  @Version private Long version;

  protected TeamWebhookDeliveryBase(NotificationEventEntry event, Instant now, Instant due) {
    this.event = event;
    this.nextAttemptAt = due;
    this.createdAt = now;
  }

  /** The webhook this row is posted to. */
  public abstract TeamWebhookBase getWebhook();
}
