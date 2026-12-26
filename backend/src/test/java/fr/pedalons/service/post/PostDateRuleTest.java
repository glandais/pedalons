package fr.pedalons.service.post;

import static org.junit.jupiter.api.Assertions.assertEquals;

import fr.pedalons.dto.common.EventDateTime;
import fr.pedalons.enums.Status;
import fr.pedalons.util.WallTimes;
import java.time.Instant;
import java.time.ZoneId;
import org.junit.jupiter.api.Test;

/** docs/LEDGER_*.md API-323. */
class PostDateRuleTest {

  private static final ZoneId PARIS = ZoneId.of("Europe/Paris");
  private static final ZoneId TOKYO = ZoneId.of("Asia/Tokyo");
  private static final Instant NOW = Instant.parse("2030-06-22T10:00:00Z");
  private static final Instant OPENED = Instant.parse("2030-06-01T08:00:30Z");

  private static Instant publish(EventDateTime requested, Instant previous, ZoneId previousZone) {
    return PostDateRule.onUpdate(
        Status.DRAFT, Status.PUBLISHED, false, requested, PARIS, previous, previousZone, NOW);
  }

  @Test
  void aDraftPublishedWithItsDateLeftAsItWas_isDatedNow() {
    assertEquals(NOW, publish(WallTimes.wallIn(OPENED, PARIS), OPENED, PARIS));
    // Seconds are not part of what a client sends back
    assertEquals(NOW, publish(WallTimes.wallIn(OPENED.minusSeconds(30), PARIS), OPENED, PARIS));
  }

  @Test
  void theZoneOfTheTeamChangedSince_theSameWallTimeIsStillUnchanged() {
    assertEquals(NOW, publish(WallTimes.wallIn(OPENED, TOKYO), OPENED, TOKYO));
  }

  @Test
  void aDateChangedInTheRequest_isKept_evenPast() {
    Instant chosen = OPENED.plusSeconds(3600);
    assertEquals(chosen, publish(WallTimes.wallIn(chosen, PARIS), OPENED, PARIS));
  }

  @Test
  void aDateToCome_isKept() {
    Instant future = NOW.plusSeconds(3600);
    assertEquals(future, publish(WallTimes.wallIn(future, PARIS), future, PARIS));
    assertEquals(
        future, PostDateRule.onStatusChange(Status.DRAFT, Status.PUBLISHED, false, future, NOW));
  }

  @Test
  void theOtherTransitions_leaveTheDate() {
    for (Status from : Status.values()) {
      for (Status to : Status.values()) {
        Instant expected = from == Status.DRAFT && to == Status.PUBLISHED ? NOW : OPENED;
        assertEquals(
            expected,
            PostDateRule.onStatusChange(from, to, false, OPENED, NOW),
            from + " to " + to);
        assertEquals(
            expected,
            PostDateRule.onUpdate(
                from, to, false, WallTimes.wallIn(OPENED, PARIS), PARIS, OPENED, PARIS, NOW),
            from + " to " + to);
      }
    }
  }

  @Test
  void aPostAlreadyPublishedOnce_keepsItsDate() {
    assertEquals(
        OPENED, PostDateRule.onStatusChange(Status.DRAFT, Status.PUBLISHED, true, OPENED, NOW));
    assertEquals(
        OPENED,
        PostDateRule.onUpdate(
            Status.DRAFT,
            Status.PUBLISHED,
            true,
            WallTimes.wallIn(OPENED, PARIS),
            PARIS,
            OPENED,
            PARIS,
            NOW));
  }
}
