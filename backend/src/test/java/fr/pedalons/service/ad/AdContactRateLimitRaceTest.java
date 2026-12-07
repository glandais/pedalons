package fr.pedalons.service.ad;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.common.exception.PedalonsException;
import fr.pedalons.domain.ad.Ad;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.ads.request.AdContactRequest;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.enums.AdType;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.enums.Visibility;
import fr.pedalons.repository.ad.AdContactRepository;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import io.quarkus.arc.Arc;
import io.quarkus.arc.ManagedContext;
import io.quarkus.mailer.MockMailbox;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusMock;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.transaction.UserTransaction;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

/**
 * The messages one member sends about ads are counted one after the other (docs/LEDGER_*.md
 * SEC-49): counting then inserting without the sender's lock, two requests in flight together would
 * each miss the other's uncommitted row and both pass. Same staging as {@code
 * OtpRequestRateLimitRaceTest}: A's request joins a transaction the test holds open, B runs
 * meanwhile, then A commits.
 */
@QuarkusTest
class AdContactRateLimitRaceTest extends AbstractBaseTest {

  private static final int LIMIT = 10;

  @Inject AdService adService;
  @Inject AdContactRepository adContactRepository;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject DomainResolver domainResolver;
  @Inject PedalonsQueryContext queryContext;
  @Inject UserTransaction userTransaction;
  @Inject MockMailbox mailbox;

  private Domain domain;
  private Team team;
  private User author;
  private User sender;
  private User otherSender;
  private Ad ad;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    mailbox.clear();
    domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    author = dataService.createVerifiedUser("ad-author@example.com", "Author");
    team = dataService.createTeam(author, "Test Team", "test-team", Visibility.PUBLIC);
    sender = dataService.createVerifiedUser("ad-sender@example.com", "Sender");
    dataService.addUserToTeam(sender, team, TeamRole.MEMBER);
    otherSender = dataService.createVerifiedUser("ad-other@example.com", "Other");
    dataService.addUserToTeam(otherSender, team, TeamRole.MEMBER);
    ad = dataService.createAd(team, author, "Vélo de route", AdType.SALE);
  }

  /** One message left in the window: two concurrent ones must not both pass. */
  @Test
  void concurrentMessages_doNotExceedTheSenderLimit() throws Exception {
    for (int i = 1; i < LIMIT; i++) {
      inRequest(sender, this::contact);
    }
    assertEquals(LIMIT - 1, contactsOf(sender), "setup: messages sent sequentially");

    CompletableFuture<ErrorCode> b = whileAMessageIsUncommitted(sender);

    assertEquals(ErrorCode.AD_CONTACT_RATE_LIMITED, b.get(30, TimeUnit.SECONDS));
    assertEquals(LIMIT, contactsOf(sender));
    assertEquals(LIMIT, mailbox.getMailsSentTo(author.getEmail()).size());
  }

  /** The lock is the sender's own: another member writing about the same ad does not wait. */
  @Test
  void anotherSender_isNotHeldBack() throws Exception {
    CompletableFuture<ErrorCode> b = whileAMessageIsUncommitted(otherSender);

    assertNull(b.get(30, TimeUnit.SECONDS));
    assertEquals(1, contactsOf(otherSender));
  }

  /**
   * The mail leaves once the record is committed, never under the sender's lock, and a mail that
   * does not leave takes its record back: the attempt does not count.
   */
  @Test
  void aFailedDelivery_happensOutsideTheTransactionAndDoesNotCount() {
    AtomicReference<Boolean> inTransaction = new AtomicReference<>();
    AtomicReference<Long> recordedAtSend = new AtomicReference<>();
    AdContactEmailService failing = Mockito.mock(AdContactEmailService.class);
    doAnswer(
            call -> {
              inTransaction.set(QuarkusTransaction.isActive());
              recordedAtSend.set(contactsOf(sender));
              throw new IllegalStateException("relay down");
            })
        .when(failing)
        .sendContactMessage(any(), any(), any(), any());
    QuarkusMock.installMockForType(failing, AdContactEmailService.class);

    AtomicReference<ErrorCode> refusal = new AtomicReference<>();
    inRequest(sender, () -> refusal.set(contactRefusal()));

    assertEquals(ErrorCode.AD_CONTACT_DELIVERY_FAILED, refusal.get());
    assertEquals(false, inTransaction.get());
    assertEquals(1L, recordedAtSend.get());
    assertEquals(0, contactsOf(sender));
  }

  /**
   * Sends a message as {@code second} while one from {@link #sender} is flushed but not committed,
   * then commits the latter. {@code second} must wait if, and only if, it is the same account.
   *
   * @return the error code that refused the second message, null if it went through
   */
  private CompletableFuture<ErrorCode> whileAMessageIsUncommitted(User second) throws Exception {
    CountDownLatch aRecordedUncommitted = new CountDownLatch(1);
    CountDownLatch releaseA = new CountDownLatch(1);

    CompletableFuture<Void> a =
        CompletableFuture.runAsync(() ->
            inRequest(
                sender,
                () -> {
                  try {
                    userTransaction.begin();
                    try {
                      // contactAuthor joins this transaction (QuarkusTransaction.joiningExisting).
                      contact();
                      adContactRepository.flush(); // the insert reaches the database
                      aRecordedUncommitted.countDown();
                      assertTrue(releaseA.await(30, TimeUnit.SECONDS));
                      userTransaction.commit();
                    } catch (Throwable t) {
                      userTransaction.rollback();
                      throw t;
                    }
                  } catch (Throwable t) {
                    throw new RuntimeException(t);
                  } finally {
                    aRecordedUncommitted.countDown();
                  }
                }));

    assertTrue(aRecordedUncommitted.await(30, TimeUnit.SECONDS), "A's message did not run");
    if (a.isDone()) {
      a.get(); // surfaces A's own failure before the race is staged
    }

    CompletableFuture<ErrorCode> b =
        CompletableFuture.supplyAsync(() -> {
          AtomicReference<ErrorCode> refusal = new AtomicReference<>();
          inRequest(second, () -> refusal.set(contactRefusal()));
          return refusal.get();
        });
    boolean waited = false;
    try {
      b.get(3, TimeUnit.SECONDS);
    } catch (TimeoutException whileAHoldsTheLock) {
      waited = true;
    } finally {
      releaseA.countDown();
    }
    a.get(30, TimeUnit.SECONDS);
    assertEquals(second == sender, waited, "only the same sender waits");
    return b;
  }

  private void contact() {
    adService.contactAuthor(
        team.getSlug(), ad.getSlug(), new AdContactRequest("Bonjour, toujours disponible ?"));
  }

  private ErrorCode contactRefusal() {
    try {
      contact();
      return null;
    } catch (PedalonsException e) {
      return e.getErrorCode();
    }
  }

  /** Read in a transaction of its own: what is committed, whatever the caller's session holds. */
  private long contactsOf(User user) {
    return QuarkusTransaction.requiringNew()
        .call(() -> adContactRepository.count("createdBy.id", user.getId()));
  }

  /** Runs {@code body} in a request context of its own, as {@code user}. */
  private void inRequest(User user, Runnable body) {
    ManagedContext requestContext = Arc.container().requestContext();
    var outer = requestContext.getStateIfActive();
    requestContext.activate();
    try {
      domainResolver.setDomainForTest(domain);
      queryContext.setUserForTest(user);
      body.run();
    } finally {
      requestContext.terminate();
      if (outer != null) {
        requestContext.activate(outer);
      }
    }
  }
}
