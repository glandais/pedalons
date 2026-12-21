package fr.pedalons.service.limits;

import fr.pedalons.common.exception.TooManyRequestsException;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.repository.limits.GeocodeDailyCreditRepository;
import fr.pedalons.service.security.PedalonsQueryContext;
import io.quarkus.narayana.jta.QuarkusTransaction;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;

/**
 * The daily credit budget of the Stadia Maps geocoder, per user and UTC day, whatever the plan
 * (docs/LEDGER_*.md API-313): resolving a picked place costs {@value #PLACE_COST} credits and a
 * search {@value #SEARCH_COST}, both drawn on the same budget. A platform admin is exempt.
 *
 * <p>Counted by {@code GeocodeService}, before the cache: a cached answer counts too. Never inside
 * the cached lookup, where one computation is shared between concurrent callers and one person's
 * refusal could reach another.
 *
 * <p>Each draw is in a transaction of its own, so the request holds neither a transaction nor a
 * pooled connection during the provider call.
 */
@ApplicationScoped
public class GeocodeQuota {

  /** Credits Stadia Maps bills for resolving one place ({@code GET /api/geocode/place}). */
  public static final int PLACE_COST = 20;

  /** Credits Stadia Maps bills for one autocomplete search ({@code GET /api/geocode/search}). */
  public static final int SEARCH_COST = 1;

  @Inject PlanLimits planLimits;
  @Inject GeocodeDailyCreditRepository repository;
  @Inject PedalonsQueryContext pedalonsContext;
  @Inject LimitsClock clock;

  /**
   * Draws {@code cost} credits on the caller's budget of today's UTC day.
   *
   * @return whether they were admitted; a platform admin always is, uncounted
   */
  public boolean tryAdmit(int cost) {
    return admit(clock.now(), cost);
  }

  private boolean admit(Instant now, int cost) {
    if (pedalonsContext.isPlatformAdmin()) {
      return true;
    }
    Long userId = pedalonsContext.getUserId();
    LocalDate today = LocalDate.ofInstant(now, ZoneOffset.UTC);
    int cap = planLimits.geocodeDailyCreditsPerUser();
    return QuarkusTransaction.requiringNew().call(() -> repository.admit(userId, today, cost, cap));
  }

  /**
   * As {@link #tryAdmit}, refusing instead of answering false.
   *
   * @throws TooManyRequestsException {@code GEOCODING_DAILY_LIMIT_REACHED}, retry at the next UTC
   *     day
   */
  public void admitOrThrow(int cost) {
    // One reading of the clock: a refusal at midnight must not send the caller to the day after.
    Instant now = clock.now();
    if (!admit(now, cost)) {
      Instant tomorrow =
          LocalDate.ofInstant(now, ZoneOffset.UTC)
              .plusDays(1)
              .atStartOfDay(ZoneOffset.UTC)
              .toInstant();
      throw new TooManyRequestsException(
          ErrorCode.GEOCODING_DAILY_LIMIT_REACHED, Duration.between(now, tomorrow).toSeconds());
    }
  }
}
