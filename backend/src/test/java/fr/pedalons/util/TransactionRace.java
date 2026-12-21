package fr.pedalons.util;

import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.user.User;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.security.PedalonsQueryContext;
import io.quarkus.arc.Arc;
import io.quarkus.arc.ManagedContext;
import io.quarkus.narayana.jta.QuarkusTransaction;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;

/**
 * Two callers whose transactions overlap, in an order the test decides: the first one's work is
 * done but not committed when the second one starts, and the first commits only once PostgreSQL
 * reports the second waiting for it. No sleep stands for the interleaving, so the outcome does not
 * depend on the machine's speed.
 */
@ApplicationScoped
public class TransactionRace {

  private static final long TIMEOUT_SECONDS = 30;

  @Inject EntityManager em;
  @Inject DomainResolver domainResolver;
  @Inject PedalonsQueryContext pedalonsContext;

  /**
   * Runs {@code first} as {@code firstUser} in a transaction held open, then {@code second} as
   * {@code secondUser}, which must block on that transaction, then lets the first commit.
   *
   * <p>Fails when the second gets through without waiting: whatever was to serialise the two is
   * gone. An exception of the second is rethrown as it is, for {@code assertThrows}.
   */
  public void run(Domain domain, User firstUser, Runnable first, User secondUser, Runnable second)
      throws Exception {
    CompletableFuture<Integer> firstDone = new CompletableFuture<>();
    CountDownLatch commitFirst = new CountDownLatch(1);

    CompletableFuture<Void> a =
        CompletableFuture.runAsync(() ->
            inRequest(
                domain,
                firstUser,
                () ->
                    QuarkusTransaction.requiringNew()
                        .run(() -> {
                          try {
                            int pid = backendPid();
                            first.run();
                            em.flush();
                            firstDone.complete(pid);
                            assertTrue(commitFirst.await(2 * TIMEOUT_SECONDS, TimeUnit.SECONDS));
                          } catch (InterruptedException e) {
                            throw new IllegalStateException(e);
                          } catch (Throwable t) {
                            firstDone.completeExceptionally(t);
                            throw t;
                          }
                        })));

    CompletableFuture<Void> b;
    boolean waited;
    try {
      int firstPid = firstDone.get(TIMEOUT_SECONDS, TimeUnit.SECONDS);
      b = CompletableFuture.runAsync(() -> inRequest(domain, secondUser, second));
      waited = waitUntilBlockedBy(firstPid, b);
    } finally {
      commitFirst.countDown();
    }
    a.get(TIMEOUT_SECONDS, TimeUnit.SECONDS);

    ExecutionException secondFailure = null;
    try {
      b.get(TIMEOUT_SECONDS, TimeUnit.SECONDS);
    } catch (ExecutionException e) {
      secondFailure = e;
    }
    if (!waited) {
      throw new AssertionError(
          "the second transaction did not wait for the first",
          secondFailure == null ? null : secondFailure.getCause());
    }
    if (secondFailure != null) {
      if (secondFailure.getCause() instanceof RuntimeException e) {
        throw e;
      }
      throw secondFailure;
    }
  }

  /** Whether some backend came to wait for {@code pid} before {@code task} ended. */
  private boolean waitUntilBlockedBy(int pid, CompletableFuture<?> task)
      throws InterruptedException {
    long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(TIMEOUT_SECONDS);
    while (System.nanoTime() < deadline && !task.isDone()) {
      long blocked =
          QuarkusTransaction.requiringNew()
              .call(() ->
                  ((Number)
                          em.createNativeQuery(
                                  "select count(*) from pg_stat_activity"
                                      + " where datname = current_database()"
                                      + " and :pid = any(pg_blocking_pids(pid))",
                                  Object.class)
                              .setParameter("pid", pid)
                              .getSingleResult())
                      .longValue());
      if (blocked > 0) {
        return true;
      }
      Thread.sleep(10);
    }
    return false;
  }

  private int backendPid() {
    return ((Number)
            em.createNativeQuery("select pg_backend_pid()", Object.class).getSingleResult())
        .intValue();
  }

  /** Runs {@code body} on this thread in a fresh request context, as {@code user}. */
  private void inRequest(Domain domain, User user, Runnable body) {
    ManagedContext requestContext = Arc.container().requestContext();
    requestContext.activate();
    try {
      domainResolver.setDomainForTest(domain);
      pedalonsContext.setUserForTest(user);
      body.run();
    } finally {
      requestContext.terminate();
    }
  }
}
