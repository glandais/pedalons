package fr.pedalons.domain.notification;

import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * One comment, posted to one team comment webhook (NOTIF-23): its send queue. Created by the
 * fan-out of the event the comment produced, due after a short grace so that a comment deleted at
 * once never leaves. The text is read again when it is sent, never copied here.
 */
@Setter
@Getter
@Entity
@Table(
    name = "team_comment_webhook_deliveries",
    uniqueConstraints = {
      @UniqueConstraint(
          name = "uk_team_comment_webhook_deliveries_event_webhook",
          columnNames = {"event_id", "webhook_id"})
    },
    indexes = {
      @Index(
          name = "idx_team_comment_webhook_deliveries_queue",
          columnList = "status, next_attempt_at")
    })
@NoArgsConstructor
public class TeamCommentWebhookDelivery extends TeamWebhookDeliveryBase {

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "webhook_id", nullable = false)
  private TeamCommentWebhook webhook;

  /** No foreign key: a comment is deleted for good, and the send checks it still exists. */
  @Column(name = "comment_id", nullable = false)
  private Long commentId;

  public TeamCommentWebhookDelivery(
      NotificationEventEntry event,
      TeamCommentWebhook webhook,
      Long commentId,
      Instant now,
      Instant due) {
    super(event, now, due);
    this.webhook = webhook;
    this.commentId = commentId;
  }
}
