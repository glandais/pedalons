package fr.pedalons.service.team;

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

/**
 * The limit on invitation links that lead nowhere (docs/LEDGER_*.md API-340): a sliding window per
 * site and address. Only failures count — a whole club may open a good link from one Wi-Fi or one
 * mobile operator's address — and past the limit only failures are refused, until the window slides:
 * the caller looks the link up first.
 *
 * <p>In memory, like {@code VisitorFeedbackGuard}: an address is personal data, and none is ever
 * written or logged.
 */
@ApplicationScoped
public class InviteLinkGuard {

  /** Bounds the memory a caller with many addresses can take. */
  private static final int MAX_ADDRESSES = 20_000;

  @ConfigProperty(name = "pedalons.teams.invite-links.max-failures", defaultValue = "20")
  int maxFailures;

  @ConfigProperty(name = "pedalons.teams.invite-links.failure-window-minutes", defaultValue = "15")
  int windowMinutes;

  private Clock clock = Clock.systemUTC();
  private Cache<String, ArrayDeque<Long>> failures;

  /** For CDI. */
  InviteLinkGuard() {}

  /** For the tests: the same guard without a container. */
  static InviteLinkGuard of(int maxFailures, int windowMinutes, Clock clock) {
    InviteLinkGuard guard = new InviteLinkGuard();
    guard.maxFailures = maxFailures;
    guard.windowMinutes = windowMinutes;
    guard.clock = clock;
    guard.init();
    return guard;
  }

  @PostConstruct
  void init() {
    failures =
        Caffeine.newBuilder()
            .expireAfterAccess(Duration.ofMinutes(windowMinutes))
            .scheduler(Scheduler.systemScheduler())
            .maximumSize(MAX_ADDRESSES)
            .build();
  }

  /** Tests only: forgets every window. */
  public void clear() {
    failures.invalidateAll();
  }

  /**
   * @throws TooManyRequestsException {@code TEAM_INVITE_LINK_RATE_LIMITED}, with the seconds until
   *     the oldest failure of the window leaves it
   */
  public void requireAllowed(long domainId, String address) {
    ArrayDeque<Long> window = failures.getIfPresent(key(domainId, address));
    if (window == null) {
      return;
    }
    long retryMs = 0;
    synchronized (window) {
      prune(window);
      Long oldest = window.peekFirst();
      if (oldest != null && window.size() >= maxFailures) {
        retryMs = oldest + windowMs() - clock.millis();
      }
    }
    if (retryMs > 0) {
      throw new TooManyRequestsException(
          ErrorCode.TEAM_INVITE_LINK_RATE_LIMITED, (retryMs + 999) / 1000);
    }
  }

  public void recordFailure(long domainId, String address) {
    ArrayDeque<Long> window = failures.get(key(domainId, address), k -> new ArrayDeque<>());
    synchronized (window) {
      prune(window);
      if (window.size() < maxFailures) {
        window.addLast(clock.millis());
      }
    }
  }

  private void prune(ArrayDeque<Long> window) {
    long limit = clock.millis() - windowMs();
    while (!window.isEmpty() && window.peekFirst() <= limit) {
      window.pollFirst();
    }
  }

  private long windowMs() {
    return Duration.ofMinutes(windowMinutes).toMillis();
  }

  private static String key(long domainId, String address) {
    return domainId + ":" + address;
  }
}
