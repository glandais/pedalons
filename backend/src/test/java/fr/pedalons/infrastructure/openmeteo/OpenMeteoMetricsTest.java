package fr.pedalons.infrastructure.openmeteo;

import static org.junit.jupiter.api.Assertions.assertEquals;

import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import io.quarkus.runtime.StartupEvent;
import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** The series the budgets are judged on, present from the start (docs/LEDGER_*.md OPS-104). */
class OpenMeteoMetricsTest {

  private final SimpleMeterRegistry registry = new SimpleMeterRegistry();
  private OpenMeteoCircuitBreaker breaker;
  private OpenMeteoMetrics metrics;

  @BeforeEach
  void setUp() {
    breaker = new OpenMeteoCircuitBreaker();
    breaker.dailyCallBudget = 5_000;
    breaker.hourlyCallBudget = 4_500;
    breaker.perMinuteCallBudget = 500;
    metrics = new OpenMeteoMetrics();
    metrics.registry = registry;
    metrics.breaker = breaker;
    metrics.register(new StartupEvent());
  }

  private double gauge(String name, String window) {
    return registry.get(name).tag("window", window).gauge().value();
  }

  @Test
  void beforeAnyRequest_everySeriesShouldExistAtZero() {
    for (String window : new String[] {"day", "hour", "minute"}) {
      assertEquals(0, gauge("pedalons.open_meteo.budget.used", window));
    }
    assertEquals(5_000, gauge("pedalons.open_meteo.budget.limit", "day"));
    assertEquals(4_500, gauge("pedalons.open_meteo.budget.limit", "hour"));
    assertEquals(500, gauge("pedalons.open_meteo.budget.limit", "minute"));
    assertEquals(0, registry.get("pedalons.open_meteo.calls").counter().count());
    assertEquals(0, registry.get("pedalons.open_meteo.circuit.open").gauge().value());
    for (String outcome : new String[] {"success", "rate_limited", "failed"}) {
      assertEquals(
          0, registry.get("pedalons.open_meteo.requests").tag("outcome", outcome).timer().count());
    }
  }

  @Test
  void budgetUsed_shouldFollowTheBreakersOwnWindows() {
    Instant now = Instant.now();
    breaker.recordCalls(200, now.minus(Duration.ofMinutes(5)));
    breaker.recordCalls(100, now);

    assertEquals(100, gauge("pedalons.open_meteo.budget.used", "minute"));
    assertEquals(300, gauge("pedalons.open_meteo.budget.used", "hour"));
  }

  @Test
  void circuitOpen_shouldBeOneAfterARateLimit() {
    breaker.recordRateLimited(Instant.now());

    assertEquals(1, registry.get("pedalons.open_meteo.circuit.open").gauge().value());
  }
}
