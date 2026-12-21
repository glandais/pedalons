package fr.pedalons.service.limits;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.domain.user.User;
import fr.pedalons.repository.limits.GeocodeDailyCreditRepository;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * The daily geocoder credits are one atomic upsert (docs/LEDGER_*.md API-313): concurrent draws —
 * on any backend — never pass the cap, whether the row exists yet or not.
 */
@QuarkusTest
class GeocodeDailyCreditRaceTest extends AbstractBaseTest {

  private static final LocalDate DAY = LocalDate.of(2026, 12, 21);

  @Inject GeocodeDailyCreditRepository repository;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject DomainResolver domainResolver;
  @Inject EntityManager em;

  private User user;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    domainResolver.setDomainForTest(dataService.getOrCreateDefaultDomain());
    user = dataService.createUser("geocoder@example.com", "Geocoder");
  }

  @Test
  void concurrentAdmits_neverPassTheCap() throws Exception {
    int cap = 100;
    int cost = 20;
    int threads = 16;
    ExecutorService pool = Executors.newFixedThreadPool(threads);
    CountDownLatch start = new CountDownLatch(1);
    List<Future<Boolean>> results = new ArrayList<>();
    for (int i = 0; i < threads; i++) {
      results.add(
          pool.submit(() -> {
            start.await();
            return QuarkusTransaction.requiringNew()
                .call(() -> repository.admit(user.getId(), DAY, cost, cap));
          }));
    }
    start.countDown();
    int admitted = 0;
    for (Future<Boolean> result : results) {
      if (result.get(30, TimeUnit.SECONDS)) {
        admitted++;
      }
    }
    pool.shutdown();

    assertEquals(cap / cost, admitted);
    assertEquals(cap, credits());
  }

  @Test
  void aDrawThatWouldPassTheCap_isRefused_andAFittingOneStillAdmitted() {
    assertTrue(admit(20, 25));
    assertFalse(admit(20, 25));
    assertTrue(admit(1, 25));
    assertEquals(21, credits());
    assertFalse(admit(30, 25));
  }

  private boolean admit(int cost, int cap) {
    return QuarkusTransaction.requiringNew()
        .call(() -> repository.admit(user.getId(), DAY, cost, cap));
  }

  private int credits() {
    return QuarkusTransaction.requiringNew()
        .call(() ->
            em.createQuery("select c.credits from GeocodeDailyCredit c", Integer.class)
                .getSingleResult());
  }
}
