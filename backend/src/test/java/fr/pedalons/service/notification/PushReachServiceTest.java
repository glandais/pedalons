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
  void theNumberIsRoundedDownToTen() {
    assertEquals(10, PushReachService.shown(20, 13));
    assertEquals(30, PushReachService.shown(38, 30));
    assertEquals(30, PushReachService.shown(38, 31));
    assertEquals(10, PushReachService.shown(23, 19));
    assertEquals(20, PushReachService.shown(23, 20));
  }

  @Test
  void roundedDownToNothing_noNumber() {
    assertNull(PushReachService.shown(20, 9));
    assertNull(PushReachService.shown(10, 7));
  }

  @Test
  void fewerThanThreeOnOneSide_noNumber() {
    for (int reachable : new int[] {0, 1, 2, 18, 19, 20}) {
      assertNull(PushReachService.shown(20, reachable), "20 people, " + reachable);
    }
    assertNull(PushReachService.shown(12, 10));
    assertEquals(10, PushReachService.shown(13, 10));
  }
}
