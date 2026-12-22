package fr.pedalons.service.post;

import fr.pedalons.dto.common.EventDateTime;
import fr.pedalons.enums.Status;
import fr.pedalons.service.common.PublishAtRule;
import java.time.Instant;
import java.time.ZoneId;

/**
 * The date a post carries once saved (docs/LEDGER_*.md API-323). A draft is dated when it is opened;
 * published from its page, it would appear on that day, behind everything published since. So a post
 * going from draft to published with its date left as it was, and past, is dated now — as the
 * scheduled publication does ({@code PublicationPublishScheduler}). A date to come, or changed in
 * the same request, was chosen: it is kept.
 *
 * <p>A post withdrawn to draft then published again is dated now too: nothing tells a first
 * publication from a later one, and the scheduled publication makes no difference either.
 */
final class PostDateRule {

  private PostDateRule() {}

  /**
   * The date of a post updated in full.
   *
   * @param previous the stored date before this save
   * @param previousZone the post's zone before this save
   */
  static Instant onUpdate(
      Status previousStatus,
      Status status,
      EventDateTime requested,
      ZoneId zone,
      Instant previous,
      ZoneId previousZone,
      Instant now) {
    Instant date = requested.toInstant(zone);
    return PublishAtRule.leftAsItWas(requested, zone, previous, previousZone)
        ? onStatusChange(previousStatus, status, date, now)
        : date;
  }

  /** The date of a post whose status alone changes, {@code current} being the one it has. */
  static Instant onStatusChange(
      Status previousStatus, Status status, Instant current, Instant now) {
    boolean published = previousStatus == Status.DRAFT && status == Status.PUBLISHED;
    return published && current.isBefore(now) ? now : current;
  }
}
