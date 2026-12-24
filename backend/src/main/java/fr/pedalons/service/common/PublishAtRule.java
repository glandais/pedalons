package fr.pedalons.service.common;

import fr.pedalons.common.exception.BadRequestException;
import fr.pedalons.dto.common.EventDateTime;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.enums.Status;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import org.jspecify.annotations.Nullable;

/**
 * The scheduled publication date of a ride, a trip or a post may not be in the past (docs/LEDGER_*.md
 * WEB-349): the draft would go out within the minute, and the notification is dropped when it is
 * more than 15 minutes late. Written once for the three services.
 *
 * <p>A tolerance of {@link #TOLERANCE} covers a person who takes a moment to save and clocks that
 * differ. A date left as it was is always accepted, however old: a draft held back by a team module
 * switched off (API-287) must stay editable. "Left as it was" is the same instant to the minute, or
 * the same wall time to the minute read in the zone the entity had before this save (a new start
 * place moves the zone, hence the instant, without the person touching the date).
 */
public final class PublishAtRule {

  public static final Duration TOLERANCE = Duration.ofMinutes(5);

  private PublishAtRule() {}

  /**
   * @param previousPublishAt the stored date before this save, null on creation
   * @param previousZone the entity's zone before this save, null on creation
   * @throws BadRequestException {@link ErrorCode#PUBLISH_AT_IN_PAST}
   */
  public static void check(
      Status status,
      @Nullable EventDateTime requested,
      ZoneId zone,
      @Nullable Instant previousPublishAt,
      @Nullable ZoneId previousZone) {
    check(status, requested, zone, previousPublishAt, previousZone, Instant.now());
  }

  static void check(
      Status status,
      @Nullable EventDateTime requested,
      ZoneId zone,
      @Nullable Instant previousPublishAt,
      @Nullable ZoneId previousZone,
      Instant now) {
    if (status != Status.DRAFT || requested == null) {
      return;
    }
    Instant instant = requested.toInstant(zone);
    if (!instant.isBefore(now.minus(TOLERANCE))) {
      return;
    }
    if (previousPublishAt != null
        && leftAsItWas(requested, zone, previousPublishAt, previousZone)) {
      return;
    }
    throw new BadRequestException(ErrorCode.PUBLISH_AT_IN_PAST);
  }

  /**
   * The scheduled publication of one ride of a programme: {@code days} days before the local date
   * of {@code rideDateTime}, at {@code time}, both in {@code zone} — calendar arithmetic, so a
   * daylight-saving change never moves the hour (docs/LEDGER_*.md WEB-410).
   *
   * <p>Null when that instant is not after {@code now}, or not before {@code firstStart}: the ride
   * then stays an ordinary draft, never published at once nor refused. No {@link #TOLERANCE} here:
   * it covers a date typed by hand, and would announce within the minute a ride the form said would
   * stay a draft.
   */
  public static @Nullable Instant daysBefore(
      Instant rideDateTime,
      ZoneId zone,
      int days,
      LocalTime time,
      Instant firstStart,
      Instant now) {
    Instant publishAt =
        rideDateTime
            .atZone(zone)
            .toLocalDate()
            .minusDays(days)
            .atTime(time)
            .atZone(zone)
            .toInstant();
    return publishAt.isAfter(now) && publishAt.isBefore(firstStart) ? publishAt : null;
  }

  /**
   * Whether a save sends back the stored date: the same instant to the minute, or the same wall time
   * to the minute read in the zone the entity had before this save.
   */
  public static boolean leftAsItWas(
      EventDateTime requested, ZoneId zone, Instant previous, @Nullable ZoneId previousZone) {
    boolean sameInstant =
        requested
            .toInstant(zone)
            .truncatedTo(ChronoUnit.MINUTES)
            .equals(previous.truncatedTo(ChronoUnit.MINUTES));
    boolean sameWallTime =
        previousZone != null
            && requested
                .wallTime()
                .truncatedTo(ChronoUnit.MINUTES)
                .equals(
                    previous
                        .atZone(previousZone)
                        .toLocalDateTime()
                        .truncatedTo(ChronoUnit.MINUTES));
    return sameInstant || sameWallTime;
  }
}
