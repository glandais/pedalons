package fr.pedalons.domain.notification;

import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * One event, posted to one team webhook: the webhook's send queue, with the same life cycle as a
 * {@link NotificationDelivery} — claimed, sent outside any transaction, marked or backed off.
 * Created by the fan-out whether or not the event had any individual recipient.
 */
@Setter
@Getter
@Entity
@Table(
    name = "team_webhook_deliveries",
    uniqueConstraints = {
      @UniqueConstraint(
          name = "uk_team_webhook_deliveries_event_webhook",
          columnNames = {"event_id", "webhook_id"})
    },
    indexes = {
      @Index(name = "idx_team_webhook_deliveries_queue", columnList = "status, next_attempt_at")
    })
@NoArgsConstructor
public class TeamWebhookDelivery extends TeamWebhookDeliveryBase {

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "webhook_id", nullable = false)
  private TeamWebhook webhook;

  public TeamWebhookDelivery(NotificationEventEntry event, TeamWebhook webhook, Instant now) {
    super(event, now, now);
    this.webhook = webhook;
  }
}
