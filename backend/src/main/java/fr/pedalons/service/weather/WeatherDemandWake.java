package fr.pedalons.service.weather;

import io.quarkus.arc.Arc;
import io.quarkus.arc.ManagedContext;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Status;
import jakarta.transaction.Synchronization;
import jakarta.transaction.TransactionSynchronizationRegistry;
import java.util.Collection;
import java.util.List;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

/**
 * Plans the weather of rides, trips and GPX previews once the transaction that saved them has committed, then
 * drains the fetch (docs/LEDGER_*.md API-240): the Illimitée plan's fast lane, so a ride published
 * now shows its forecast in seconds instead of after the planner's next pass and the fetch's next
 * tick. Its only caller is {@code WeatherReplanObserver}, which observes the {@code ContentChange} events and
 * checks the plan ({@code PlanLimits#immediateWeather}); this bean does not (docs/LEDGER_*.md
 * API-242).
 *
 * <p>The planner opens its own transactions ({@code requiringNew}), so it is never run inside the
 * synchronization callback itself: the callback only starts a virtual thread, which plans, then
 * calls {@link WeatherFetchWorker#drain()} (single-instance per JVM, so a wake-up never calls the
 * provider more than the tick would). Nothing runs when the transaction rolls back.
 *
 * <p>Switch: {@code pedalons.weather.wake.enabled}, as {@link WeatherFetchWake}; off, the planner's
 * pass and the fetch tick pick everything up. Off in the tests, which spy on the calls to this bean
 * and call {@code WeatherPlanner#planRide} / {@code #planTrip} themselves.
 */
@ApplicationScoped
public class WeatherDemandWake {

  private static final Logger LOG = Logger.getLogger(WeatherDemandWake.class);

  @ConfigProperty(name = "pedalons.weather.wake.enabled", defaultValue = "true")
  boolean enabled;

  @Inject TransactionSynchronizationRegistry txRegistry;
  @Inject WeatherPlanner planner;
  @Inject WeatherFetchWorker worker;

  /** Plans one ride after the commit. */
  public void rideAfterCommit(long rideId) {
    ridesAndTripsAfterCommit(List.of(rideId), List.of());
  }

  /** Plans one trip after the commit. */
  public void tripAfterCommit(long tripId) {
    ridesAndTripsAfterCommit(List.of(), List.of(tripId));
  }

  /**
   * Plans one dated GPX preview after the commit: its HD write moves forecast points between
   * altitude bands, and the cells of the new ones would otherwise wait for the planner's next pass
   * (docs/LEDGER_*.md API-240).
   */
  public void previewAfterCommit(long previewId) {
    afterCommit(List.of(), List.of(), List.of(previewId));
  }

  /** Plans these rides and trips after the commit, then drains the fetch once. */
  public void ridesAndTripsAfterCommit(Collection<Long> rideIds, Collection<Long> tripIds) {
    afterCommit(rideIds, tripIds, List.of());
  }

  private void afterCommit(
      Collection<Long> rideIds, Collection<Long> tripIds, Collection<Long> previewIds) {
    if (!enabled
        || !worker.isEnabled()
        || (rideIds.isEmpty() && tripIds.isEmpty() && previewIds.isEmpty())) {
      return;
    }
    List<Long> rides = List.copyOf(rideIds);
    List<Long> trips = List.copyOf(tripIds);
    List<Long> previews = List.copyOf(previewIds);
    int status = txRegistry.getTransactionStatus();
    if (status == Status.STATUS_NO_TRANSACTION) {
      start(rides, trips, previews);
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
              start(rides, trips, previews);
            }
          }
        });
  }

  private void start(List<Long> rides, List<Long> trips, List<Long> previews) {
    Thread.ofVirtual().name("weather-demand-wake").start(() -> run(rides, trips, previews));
  }

  private void run(List<Long> rides, List<Long> trips, List<Long> previews) {
    // one context per thread: a shared RequestContextController keeps its state in one field
    ManagedContext requestContext = Arc.container().requestContext();
    boolean activated = !requestContext.isActive();
    if (activated) {
      requestContext.activate();
    }
    try {
      rides.forEach(planner::requestRide);
      trips.forEach(planner::requestTrip);
      previews.forEach(planner::requestPreview);
      worker.drain();
    } catch (RuntimeException e) {
      LOG.warn("Weather demand wake-up failed", e);
    } finally {
      if (activated) {
        requestContext.terminate();
      }
    }
  }
}
