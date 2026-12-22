package fr.pedalons.service.user;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.user.User;
import fr.pedalons.domain.user.UserExport;
import fr.pedalons.enums.UserExportEmailStatus;
import fr.pedalons.enums.UserExportStatus;
import fr.pedalons.infrastructure.storage.StorageService;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import io.quarkus.test.InjectMock;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * An "export ready" mail the relay keeps refusing (docs/LEDGER_*.md API-330): it was sent again at
 * every scheduler tick, forever, and each attempt pushed {@code expiresAt} back, so the archive of
 * personal data never expired. Attempts now space out, stop a day after the build, and the archive
 * goes after its retention period even if no mail ever left.
 *
 * <p>Time passes by moving the row into the past ({@code ageReadyUserExport}), never by sleeping.
 */
@QuarkusTest
class UserExportEmailRetryLimitTest extends AbstractBaseTest {

  /** More than a test takes between two reads of the clock. */
  private static final Duration SLACK = Duration.ofSeconds(30);

  @Inject UserExportService userExportService;
  @Inject StorageService storageService;
  @Inject PedalonsQueryContext context;
  @Inject DomainResolver domainResolver;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;

  @InjectMock UserExportEmailService exportEmailService;

  private Domain domain;
  private User user;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    user = dataService.createUser(domain, "owner@example.com", "Owner");
    context.setUserForTest(user);
  }

  /** An archive just built, whose first mail the relay refused. */
  private long exportWithARefusedMail() {
    doThrow(new RuntimeException("550 mailbox unavailable"))
        .when(exportEmailService)
        .sendExportReady(any(), anyString(), any(Instant.class), anyLong());
    long id = dataService.createUserExport(domain, user).getId();
    userExportService.processOnePendingExport();
    return id;
  }

  private void assertSends(int expected) {
    verify(exportEmailService, times(expected))
        .sendExportReady(any(), anyString(), any(Instant.class), anyLong());
  }

  private Duration waitBeforeNextAttempt(long id) {
    Instant next = dataService.reloadUserExport(id).getEmailNextAttemptAt();
    assertNotNull(next, "a failed send must say when to retry");
    return Duration.between(Instant.now(), next);
  }

  private void ageThenRetry(long id, Duration age) {
    dataService.ageReadyUserExport(id, age);
    userExportService.retryPendingEmails();
  }

  @Test
  void aRefusedMail_isNotSentAgainAtTheNextTick() {
    exportWithARefusedMail();
    assertSends(1);

    userExportService.retryPendingEmails();

    assertSends(1);
  }

  @Test
  void theWaitDoublesWithEachRefusal() {
    long id = exportWithARefusedMail();

    for (int minutes : new int[] {1, 2, 4, 8, 16}) {
      Duration wait = waitBeforeNextAttempt(id);
      Duration expected = Duration.ofMinutes(minutes);
      assertTrue(
          wait.compareTo(expected) <= 0 && wait.compareTo(expected.minus(SLACK)) > 0,
          "expected about " + expected + ", got " + wait);
      if (minutes < 16) {
        ageThenRetry(id, expected);
      }
    }
    assertSends(5);

    // A wait longer than the 10 min grace period holds: that one is for a send that said nothing.
    ageThenRetry(id, Duration.ofMinutes(12));
    assertSends(5);
  }

  @Test
  void aRelayDownForGood_isAskedTwelveTimesAtMost() {
    long id = exportWithARefusedMail();

    for (int i = 0; i < 20; i++) {
      Duration wait = waitBeforeNextAttempt(id);
      ageThenRetry(id, wait.isNegative() ? Duration.ZERO : wait.plusSeconds(1));
    }

    assertSends(12);
    UserExport after = dataService.reloadUserExport(id);
    assertEquals(12, after.getEmailAttempts());
    assertEquals(UserExportStatus.READY, after.getStatus());
  }

  @Test
  void aDayAfterTheBuild_nothingIsSentNorRenewed() {
    long id = exportWithARefusedMail();
    dataService.ageReadyUserExport(id, Duration.ofHours(25));
    Instant expiresAt = dataService.reloadUserExport(id).getExpiresAt();

    userExportService.retryPendingEmails();

    assertSends(1);
    assertEquals(expiresAt, dataService.reloadUserExport(id).getExpiresAt());
  }

  @Test
  void anArchiveWhoseMailNeverLeft_isPurgedSevenDaysAfterItsBuild() {
    long id = exportWithARefusedMail();
    ageThenRetry(id, Duration.ofHours(23));
    assertSends(2);
    String storageKey = dataService.reloadUserExport(id).getStorageKey();

    dataService.ageReadyUserExport(id, Duration.ofDays(6));
    assertEquals(0, userExportService.purgeExpired(), "built less than seven days ago");

    dataService.ageReadyUserExport(id, Duration.ofHours(2));
    assertTrue(
        dataService.reloadUserExport(id).getExpiresAt().isAfter(Instant.now()),
        "the late attempt renewed the link: its expiry alone would keep the archive");
    assertEquals(1, userExportService.purgeExpired());

    UserExport purged = dataService.reloadUserExport(id);
    assertEquals(UserExportStatus.EXPIRED, purged.getStatus());
    assertNull(purged.getStorageKey());
    assertNull(purged.getDownloadTokenHash());
    assertFalse(storageService.exists(storageKey));
  }

  @Test
  void anArchiveWhoseMailLeftLate_isKeptUntilTheDateTheMailAnnounced() {
    long id = exportWithARefusedMail();
    reset(exportEmailService); // the relay accepts again
    ageThenRetry(id, Duration.ofHours(23));
    assertNotNull(dataService.reloadUserExport(id).getEmailSentAt());

    dataService.ageReadyUserExport(id, Duration.ofDays(6).plusHours(2));

    assertEquals(0, userExportService.purgeExpired());
    UserExport kept = dataService.reloadUserExport(id);
    assertEquals(UserExportStatus.READY, kept.getStatus());
    assertTrue(storageService.exists(kept.getStorageKey()));
  }

  /** What the profile is told about the mail (docs/LEDGER_*.md WEB-399). */
  private UserExportEmailStatus emailStatus(long id) {
    return userExportService.getExport(TsidUtils.toString(id)).emailStatus();
  }

  @Test
  void aMailStillToBeRetried_isPending_thenSentOnceTheRelayAccepts() {
    long id = exportWithARefusedMail();
    assertEquals(UserExportEmailStatus.PENDING, emailStatus(id));

    reset(exportEmailService); // the relay accepts again
    ageThenRetry(id, Duration.ofMinutes(2));

    assertEquals(UserExportEmailStatus.SENT, emailStatus(id));
  }

  @Test
  void aMailNotSentADayAfterTheBuild_isAbandoned() {
    long id = exportWithARefusedMail();
    dataService.ageReadyUserExport(id, Duration.ofHours(25));

    assertEquals(UserExportEmailStatus.ABANDONED, emailStatus(id));
  }

  @Test
  void aMailWhoseNextAttemptFallsAfterTheDeadline_isAbandonedAtOnce() {
    long id = exportWithARefusedMail();
    // Twenty seconds short of the day: the retry, one minute after the refusal, is beyond it.
    dataService.ageReadyUserExport(id, Duration.ofHours(24).minusSeconds(20));

    assertEquals(UserExportEmailStatus.PENDING, emailStatus(id), "a retry is still due inside");

    UserExport export = dataService.reloadUserExport(id);
    export.setEmailNextAttemptAt(Instant.now().plus(Duration.ofMinutes(1)));
    dataService.updateUserExport(export);

    assertEquals(UserExportEmailStatus.ABANDONED, emailStatus(id));
  }

  @Test
  void anExportNotReady_saysNothingOfItsMail() {
    long id = dataService.createUserExport(domain, user).getId();

    assertNull(emailStatus(id));
  }

  /** A worker killed mid-send records no failure: the grace period of API-96 still catches it. */
  @Test
  void aSendThatNeverSaidAnything_isTakenOverAfterTheGracePeriod() {
    long id = dataService.createUserExport(domain, user).getId();
    assertTrue(userExportService.claimNextPending().isPresent());
    userExportService.markReady(
        id, "exports/limit-test/" + id + ".zip", 1, "hash", Instant.now().plus(Duration.ofDays(7)));

    userExportService.retryPendingEmails();
    assertSends(0);

    ageThenRetry(id, Duration.ofMinutes(11));
    assertSends(1);
    UserExport after = dataService.reloadUserExport(id);
    assertNotNull(after.getEmailSentAt());
    assertEquals(2, after.getEmailAttempts());
  }
}
