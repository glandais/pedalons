package fr.pedalons.infrastructure.openmeteo;

import jakarta.enterprise.context.ApplicationScoped;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayDeque;
import java.util.Deque;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;

/**
 * Keeps the worker off a provider in trouble, and within the daily call budget.
 *
 * <p>In memory, per instance, on purpose: during a rolling deploy two backends each keep their own,
 * which at worst doubles a few probes for a minute — the backoff written on each cell is what
 * actually spaces the retries. Open for {@value #OPEN_MINUTES} minutes after {@value
 * #FAILURE_THRESHOLD} consecutive failures, or at once on a 429; one success closes it.
 *
 * <p>The budget counts <em>calls</em> as Open-Meteo bills them: each location weighs {@code max(1,
 * v/10, v/10 × days/14)}, with {@code v} the number of variables times the number of models
 * ({@link OpenMeteoGateway#weight}). We ask 10 variables over 8 days: a request for 100 places is
 * 100 calls with one model, 200 with two. Three budgets, as the provider has three limits: per
 * UTC day (reset at midnight, the provider's own day), and per sliding hour and minute — on the free
 * plan 5 000 an hour and 600 a minute, which a backlog drained in one tick would otherwise exceed,
 * and whose 429 would then stop every refresh until the next full hour.
 */
@ApplicationScoped
public class OpenMeteoCircuitBreaker {

  private static final Logger LOG = Logger.getLogger(OpenMeteoCircuitBreaker.class);

  static final int FAILURE_THRESHOLD = 3;
  static final int OPEN_MINUTES = 10;

  @ConfigProperty(name = "pedalons.weather.daily-call-budget", defaultValue = "5000")
  int dailyCallBudget;

  @ConfigProperty(name = "pedalons.weather.hourly-call-budget", defaultValue = "4500")
  int hourlyCallBudget;

  @ConfigProperty(name = "pedalons.weather.per-minute-call-budget", defaultValue = "500")
  int perMinuteCallBudget;

  private int consecutiveFailures;
  private @Nullable Instant openUntil;
  private @Nullable LocalDate budgetDay;
  private int callsToday;

  /** The requests of the last hour, oldest first: when, and how many calls. */
  private final Deque<Calls> recent = new ArrayDeque<>();

  private record Calls(Instant at, int count) {}

  /** Whether a request may go out now. */
  public synchronized boolean isClosed(Instant now) {
    return openUntil == null || !now.isBefore(openUntil);
  }

  /**
   * How many more calls may be made now: the least of what is left of today's budget, of
   * the last hour's and of the last minute's.
   */
  public synchronized int remainingBudget(Instant now) {
    int left =
        Math.min(
            dailyCallBudget - callsToday(now),
            Math.min(
                hourlyCallBudget - callsLastHour(now), perMinuteCallBudget - callsLastMinute(now)));
    return Math.max(0, left);
  }

  /** The calls made since midnight UTC, by this backend and since it started. */
  public synchronized int callsToday(Instant now) {
    rollDay(now);
    return callsToday;
  }

  /** The calls of the last sliding hour. */
  public synchronized int callsLastHour(Instant now) {
    return callsSince(now.minus(Duration.ofHours(1)));
  }

  /** The calls of the last sliding minute. */
  public synchronized int callsLastMinute(Instant now) {
    return callsSince(now.minus(Duration.ofMinutes(1)));
  }

  private int callsSince(Instant cutoff) {
    return recent.stream().filter(c -> c.at().isAfter(cutoff)).mapToInt(Calls::count).sum();
  }

  public int budgetPerDay() {
    return dailyCallBudget;
  }

  public int budgetPerHour() {
    return hourlyCallBudget;
  }

  public int budgetPerMinute() {
    return perMinuteCallBudget;
  }

  /**
   * Whether today's budget is what is spent — the one that waits for midnight UTC: less left than
   * the heaviest location costs.
   */
  public synchronized boolean isDailyBudgetSpent(Instant now) {
    rollDay(now);
    return dailyCallBudget - callsToday < OpenMeteoGateway.MAX_WEIGHT;
  }

  /** Counts a request against the budget, before sending it: a timed-out call was billed too. */
  public synchronized void recordCalls(int calls, Instant now) {
    rollDay(now);
    callsToday += calls;
    forgetBefore(now.minus(Duration.ofHours(1)));
    recent.addLast(new Calls(now, calls));
  }

  public synchronized void recordSuccess() {
    consecutiveFailures = 0;
    openUntil = null;
  }

  public synchronized void recordFailure(Instant now) {
    consecutiveFailures++;
    if (consecutiveFailures >= FAILURE_THRESHOLD) {
      open(now, consecutiveFailures + " consecutive failures");
    }
  }

  public synchronized void recordRateLimited(Instant now) {
    consecutiveFailures++;
    open(now, "rate limited");
  }

  private void open(Instant now, String why) {
    openUntil = now.plus(Duration.ofMinutes(OPEN_MINUTES));
    LOG.warnf("Open-Meteo circuit open for %d min: %s", OPEN_MINUTES, why);
  }

  private void forgetBefore(Instant cutoff) {
    while (!recent.isEmpty() && !recent.peekFirst().at().isAfter(cutoff)) {
      recent.removeFirst();
    }
  }

  private void rollDay(Instant now) {
    LocalDate today = LocalDate.ofInstant(now, ZoneOffset.UTC);
    if (!today.equals(budgetDay)) {
      budgetDay = today;
      callsToday = 0;
    }
  }
}
