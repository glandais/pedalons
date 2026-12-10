package fr.pedalons.service.feedback;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.github.benmanes.caffeine.cache.Scheduler;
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
 * The per-address rate limit of feedback sent without a session (docs/LEDGER_*.md ISSUE-5): a
 * sliding hour per site and address, one for the written reports, one for the automatic errors.
 *
 * <p>In memory on purpose, like {@code DepartureWeatherGuard}, and for one more reason: an address
 * is personal data, and even hashed an IPv4 is found again in seconds. So none is ever written. The
 * per-site cap, which a caller with many addresses meets, is counted in the database by {@link
 * FeedbackService}.
 */
@ApplicationScoped
public class VisitorFeedbackGuard {

  private static final Duration WINDOW = Duration.ofHours(1);

  /** Bounds the memory a caller with many addresses can take; the per-site cap still holds. */
  private static final int MAX_ADDRESSES = 20_000;

  @ConfigProperty(name = "pedalons.feedback.visitor.max-per-hour", defaultValue = "3")
  int maxReports;

  @ConfigProperty(name = "pedalons.feedback.visitor.errors.max-per-hour", defaultValue = "10")
  int maxErrors;

  private Clock clock = Clock.systemUTC();
  private Cache<String, ArrayDeque<Long>> reports;
  private Cache<String, ArrayDeque<Long>> errors;

  /** For CDI. */
  VisitorFeedbackGuard() {}

  /** For the tests: the same guard without a container. */
  static VisitorFeedbackGuard of(int maxReports, int maxErrors, Clock clock) {
    VisitorFeedbackGuard g = new VisitorFeedbackGuard();
    g.maxReports = maxReports;
    g.maxErrors = maxErrors;
    g.clock = clock;
    g.init();
    return g;
  }

  @PostConstruct
  void init() {
    reports = newCache();
    errors = newCache();
  }

  private static Cache<String, ArrayDeque<Long>> newCache() {
    return Caffeine.newBuilder()
        .expireAfterAccess(WINDOW)
        // On time, without waiting for another call: the privacy policy says an hour.
        .scheduler(Scheduler.systemScheduler())
        .maximumSize(MAX_ADDRESSES)
        .build();
  }

  /** Tests only: forgets every window. */
  public void clear() {
    reports.invalidateAll();
    errors.invalidateAll();
  }

  /**
   * Counts one written report.
   *
   * @throws TooManyRequestsException {@code FEEDBACK_RATE_LIMITED}, with the seconds until the
   *     oldest report of the window leaves it
   */
  public void admitReport(long domainId, String address) {
    long retryMs = admit(reports, maxReports, domainId, address);
    if (retryMs > 0) {
      throw new TooManyRequestsException(ErrorCode.FEEDBACK_RATE_LIMITED, (retryMs + 999) / 1000);
    }
  }

  /** Counts one automatic error; false past the limit, where it is dropped. */
  public boolean admitError(long domainId, String address) {
    return admit(errors, maxErrors, domainId, address) <= 0;
  }

  /**
   * @return 0 once counted, else the milliseconds to wait
   */
  private long admit(
      Cache<String, ArrayDeque<Long>> windows, int max, long domainId, String address) {
    long now = clock.millis();
    long windowMs = WINDOW.toMillis();
    ArrayDeque<Long> window = windows.get(domainId + ":" + address, k -> new ArrayDeque<>(max + 1));
    synchronized (window) {
      while (!window.isEmpty() && window.peekFirst() <= now - windowMs) {
        window.pollFirst();
      }
      if (window.size() >= max) {
        @Nullable Long oldest = window.peekFirst();
        return oldest == null ? windowMs : oldest + windowMs - now;
      }
      window.addLast(now);
      return 0;
    }
  }
}
