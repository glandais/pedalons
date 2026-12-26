package fr.pedalons.service.notification;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import org.junit.jupiter.api.Test;

/** When a count of reachable people is given at all (docs/LEDGER_*.md NOTIF-34). */
class PushReachServiceTest {

  @Test
  void underTenPeople_noNumber() {
    for (int reachable = 0; reachable <= 9; reachable++) {
      assertNull(PushReachService.shown(9, reachable), "9 people, " + reachable);
    }
    assertNull(PushReachService.shown(0, 0));
  }

  @Test
  void atLeastThreeOnEachSide_theNumber() {
    assertEquals(3, PushReachService.shown(10, 3));
    assertEquals(7, PushReachService.shown(10, 7));
    assertEquals(31, PushReachService.shown(38, 31));
  }

  @Test
  void fewerThanThreeOnOneSide_noNumber() {
    for (int reachable : new int[] {0, 1, 2, 8, 9, 10}) {
      assertNull(PushReachService.shown(10, reachable), "10 people, " + reachable);
    }
  }
}
