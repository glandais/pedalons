package fr.pedalons.service.notification;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.comment.Comment;
import fr.pedalons.domain.common.TeamEntity;
import fr.pedalons.domain.notification.NotificationEventEntry;
import fr.pedalons.domain.notification.TeamCommentWebhook;
import fr.pedalons.domain.notification.TeamCommentWebhookDelivery;
import fr.pedalons.domain.notification.TeamWebhook;
import fr.pedalons.domain.notification.TeamWebhookDelivery;
import fr.pedalons.domain.notification.TeamWebhookDeliveryBase;
import fr.pedalons.domain.trip.TripStage;
import fr.pedalons.enums.NotificationDeliveryStatus;
import fr.pedalons.enums.NotificationType;
import fr.pedalons.enums.Status;
import fr.pedalons.infrastructure.webhook.WebhookHttpClient;
import fr.pedalons.repository.comment.CommentRepository;
import fr.pedalons.repository.notification.TeamCommentWebhookDeliveryRepository;
import fr.pedalons.repository.notification.TeamWebhookDeliveryRepository;
import io.quarkus.narayana.jta.QuarkusTransaction;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.net.URI;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.hibernate.Hibernate;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;

/**
 * Sends the team webhooks' queue — stage 3 for the one channel that is per event rather than per
 * recipient. Same sequence as {@link NotificationDeliveryService}: claim, load plain values, post
 * outside any transaction, mark.
 *
 * <p>What is retried differs: an endpoint that answers 4xx (other than 408 and 429) said no, and
 * saying it again would not change its mind; a URL refused by the address check never will be
 * accepted. Both fail at once. A 5xx, a timeout, a refused connection back off like any delivery.
 */
@ApplicationScoped
public class TeamWebhookDeliveryService {

  private static final Logger LOG = Logger.getLogger(TeamWebhookDeliveryService.class);

  @Inject TeamWebhookDeliveryRepository deliveryRepository;
  @Inject TeamCommentWebhookDeliveryRepository commentDeliveryRepository;
  @Inject CommentRepository commentRepository;
  @Inject TeamWebhookMessages messages;
  @Inject WebhookHttpClient http;

  @ConfigProperty(name = "pedalons.notifications.delivery.batch-size", defaultValue = "50")
  int batchSize;

  @ConfigProperty(name = "pedalons.notifications.delivery.max-attempts", defaultValue = "5")
  int maxAttempts;

  @ConfigProperty(name = "pedalons.notifications.delivery.backoff-seconds", defaultValue = "60")
  int backoffSeconds;

  @ConfigProperty(name = "pedalons.notifications.stuck-after-minutes", defaultValue = "15")
  int stuckAfterMinutes;

  /**
   * A comment whose event is older than this is not posted any more (NOTIF-23): after a rollback
   * and a new deploy, yesterday's backlog must not reach the channel.
   */
  @ConfigProperty(
      name = "pedalons.notifications.comment-webhook.max-age-hours",
      defaultValue = "24")
  int commentMaxAgeHours;

  /** One post to make: already rendered, so nothing is read from an entity outside a transaction. */
  private record Post(long deliveryId, URI url, String json) {}

  /** The outcome of one post. {@code retry} only matters when it failed. */
  record Outcome(
      boolean success, boolean retry, @Nullable Integer statusCode, @Nullable String error) {}

  /** Sends one batch of due webhook deliveries. Returns how many were claimed. */
  public int sendDue() {
    Instant now = Instant.now();
    List<Long> ids =
        QuarkusTransaction.requiringNew()
            .call(() -> {
              List<Long> due = deliveryRepository.lockDue(now, batchSize);
              if (!due.isEmpty()) {
                deliveryRepository.markSending(due, now);
              }
              return due;
            });
    if (ids.isEmpty()) {
      return 0;
    }
    List<Post> posts = QuarkusTransaction.requiringNew().call(() -> load(ids));
    for (Post post : posts) {
      Outcome outcome = post(post.url(), post.json());
      if (!outcome.success()) {
        LOG.warnf(
            "Team webhook delivery %s failed: %s",
            TsidUtils.toString(post.deliveryId()), outcome.error());
      }
      mark(post.deliveryId(), outcome);
    }
    return ids.size();
  }

