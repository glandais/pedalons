package fr.pedalons.domain.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Instant;
import org.junit.jupiter.api.Test;

/** The polling pace of a device code, alone (docs/LEDGER_*.md AUD-27). */
class DeviceCodeTest {

  private static final Instant T0 = Instant.parse("2026-12-15T08:00:00Z");

  private static DeviceCode code() {
    return new DeviceCode("hash", "ABC234", "garmin", 1L, T0.plusSeconds(600));
  }

  private static Instant at(double seconds) {
    return T0.plusMillis(Math.round(seconds * 1000));
  }

  @Test
  void aTightLoop_isCaughtAtItsThirdPoll() {
    DeviceCode code = code();

    assertTrue(code.admitPoll(T0));
    assertTrue(code.admitPoll(T0));
    assertFalse(code.admitPoll(T0));
    assertEquals(10, code.getPollIntervalSeconds());
    // Two new intervals ahead: with one interval of tolerance, the next poll must wait 10 s.
    assertEquals(at(20), code.getNextPollAt());
    assertFalse(code.admitPoll(at(9.9)));
  }

  @Test
  void aDeviceWaitingItsIntervalAfterEachAnswer_alwaysConforms() {
    DeviceCode code = code();
    double t = 0;
    for (int i = 0; i < 100; i++) {
      assertTrue(code.admitPoll(at(t)), "poll " + i);
      t += 5.2; // the interval, then the request's own latency
    }
    assertEquals(5, code.getPollIntervalSeconds());
  }

  @Test
  void aFixedRateTimerWithJitter_alwaysConforms() {
    DeviceCode code = code();
    // Fired every 5 s, each request delayed by 0 to 3 s on its way (a phone relaying over
    // Bluetooth): two arrivals can be 2 s apart.
    double[] delays = {3, 0, 3, 0.1, 2.9, 0, 1, 3, 0, 0, 3};
    for (int i = 0; i < delays.length; i++) {
      assertTrue(code.admitPoll(at(i * 5 + delays[i])), "poll " + i);
    }
    assertEquals(5, code.getPollIntervalSeconds());
  }

  @Test
  void afterSlowDown_theNewIntervalIsTheOneToKeep() {
    DeviceCode code = code();
    code.admitPoll(T0);
    code.admitPoll(T0);
    assertFalse(code.admitPoll(T0));

    // One more too-fast poll right away is still refused, and adds 5 s more.
    assertFalse(code.admitPoll(at(0.5)));
    assertEquals(15, code.getPollIntervalSeconds());
    assertEquals(at(30.5), code.getNextPollAt());

    // Just short of the new interval since the last poll is still too fast.
    assertFalse(code.admitPoll(at(15.4)));
    assertEquals(20, code.getPollIntervalSeconds());
  }

  @Test
  void afterSlowDown_waitingTheNewInterval_conformsAndKeepsThatPace() {
    DeviceCode code = code();
    code.admitPoll(T0);
    code.admitPoll(T0);
    assertFalse(code.admitPoll(T0)); // interval 10 s, next theoretical time at 20 s

    assertTrue(code.admitPoll(at(10)));
    assertTrue(code.admitPoll(at(20)));
    assertTrue(code.admitPoll(at(30)));
    assertEquals(10, code.getPollIntervalSeconds());
  }

  @Test
  void aLongPause_doesNotEarnABurst() {
    DeviceCode code = code();
    assertTrue(code.admitPoll(T0));

    // A minute of silence, then a tight loop: the grid restarts from now, not from the past.
    assertTrue(code.admitPoll(at(60)));
    assertTrue(code.admitPoll(at(60)));
    assertFalse(code.admitPoll(at(60)));
  }
}
