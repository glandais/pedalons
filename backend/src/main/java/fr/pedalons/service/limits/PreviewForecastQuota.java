package fr.pedalons.service.limits;

import fr.pedalons.common.exception.TooManyRequestsException;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.repository.limits.PreviewForecastDailySaveRepository;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.weather.RideWeatherCalculator;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import org.jspecify.annotations.Nullable;

/**
 * The daily cap on the saves of a GPX preview that make the weather cache ask the provider for new
 * cells (docs/LEDGER_*.md API-154). {@code GpxLimits#MAX_UPCOMING_DATED_PREVIEWS} bounds the dated
 * previews held at one time; this bounds how often their cells may change.
 *
 * <p>A save counts when the preview leaves within the weather window once saved, and either its
 * track is new or it was not in the window before. Every way in counts — a creation, a copy, a date
 * given to an undated preview — not just the replacement of a track: deleting and creating again, or
 * removing the date around the change, would otherwise go round the cap. A rename, the waypoints,
 * the speed, and a date moved within the window ask for the same cells and are free, as is any save
 * of a preview undated, past or beyond the window. The HD recompute is the server's own and is not
 * counted.
 */
@ApplicationScoped
public class PreviewForecastQuota {

  @Inject PedalonsQueryContext pedalonsContext;
  @Inject PlanLimits planLimits;
  @Inject PreviewForecastDailySaveRepository repository;
  @Inject LimitsClock clock;

  /**
   * Counts the save when it asks for new cells, refusing it once the day's are spent. Must run in
   * the transaction of the save, after the locks it takes: a save rolled back is not counted.
   *
   * @param before the departure before the save, null for a creation or an undated preview
   * @param after the departure the save leaves
   * @param trackChanged whether the save replaces the track (or creates it)
   * @throws TooManyRequestsException {@code PREVIEW_FORECAST_DAILY_LIMIT_REACHED}, retry at the next
   *     UTC day
   */
  public void recordSave(@Nullable Instant before, @Nullable Instant after, boolean trackChanged) {
    Instant now = clock.now();
    if (pedalonsContext.isPlatformAdmin() || !asksForCells(before, after, trackChanged, now)) {
      return;
    }
    if (!repository.admit(
        pedalonsContext.getUserId(), day(now), planLimits.previewForecastDailyPerUser())) {
      throw refusal(now);
    }
  }

  /**
   * The same refusal without counting, before the heavy work of a new track: the thumbnail is
   * written in place, so a refusal at the end would leave the new one over the old track.
   */
  public void requireRoom(@Nullable Instant before, @Nullable Instant after, boolean trackChanged) {
    Instant now = clock.now();
    if (asksForCells(before, after, trackChanged, now) && isSpent()) {
      throw refusal(now);
    }
  }

  /** Whether the caller has no such save left today. */
  public boolean isSpent() {
    return !pedalonsContext.isPlatformAdmin()
        && repository.isSpent(
            pedalonsContext.getUserId(),
            day(clock.now()),
            planLimits.previewForecastDailyPerUser());
  }

  static boolean asksForCells(
      @Nullable Instant before, @Nullable Instant after, boolean trackChanged, Instant now) {
    return inWindow(after, now) && (trackChanged || !inWindow(before, now));
  }

  /** The window the weather planner reads ({@code GpxPreviewRepository#findForWeather}). */
  private static boolean inWindow(@Nullable Instant departure, Instant now) {
    return departure != null
        && !departure.isBefore(now)
        && !departure.isAfter(now.plus(RideWeatherCalculator.HORIZON));
  }

  private static LocalDate day(Instant now) {
    return LocalDate.ofInstant(now, ZoneOffset.UTC);
  }

  private static TooManyRequestsException refusal(Instant now) {
    Instant tomorrow = day(now).plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant();
    return new TooManyRequestsException(
        ErrorCode.PREVIEW_FORECAST_DAILY_LIMIT_REACHED,
        Duration.between(now, tomorrow).toSeconds());
  }
}
