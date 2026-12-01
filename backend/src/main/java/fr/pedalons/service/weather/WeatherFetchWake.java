package fr.pedalons.service.weather;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Status;
import jakarta.transaction.Synchronization;
import jakarta.transaction.TransactionSynchronizationRegistry;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

/**
 * Wakes {@link WeatherFetchWorker} once a weather demand is committed, instead of waiting for its
 * one-minute tick (docs/LEDGER_*.md API-239). The drain runs on a virtual thread; {@link
 * WeatherFetchWorker#drain()} is single-instance per JVM and keeps the breaker's budgets, so a
 * wake-up never calls Open-Meteo more than the tick would — it only calls sooner.
 *
 * <p>Switch: {@code pedalons.weather.wake.enabled}; off, the tick alone picks the cell up (it is
 * already due). Off in the tests, where nothing runs by itself.
 */
@ApplicationScoped
public class WeatherFetchWake {

  private static final Logger LOG = Logger.getLogger(WeatherFetchWake.class);

  @ConfigProperty(name = "pedalons.weather.wake.enabled", defaultValue = "true")
  boolean enabled;

  @Inject TransactionSynchronizationRegistry txRegistry;
  @Inject WeatherFetchWorker worker;

  /**
   * Drains the due cells once the current transaction has committed; at once when none is active,
   * as after the planner's own {@code requiringNew} transactions; never when it is marked for
   * rollback or ends in one.
   */
  public void wakeAfterCommit() {
    if (!enabled || !worker.isEnabled()) {
      return;
    }
    int status = txRegistry.getTransactionStatus();
    if (status == Status.STATUS_NO_TRANSACTION) {
      wake();
      return;
    }
    if (status != Status.STATUS_ACTIVE) {
      return;
    }
    txRegistry.registerInterposedSynchronization(
        new Synchronization() {
          @Override
          public void beforeCompletion() {
            // the outcome is not known yet
          }

          @Override
          public void afterCompletion(int outcome) {
            if (outcome == Status.STATUS_COMMITTED) {
              wake();
            }
          }
        });
  }

  private void wake() {
    Thread.ofVirtual().name("weather-fetch-wake").start(this::drainQuietly);
  }

  private void drainQuietly() {
    try {
      worker.drain();
    } catch (RuntimeException e) {
      LOG.warn("Weather fetch wake-up failed", e);
    }
  }
}
