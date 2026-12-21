package fr.pedalons.service.auth;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import io.quarkus.runtime.ShutdownEvent;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

/** The answer must not wait for the relay (docs/LEDGER_*.md SEC-64). */
class AuthMailSenderTest {

  private final AuthMailSender sender = new AuthMailSender();

  @Test
  @Timeout(10)
  void send_returnsWhileTheMailIsStillLeaving() throws Exception {
    CountDownLatch relay = new CountDownLatch(1);
    CountDownLatch sent = new CountDownLatch(1);

    sender.send(
        "a mail",
        () -> {
          try {
            relay.await();
            sent.countDown();
          } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
          }
        });

    assertEquals(1, sent.getCount());
    relay.countDown();
    assertTrue(sent.await(5, TimeUnit.SECONDS));
  }

  @Test
  @Timeout(10)
  void stop_letsTheMailsUnderWayLeave_evenAfterAFailure() throws Exception {
    AtomicBoolean sent = new AtomicBoolean();
    assertDoesNotThrow(() ->
        sender.send(
            "a mail",
            () -> {
              throw new IllegalStateException("relay down");
            }));
    sender.send(
        "another mail",
        () -> {
          try {
            Thread.sleep(200);
            sent.set(true);
          } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
          }
        });

    sender.stop(new ShutdownEvent());

    assertTrue(sent.get());
  }
}
