package fr.pedalons.service.limits;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.Test;

/** Which saves of a GPX preview ask for new weather cells (docs/LEDGER_*.md API-154). */
class PreviewForecastQuotaTest {

  private static final Instant NOW = Instant.parse("2026-12-07T10:00:00Z");
  private static final Instant IN_WINDOW = NOW.plus(Duration.ofDays(3));
  private static final Instant LATER_IN_WINDOW = NOW.plus(Duration.ofDays(5));
  private static final Instant BEYOND = NOW.plus(Duration.ofDays(8));
  private static final Instant PAST = NOW.minusSeconds(1);

  @Test
  void aNewTrackInTheWindow_asks() {
    assertTrue(PreviewForecastQuota.asksForCells(null, IN_WINDOW, true, NOW));
    assertTrue(PreviewForecastQuota.asksForCells(IN_WINDOW, IN_WINDOW, true, NOW));
  }

  @Test
  void enteringTheWindowWithTheSameTrack_asks() {
    assertTrue(PreviewForecastQuota.asksForCells(null, IN_WINDOW, false, NOW));
    assertTrue(PreviewForecastQuota.asksForCells(BEYOND, IN_WINDOW, false, NOW));
    assertTrue(PreviewForecastQuota.asksForCells(PAST, IN_WINDOW, false, NOW));
  }

  @Test
  void theSameTrackStayingInTheWindow_doesNot() {
    assertFalse(PreviewForecastQuota.asksForCells(IN_WINDOW, IN_WINDOW, false, NOW));
    assertFalse(PreviewForecastQuota.asksForCells(IN_WINDOW, LATER_IN_WINDOW, false, NOW));
  }

  @Test
  void aPreviewOutsideTheWindowOnceSaved_doesNot() {
    assertFalse(PreviewForecastQuota.asksForCells(IN_WINDOW, null, true, NOW));
    assertFalse(PreviewForecastQuota.asksForCells(IN_WINDOW, PAST, true, NOW));
    assertFalse(PreviewForecastQuota.asksForCells(null, BEYOND, true, NOW));
  }
}