  /**
   * The rows whose webhook was switched off, whose team was deleted, whose domain was deactivated
   * (docs/LEDGER_*.md API-313), or whose URL can no longer be parsed, are marked {@code SKIPPED}
   * here rather than sent.
   */
  private List<Post> load(List<Long> ids) {
    List<Post> posts = new ArrayList<>();
    for (TeamWebhookDelivery delivery : deliveryRepository.findWithContent(ids)) {
      TeamWebhook webhook = delivery.getWebhook();
      NotificationEventEntry event = delivery.getEvent();
      URI url = parse(webhook.getUrl());
      if (!webhook.isEnabled()
          || webhook.getTeam().isDeleted()
          || !webhook.getTeam().getDomain().isInService()
          || url == null
          || event.getTeamName() == null) {
        delivery.setStatus(NotificationDeliveryStatus.SKIPPED);
        continue;
      }
      posts.add(
          new Post(
              delivery.getId(),
              url,
              messages.forEvent(
                  event, url, webhook.getLanguage(), webhook.getTeam().getTimezone())));
    }
    return posts;
  }

  /**
   * Sends one batch of due comment deliveries (NOTIF-23): the same sequence as {@link #sendDue},
   * on the comments' own queue. Returns how many were claimed.
   */
  public int sendDueComments() {
    Instant now = Instant.now();
    List<Long> ids =
        QuarkusTransaction.requiringNew()
            .call(() -> {
              List<Long> due = commentDeliveryRepository.lockDue(now, batchSize);
              if (!due.isEmpty()) {
                commentDeliveryRepository.markSending(due, now);
              }
              return due;
            });
    if (ids.isEmpty()) {
      return 0;
    }
    List<Post> posts = QuarkusTransaction.requiringNew().call(() -> loadComments(ids));
    for (Post post : posts) {
      Outcome outcome = post(post.url(), post.json());
      if (!outcome.success()) {
        LOG.warnf(
            "Team comment webhook delivery %s failed: %s",
            TsidUtils.toString(post.deliveryId()), outcome.error());
      }
      markComment(post.deliveryId(), outcome);
    }
    return ids.size();
  }

  /**
   * Renders the comment deliveries, reading every comment in one query. A delivery is marked {@code
   * SKIPPED} rather than sent when anything it was queued for is gone: the webhook, the team, the
   * comment (deleted, hidden by moderation, emptied by an account erasure), its support (deleted,
   * or a ride or trip back to draft), or when it is older than {@link #commentMaxAgeHours}.
   */
  private List<Post> loadComments(List<Long> ids) {
    List<TeamCommentWebhookDelivery> deliveries = commentDeliveryRepository.findWithContent(ids);
    Map<Long, Comment> comments =
        commentRepository
            .findForWebhook(
                deliveries.stream()
                    .map(TeamCommentWebhookDelivery::getCommentId)
                    .distinct()
                    .toList())
            .stream()
            .collect(Collectors.toMap(Comment::getId, c -> c));
    // One query for every stage comment of the batch: a stage outlives a deleted or drafted trip.
    Set<Long> liveTrips =
        commentRepository.findLivePublishedTripIds(
            comments.values().stream()
                .map(c -> Hibernate.unproxy(c.getTeamEntity()))
                .filter(TripStage.class::isInstance)
                .map(t -> ((TripStage) t).getTrip().getId())
                .distinct()
                .toList());
    Instant tooOld = Instant.now().minus(commentMaxAgeHours, ChronoUnit.HOURS);
    List<Post> posts = new ArrayList<>();
    for (TeamCommentWebhookDelivery delivery : deliveries) {
      TeamCommentWebhook webhook = delivery.getWebhook();
      NotificationEventEntry event = delivery.getEvent();
      URI url = parse(webhook.getUrl());
      Comment comment = comments.get(delivery.getCommentId());
      if (!webhook.isEnabled()
          || webhook.getTeam().isDeleted()
          || !webhook.getTeam().getDomain().isInService()
          || url == null
          || event.getTeamName() == null
          || event.getCreatedAt().isBefore(tooOld)
          || comment == null
          || comment.getModerationHiddenAt() != null
          || comment.getContent().isBlank()) {
        delivery.setStatus(NotificationDeliveryStatus.SKIPPED);
        continue;
      }
      // Whatever the id said, never post another team's comment into this team's channel.
      TeamEntity support = Hibernate.unproxy(comment.getTeamEntity(), TeamEntity.class);
      TripStage stage = support instanceof TripStage s ? s : null;
      if (!support.getTeam().getId().equals(webhook.getTeam().getId())
          || support.isDeleted()
          || (stage == null && support.getStatus() == Status.DRAFT)
          || (stage != null && !liveTrips.contains(stage.getTrip().getId()))) {
        delivery.setStatus(NotificationDeliveryStatus.SKIPPED);
        continue;
      }
      TeamWebhookMessages.RelayedComment relayed =
          new TeamWebhookMessages.RelayedComment(
              comment.getId(),
              comment.getContent(),
              event.getType() == NotificationType.COMMENT_REPLY,
              comment.getCreatedAt(),
              stage == null ? null : stage.getSlug(),
              stage == null ? null : stage.getName(),
              stage == null ? null : stage.getDateTime(),
              stage == null ? null : stage.zone().getId());
      posts.add(
          new Post(
              delivery.getId(),
              url,
              messages.forComment(
                  event, relayed, url, webhook.getLanguage(), webhook.getTeam().getTimezone())));
    }
    return posts;
  }

