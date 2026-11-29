package fr.pedalons.service.weather;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import fr.pedalons.common.exception.TooManyRequestsException;
import fr.pedalons.dto.error.ErrorCode;
import jakarta.annotation.PostConstruct;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Clock;
import java.time.Duration;
import java.util.ArrayDeque;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jspecify.annotations.Nullable;

/**
 * The rate limit of the weather at a point (docs/LEDGER_*.md API-232): a sliding window per user,
 * counting the reads of the cache only. In memory on purpose, as the route generator's: there is
 * one replica, two for the minute of a deploy.
 */
@ApplicationScoped
public class DepartureWeatherGuard {

  @ConfigProperty(name = "pedalons.weather.departure.rate.max-per-window", defaultValue = "60")
  int maxPerWindow;

  @ConfigProperty(name = "pedalons.weather.departure.rate.window-minutes", defaultValue = "15")
  int windowMinutes;

  private Clock clock = Clock.systemUTC();
  private Cache<String, ArrayDeque<Long>> windows;

  /** For CDI. */
  DepartureWeatherGuard() {}

  /** For the tests: the same guard without a container. */
  public static DepartureWeatherGuard of(int maxPerWindow, int windowMinutes, Clock clock) {
    DepartureWeatherGuard g = new DepartureWeatherGuard();
    g.maxPerWindow = maxPerWindow;
    g.windowMinutes = windowMinutes;
    g.clock = clock;
    g.init();
    return g;
  }

  @PostConstruct
  void init() {
    windows = Caffeine.newBuilder().expireAfterAccess(Duration.ofMinutes(windowMinutes)).build();
  }

  /** Tests only: forgets every window and goes back to the system clock when {@code clock} is null. */
  public void clear() {
    windows.invalidateAll();
  }

  /** Tests only. */
  public void setClockForTest(@Nullable Clock testClock) {
    this.clock = testClock != null ? testClock : Clock.systemUTC();
  }

  /**
   * Counts one request of the user.
   *
   * @throws TooManyRequestsException {@code DEPARTURE_WEATHER_RATE_LIMITED}, with the seconds until
   *     the oldest request of the window leaves it
   */
  public void admit(long domainId, long userId) {
    long now = clock.millis();
    long windowMs = Duration.ofMinutes(windowMinutes).toMillis();
    ArrayDeque<Long> window =
        windows.get(domainId + ":" + userId, k -> new ArrayDeque<>(maxPerWindow + 1));
    synchronized (window) {
      while (!window.isEmpty() && window.peekFirst() <= now - windowMs) {
        window.pollFirst();
      }
      if (window.size() >= maxPerWindow) {
        long retryMs = window.peekFirst() + windowMs - now;
        throw new TooManyRequestsException(
            ErrorCode.DEPARTURE_WEATHER_RATE_LIMITED, (retryMs + 999) / 1000);
      }
      window.addLast(now);
    }
  }
}
