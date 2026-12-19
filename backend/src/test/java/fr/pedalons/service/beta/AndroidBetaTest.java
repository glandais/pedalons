package fr.pedalons.service.beta;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.beta.AndroidBetaSignup;
import fr.pedalons.domain.user.User;
import fr.pedalons.infrastructure.email.EmailService;
import fr.pedalons.repository.beta.AndroidBetaSignupRepository;
import fr.pedalons.service.user.AccountErasureService;
import io.quarkus.mailer.MockMailbox;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.mockito.InjectSpy;
import io.restassured.http.ContentType;
import io.restassured.specification.RequestSpecification;
import jakarta.inject.Inject;
import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

/** The sign-ups to the Android app's closed test, their follow-up and mails (docs/LEDGER_*.md API-299). */
@QuarkusTest
class AndroidBetaTest extends AbstractResourceTest {

  private static final String MINE = "/api/users/me/android-beta";
  private static final String ADMIN = "/api/admin/android-beta-signups";
  private static final String TEAM = "dev@pedalons.fr";
  private static final String CONTACT = "contact@pedalons.fr";

  @Inject AndroidBetaMailer mailer;
  @Inject AndroidBetaSignupRepository repository;
  @Inject AccountErasureService erasureService;
  @Inject MockMailbox mailbox;
  @InjectSpy EmailService emailService;

