package fr.pedalons.service.post;

import fr.pedalons.dto.common.EventDateTime;
import fr.pedalons.enums.Status;
import fr.pedalons.service.common.PublishAtRule;
import java.time.Instant;
import java.time.ZoneId;

/**
 * The date a post carries once saved (docs/LEDGER_*.md API-323). A draft is dated when it is opened;
 * published from its page, it would appear on that day, behind everything published since. So a post
 * published for the first time with its date left as it was, and past, is dated now — as the
 * scheduled publication does ({@code PublicationPublishScheduler}). A date to come, or changed in
 * the same request, was chosen: it is kept.
 *
 * <p>A post withdrawn to draft then published again keeps the date it had: correcting a post must
 * not bring it back to the top. So does the scheduled publication.
 */
final class PostDateRule {

  private PostDateRule() {}

  /**
   * The date of a post updated in full.
   *
   * @param everPublished whether the post was published before this save
   * @param previous the stored date before this save
   * @param previousZone the post's zone before this save
   */
  static Instant onUpdate(
      Status previousStatus,
      Status status,
      boolean everPublished,
      EventDateTime requested,
      ZoneId zone,
      Instant previous,
      ZoneId previousZone,
      Instant now) {
    Instant date = requested.toInstant(zone);
    return PublishAtRule.leftAsItWas(requested, zone, previous, previousZone)
        ? onStatusChange(previousStatus, status, everPublished, date, now)
        : date;
  }

  /** The date of a post whose status alone changes, {@code current} being the one it has. */
  static Instant onStatusChange(
      Status previousStatus, Status status, boolean everPublished, Instant current, Instant now) {
    boolean firstPublished =
        !everPublished && previousStatus == Status.DRAFT && status == Status.PUBLISHED;
    return firstPublished && current.isBefore(now) ? now : current;
  }
}
