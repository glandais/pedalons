package fr.pedalons.service.limits;

import static org.junit.jupiter.api.Assertions.assertEquals;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.Visibility;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * The nightly purge of the planner quotas' journals (docs/LEDGER_*.md BILL-10, API-226): the saves
 * of more than 13 months and the routing counters of the day before yesterday and earlier go, the
 * rest stays — the current month that a quota counts above all, and yesterday's counter, which a
 * calculation made just before midnight UTC may still be reading. Run twice, it deletes nothing
 * more (two backends during a rolling deploy).
 */
@QuarkusTest
class PlannerQuotaCleanupSchedulerTest extends AbstractBaseTest {

  /** The night of the purge: 04:50 in Paris, the time of the cron. */
  private static final Instant NOW = Instant.parse("2026-11-28T03:50:00Z");

  @Inject PlannerQuotaCleanupScheduler scheduler;
  @Inject LimitsClock clock;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject DomainResolver domainResolver;
  @Inject EntityManager em;

  private User user;
  private Team team;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    domainResolver.setDomainForTest(dataService.getOrCreateDefaultDomain());
    user = dataService.createUser("planner@example.com", "Planner");
    team = dataService.createTeam(user, "Test Team", "test-team", Visibility.PUBLIC);
    clock.setForTest(Clock.fixed(NOW, ZoneOffset.UTC));
  }

  @AfterEach
  void restoreClock() {
    clock.setForTest(null);
  }

  @Test
  void savesOfMoreThan13Months_andCountersBeforeYesterday_go_theRestStays() {
    Instant cutoff = Instant.parse("2025-10-28T00:00:00Z"); // 13 months before today, UTC
    dataService.addPlannerSaves(user, team, 2, cutoff.minusSeconds(1));
    dataService.addPlannerSaves(user, null, 1, cutoff.minusSeconds(86_400 * 40));
    dataService.addPlannerSaves(user, team, 1, cutoff);
    dataService.addPlannerSaves(user, null, 1, cutoff.plusSeconds(3600));
    dataService.addPlannerSaves(user, team, 3, NOW.minusSeconds(3600));
    LocalDate today = LocalDate.of(2026, 11, 28);
    addCounter(1, today.minusDays(30));
    addCounter(2, today.minusDays(2));
    addCounter(3, today.minusDays(1));
    addCounter(4, today);
    addForecastCounter(1, today.minusDays(2));
    addForecastCounter(2, today.minusDays(1));
    addForecastCounter(3, today);
    addGeocodeCounter(1, today.minusDays(2));
    addGeocodeCounter(2, today.minusDays(1));
    addGeocodeCounter(3, today);

    scheduler.purge();

    assertEquals(List.of(today.minusDays(1), today), geocodeCounterDays());

    assertEquals(List.of(today.minusDays(1), today), forecastCounterDays());
    assertEquals(List.of(cutoff, cutoff.plusSeconds(3600)), oldestSaves(2));
    assertEquals(5, savesCount());
    assertEquals(List.of(today.minusDays(1), today), counterDays());

    scheduler.purge();

    assertEquals(5, savesCount());
    assertEquals(List.of(today.minusDays(1), today), counterDays());
  }

  @Test
  void nothingToPurge_deletesNothing() {
    dataService.addPlannerSaves(user, team, 2, NOW.minusSeconds(60));
    addCounter(1, LocalDate.of(2026, 11, 28));

    scheduler.purge();

    assertEquals(2, savesCount());
    assertEquals(List.of(LocalDate.of(2026, 11, 28)), counterDays());
  }

  private void addCounter(long id, LocalDate day) {
    QuarkusTransaction.requiringNew()
        .run(() ->
            em.createNativeStatement(
                    "insert into router_daily_calls (id, user_id, day, calls)"
                        + " values (:id, :userId, :day, 3)")
                .setParameter("id", id)
                .setParameter("userId", user.getId())
                .setParameter("day", day)
                .execute());
  }

  private void addForecastCounter(long id, LocalDate day) {
    QuarkusTransaction.requiringNew()
        .run(() ->
            em.createNativeStatement(
                    "insert into preview_forecast_daily_saves (id, user_id, day, saves)"
                        + " values (:id, :userId, :day, 3)")
                .setParameter("id", id)
                .setParameter("userId", user.getId())
                .setParameter("day", day)
                .execute());
  }

  private void addGeocodeCounter(long id, LocalDate day) {
    QuarkusTransaction.requiringNew()
        .run(() ->
            em.createNativeStatement(
                    "insert into geocode_daily_credits (id, user_id, day, credits)"
                        + " values (:id, :userId, :day, 40)")
                .setParameter("id", id)
                .setParameter("userId", user.getId())
                .setParameter("day", day)
                .execute());
  }

  private List<LocalDate> geocodeCounterDays() {
    return QuarkusTransaction.requiringNew()
        .call(() ->
            em.createQuery("select c.day from GeocodeDailyCredit c order by c.day", LocalDate.class)
                .getResultList());
  }

  private List<LocalDate> forecastCounterDays() {
    return QuarkusTransaction.requiringNew()
        .call(() ->
            em.createQuery(
                    "select s.day from PreviewForecastDailySave s order by s.day", LocalDate.class)
                .getResultList());
  }

  private long savesCount() {
    return QuarkusTransaction.requiringNew()
        .call(() ->
            ((Number)
                    em.createNativeQuery("select count(*) from planner_saves", Object.class)
                        .getSingleResult())
                .longValue());
  }

  private List<Instant> oldestSaves(int limit) {
    return QuarkusTransaction.requiringNew()
        .call(() ->
            em.createQuery("select s.savedAt from PlannerSave s order by s.savedAt", Instant.class)
                .setMaxResults(limit)
                .getResultList());
  }

  private List<LocalDate> counterDays() {
    return QuarkusTransaction.requiringNew()
        .call(() ->
            em.createQuery("select c.day from RouterDailyCall c order by c.day", LocalDate.class)
                .getResultList());
  }
}
