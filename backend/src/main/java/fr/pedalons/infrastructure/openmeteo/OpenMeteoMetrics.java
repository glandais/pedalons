package fr.pedalons.infrastructure.openmeteo;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import io.quarkus.runtime.StartupEvent;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import jakarta.inject.Inject;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.function.ToIntFunction;

/**
 * What this backend asks of Open-Meteo, on {@code /q/metrics} (docs/LEDGER_*.md OPS-104). The HTTP
 * client's own metrics count requests; Open-Meteo bills <em>calls</em>, up to 200 for one request of
 * 100 locations, and only the breaker knows them.
 *
 * <p>The gauges are this backend's own counts, as the budgets are: sum them over an environment's
 * tasks to compare with the provider's limits. They restart at 0 with the backend, the counter's
 * {@code increase()} does not.
 */
@ApplicationScoped
public class OpenMeteoMetrics {

  /** How a request ended. */
  public enum Outcome {
    SUCCESS,
    /** 429: the quota of the egress address is spent, whoever spent it. */
    RATE_LIMITED,
    FAILED
  }

  @Inject MeterRegistry registry;
  @Inject OpenMeteoCircuitBreaker breaker;

  /** At startup, not at the first request: a series that is missing cannot be told from a zero. */
  void register(@Observes StartupEvent event) {
    for (Outcome outcome : Outcome.values()) {
      timer(outcome);
    }
    calls();
    window("day", breaker::callsToday, OpenMeteoCircuitBreaker::budgetPerDay);
    window("hour", breaker::callsLastHour, OpenMeteoCircuitBreaker::budgetPerHour);
    window("minute", breaker::callsLastMinute, OpenMeteoCircuitBreaker::budgetPerMinute);
    Gauge.builder("pedalons.open_meteo.circuit.open", () -> breaker.isClosed(Instant.now()) ? 0 : 1)
        .description("1 while the circuit breaker keeps every request back")
        .register(registry);
  }

  private void window(
      String window, ToIntFunction<Instant> used, ToIntFunction<OpenMeteoCircuitBreaker> budget) {
    Gauge.builder("pedalons.open_meteo.budget.used", () -> used.applyAsInt(Instant.now()))
        .description("Billed calls made by this backend in the current window")
        .tag("window", window)
        .register(registry);
    Gauge.builder("pedalons.open_meteo.budget.limit", () -> budget.applyAsInt(breaker))
        .description("Billed calls this backend allows itself in the window")
        .tag("window", window)
        .register(registry);
  }

  /** A request is about to leave: its billed calls, counted as the breaker counts them. */
  public void called(int calls) {
    calls().increment(calls);
  }

  /** A request ended. */
  public void answered(Outcome outcome, Duration took) {
    timer(outcome).record(took);
  }

  private Counter calls() {
    return Counter.builder("pedalons.open_meteo.calls")
        .description("Calls as Open-Meteo bills them")
        .register(registry);
  }

  private Timer timer(Outcome outcome) {
    return Timer.builder("pedalons.open_meteo.requests")
        .description("Requests to Open-Meteo, by outcome")
        .tag("outcome", outcome.name().toLowerCase(Locale.ROOT))
        .register(registry);
  }
}