  /** Posts one document and classifies the answer. Also what the "test" button uses. */
  Outcome post(URI url, String json) {
    try {
      int status = http.post(url, json);
      if (status >= 200 && status < 300) {
        return new Outcome(true, false, status, null);
      }
      boolean retry = status >= 500 || status == 408 || status == 429;
      return new Outcome(false, retry, status, "HTTP " + status);
    } catch (WebhookHttpClient.ForbiddenTargetException e) {
      return new Outcome(false, false, null, e.getMessage());
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      return new Outcome(false, true, null, "Interrupted");
    } catch (Exception e) {
      return new Outcome(false, true, null, e.getClass().getSimpleName());
    }
  }

  void mark(long deliveryId, Outcome outcome) {
    QuarkusTransaction.requiringNew()
        .run(() -> {
          TeamWebhookDelivery delivery = deliveryRepository.findById(deliveryId);
          if (delivery != null) {
            applyOutcome(delivery, outcome);
          }
        });
  }

  void markComment(long deliveryId, Outcome outcome) {
    QuarkusTransaction.requiringNew()
        .run(() -> {
          TeamCommentWebhookDelivery delivery = commentDeliveryRepository.findById(deliveryId);
          if (delivery != null) {
            applyOutcome(delivery, outcome);
          }
        });
  }

  /** Records an attempt on the delivery and on its webhook, whichever queue it comes from. */
  private void applyOutcome(TeamWebhookDeliveryBase delivery, Outcome outcome) {
    Instant now = Instant.now();
    NotificationDeliveryStatus status;
    if (outcome.success()) {
      status = NotificationDeliveryStatus.SENT;
      delivery.setSentAt(now);
      delivery.setErrorMessage(null);
    } else if (outcome.retry() && delivery.getAttempts() < maxAttempts) {
      status = NotificationDeliveryStatus.PENDING;
      delivery.setNextAttemptAt(
          now.plus(NotificationDispatchService.backoff(backoffSeconds, delivery.getAttempts())));
      delivery.setErrorMessage(outcome.error());
    } else {
      status = NotificationDeliveryStatus.FAILED;
      delivery.setErrorMessage(outcome.error());
    }
    delivery.setStatus(status);
    var webhook = delivery.getWebhook();
    webhook.setLastStatus(status);
    webhook.setLastError(outcome.error());
    webhook.setLastAttemptAt(now);
  }

  @Transactional
  public int recoverStuck() {
    Instant before = Instant.now().minus(stuckAfterMinutes, ChronoUnit.MINUTES);
    return deliveryRepository.resetStuck(before, maxAttempts)
        + commentDeliveryRepository.resetStuck(before, maxAttempts);
  }

  static @Nullable URI parse(String url) {
    try {
      return URI.create(url);
    } catch (IllegalArgumentException e) {
      return null;
    }
  }
}