  private User platformAdmin;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    mailbox.clear();
    platformAdmin = dataService.createPlatformAdminUser("admin@example.com", "Platform Admin");
  }

  private RequestSpecification asAdmin() {
    return given().auth().oauth2(testTokens.site(platformAdmin)).contentType(ContentType.JSON);
  }

  private RequestSpecification asUser1() {
    return given().auth().oauth2(getAccessToken(USER1));
  }

  private AndroidBetaSignup signup() {
    return QuarkusTransaction.requiringNew()
        .call(() -> repository.findByUser(user1.getId()).orElseThrow());
  }

  /** Signs user1 up and returns the sign-up's id. */
  private String signUp() {
    asUser1().when().post(MINE).then().statusCode(200).body("signedUp", equalTo(true));
    return TsidUtils.toString(signup().getId());
  }

  private void tick(String id, boolean added) {
    asAdmin()
        .body("{\"added\":" + added + "}")
        .when()
        .put(ADMIN + "/" + id + "/group")
        .then()
        .statusCode(200);
  }

  private int mailsToUser1() {
    return mailbox.getMailsSentTo(EMAIL1).size();
  }

  private void failNextSends(String template) {
    Mockito.doThrow(new IllegalStateException("relay down"))
        .when(emailService)
        .sendEmail(anyString(), eq(template), anyString(), any(), any());
    Mockito.doThrow(new IllegalStateException("relay down"))
        .when(emailService)
        .sendEmail(anyString(), eq(template), anyString(), any(), any(), any());
  }

  @Test
  void signingUp_isIdempotent_andTellsTheTeamOnce() {
    asUser1().when().get(MINE).then().statusCode(200).body("signedUp", equalTo(false));
    signUp();
    signUp();
    asUser1().when().get(MINE).then().statusCode(200).body("signedUp", equalTo(true));
    assertEquals(1L, QuarkusTransaction.requiringNew().call(() -> repository.count()));

    Instant now = Instant.now().plusSeconds(1);
    mailer.sendDue(now);
    mailer.sendDue(now.plus(Duration.ofDays(1)));

    var mails = mailbox.getMailsSentTo(TEAM);
    assertEquals(1, mails.size());
    assertEquals(CONTACT, mails.getFirst().getFrom());
    assertTrue(mails.getFirst().getText().contains(EMAIL1), mails.getFirst().getText());
    assertEquals(0, mailsToUser1());
  }

  @Test
  void aFailedNotice_isSentAgainAnHourLater() {
    signUp();
    failNextSends(EmailService.ANDROID_BETA_SIGNUP);
    Instant now = Instant.now().plusSeconds(1);
    mailer.sendDue(now);
    Mockito.reset(emailService);

    mailer.sendDue(now.plus(Duration.ofMinutes(59)));
    assertEquals(0, mailbox.getMailsSentTo(TEAM).size());
    mailer.sendDue(now.plus(Duration.ofMinutes(61)));
    assertEquals(1, mailbox.getMailsSentTo(TEAM).size());
  }

  @Test
  void theLinkLeavesAnHourAfterTheTick_once() {
    String id = signUp();
    tick(id, true);
    Instant ticked = signup().getGroupAddedAt();
    assertNotNull(ticked);

    mailer.sendDue(ticked.plus(Duration.ofMinutes(59)));
    assertEquals(0, mailsToUser1());
    asUser1().when().get(MINE).then().statusCode(200).body("linkSent", equalTo(false));
    mailer.sendDue(ticked.plus(Duration.ofMinutes(61)));
    mailer.sendDue(ticked.plus(Duration.ofMinutes(200)));
    assertEquals(1, mailsToUser1());
    String text = mailbox.getMailsSentTo(EMAIL1).getFirst().getText();
    assertTrue(text.contains(AndroidBetaMailer.STORE_URL), text);
    assertTrue(text.contains(AndroidBetaMailer.OPT_IN_URL), text);
    // The apps page now shows the link, and asking again does not take it back.
    asUser1().when().get(MINE).then().statusCode(200).body("linkSent", equalTo(true));
    asUser1().when().post(MINE).then().statusCode(200).body("linkSent", equalTo(true));

    // Unticked then ticked again: the link already left, none is owed.
    tick(id, false);
    tick(id, true);
    assertNull(signup().getLinkDueAt());
    asAdmin()
        .when()
        .get(ADMIN)
        .then()
        .statusCode(200)
        .body("total", equalTo(1))
        .body("items[0].email", equalTo(EMAIL1))
        .body("items[0].groupAddedAt", notNullValue())
        .body("items[0].linkSentAt", notNullValue());
  }

  @Test
  void untickingCancelsTheLink() {
    String id = signUp();
    tick(id, true);
    tick(id, false);

    mailer.sendDue(Instant.now().plus(Duration.ofHours(5)));

    assertEquals(0, mailsToUser1());
  }

  @Test
  void aFailedLink_isOwedAgain() {
    String id = signUp();
    tick(id, true);
    failNextSends(EmailService.ANDROID_BETA_LINK);
    Instant due = signup().getGroupAddedAt().plus(Duration.ofMinutes(61));
    mailer.sendDue(due);
    Mockito.reset(emailService);

    assertNull(signup().getLinkSentAt());
    mailer.sendDue(due.plus(Duration.ofMinutes(61)));
    assertEquals(1, mailsToUser1());
  }

  @Test
  void theAdminSendsTheLinkNow_andAgain_onlyToAMemberOfTheGroup() {
    String id = signUp();
    asAdmin()
        .when()
        .post(ADMIN + "/" + id + "/link")
        .then()
        .statusCode(400)
        .body("code", equalTo("STATUS_INVALID"));

    tick(id, true);
    asAdmin().when().post(ADMIN + "/" + id + "/link").then().statusCode(204);
    asAdmin().when().post(ADMIN + "/" + id + "/link").then().statusCode(204);
    assertEquals(2, mailsToUser1());

    // The automatic one is no longer owed.
    mailer.sendDue(Instant.now().plus(Duration.ofHours(2)));
    assertEquals(2, mailsToUser1());
  }

  @Test
  void onlyThePlatformAdminFollowsUp_andNoApplicationSignsAMemberUp() {
    String id = signUp();
    asUser1().when().get(ADMIN).then().statusCode(403);
    asUser1()
        .contentType(ContentType.JSON)
        .body("{\"added\":true}")
        .when()
        .put(ADMIN + "/" + id + "/group")
        .then()
        .statusCode(403);
    asUser1()
        .contentType(ContentType.JSON)
        .when()
        .post(ADMIN + "/" + id + "/link")
        .then()
        .statusCode(403);
    given()
        .auth()
        .oauth2(testTokens.device(user1, AuthSession.OAUTH_CLIENT_PREFIX + "pdl_x"))
        .when()
        .post(MINE)
        .then()
        .statusCode(403);
    given().when().post(MINE).then().statusCode(401);
    asAdmin().when().post(ADMIN + "/not-a-tsid!/link").then().statusCode(404);
  }

  @Test
  void erasingTheAccountForgetsTheSignUp() {
    signUp();
    erasureService.eraseById(user1.getId());
    assertEquals(0L, QuarkusTransaction.requiringNew().call(() -> repository.count()));
  }
}
