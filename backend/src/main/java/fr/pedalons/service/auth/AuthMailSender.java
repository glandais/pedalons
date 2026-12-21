package fr.pedalons.service.auth;

import io.quarkus.logging.Log;
import io.quarkus.runtime.ShutdownEvent;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/**
 * Sends a mail after the request that asked for it has been answered: a code or a password reset
 * only mails an address that has an account, so waiting for the relay told, by the time it took,
 * which addresses have one (docs/LEDGER_*.md SEC-64, audit L3).
 *
 * <p>A failure is only logged, as it already was: the visitor asks for another mail. The task runs
 * without the request's context — whatever comes from the request is read before.
 */
@ApplicationScoped
public class AuthMailSender {

  private static final long SHUTDOWN_GRACE_SECONDS = 10;

  private final ExecutorService executor =
      Executors.newThreadPerTaskExecutor(Thread.ofVirtual().name("auth-mail-", 0).factory());

  /**
   * @param description the mail and its recipient, for the log of a failure
   */
  public void send(String description, Runnable mail) {
    executor.execute(() -> run(description, mail));
  }

  protected void run(String description, Runnable mail) {
    try {
      mail.run();
    } catch (RuntimeException e) {
      Log.errorf(e, "Failed to send %s", description);
    }
  }

  /** The mails under way leave before the mailer closes: a deployment must not lose a code. */
  void stop(@Observes ShutdownEvent event) throws InterruptedException {
    executor.shutdown();
    if (!executor.awaitTermination(SHUTDOWN_GRACE_SECONDS, TimeUnit.SECONDS)) {
      executor.shutdownNow();
    }
  }
}
