package fr.pedalons.service.notification;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.comment.Comment;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.trip.Trip;
import fr.pedalons.domain.trip.TripStage;
import fr.pedalons.dto.comments.request.CommentRequest;
import fr.pedalons.dto.teams.request.TeamWebhookRequest;
import fr.pedalons.enums.NotificationDeliveryStatus;
import fr.pedalons.enums.Status;
import fr.pedalons.infrastructure.webhook.WebhookHttpClient;
import fr.pedalons.util.NotificationTestData;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.InjectMock;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.net.URI;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InOrder;

/**
 * The team's optional comments webhook (NOTIF-23): its settings, what it relays and what it never
 * does — name the author. The grace delay is 0 under test, so a delivery is due as soon as queued.
 */
@QuarkusTest
class TeamCommentWebhookTest extends AbstractResourceTest {

  private static final String SLACK_URL = "https://hooks.slack.com/services/T0/B0/secretsecret";
  private static final String OTHER_URL = "https://example.org/hook";

  @Inject NotificationDispatchService dispatchService;
  @Inject TeamWebhookDeliveryService webhookDeliveryService;
  @Inject NotificationTestData notifications;
  @Inject EntityManager em;

  @InjectMock WebhookHttpClient webhookHttp;

  private final Instant nextWeek = Instant.now().plus(7, ChronoUnit.DAYS);

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
  }

  @BeforeEach
  void stubHttp() throws Exception {
    when(webhookHttp.post(any(), anyString())).thenReturn(200);
  }

  private void drain() {
    while (dispatchService.dispatchOne()) {
      // fan out everything queued
    }
  }

  private void save(String token, @Nullable String url, String path, int expectedStatus) {
    given()
        .auth()
        .oauth2(getAccessToken(token))
        .contentType("application/json")
        .body(new TeamWebhookRequest(url, "fr", true))
        .when()
        .put("/api/teams/" + team1Slug + "/webhook" + path)
        .then()
        .statusCode(expectedStatus);
  }

  private void saveComments(String url) {
    save(USER1, url, "/comments", 200);
  }

  private String comment(
      String token, String kind, String slug, String text, @Nullable String parent) {
    return given()
        .auth()
        .oauth2(getAccessToken(token))
        .contentType("application/json")
        .body(new CommentRequest(text, parent))
        .when()
        .post("/api/teams/" + team1Slug + "/" + kind + "/" + slug + "/comments")
        .then()
        .statusCode(201)
        .extract()
        .path("id");
  }

  private List<NotificationDeliveryStatus> sendAllAndStatuses() {
    sendAll();
    return notifications.commentWebhookDeliveryStatuses();
  }

  private int sendAll() {
    return webhookDeliveryService.sendDueComments();
  }

  // ---------------------------------------------------------------------------------- settings

  @Test
  void settings_areHiddenAndLimitedToAdministrators() throws Exception {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team1Slug + "/webhook/comments")
        .then()
        .statusCode(200)
        .body("configured", equalTo(false));

    save(USER1, "http://hooks.slack.com/services/x", "/comments", 400);
    save(USER1, "https://localhost/hook", "/comments", 400);
    save(USER1, null, "/comments", 400); // none yet, so a URL is required
    save(USER3, OTHER_URL, "/comments", 403);

    saveComments(SLACK_URL);
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team1Slug + "/webhook/comments")
        .then()
        .statusCode(200)
        .body("configured", equalTo(true))
        .body("kind", equalTo("SLACK"))
        .body("maskedUrl", equalTo("https://hooks.slack.com/…cret"));

    // A language alone keeps the URL.
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(new TeamWebhookRequest(null, "en", false))
        .when()
        .put("/api/teams/" + team1Slug + "/webhook/comments")
        .then()
        .statusCode(200)
        .body("maskedUrl", equalTo("https://hooks.slack.com/…cret"))
        .body("language", equalTo("en"))
        .body("enabled", equalTo(false));

    // The announcements webhook is a different one.
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team1Slug + "/webhook")
        .then()
        .statusCode(200)
        .body("configured", equalTo(false));

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .when()
        .post("/api/teams/" + team1Slug + "/webhook/comments/test")
        .then()
        .statusCode(200)
        .body("success", equalTo(true));
    verify(webhookHttp)
        .post(
            argThat((URI url) -> url.getHost().equals("hooks.slack.com")),
            argThat((String json) -> json.contains("comments webhook connected")));

    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .when()
        .delete("/api/teams/" + team1Slug + "/webhook/comments")
        .then()
        .statusCode(403);
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .delete("/api/teams/" + team1Slug + "/webhook/comments")
        .then()
        .statusCode(204);
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team1Slug + "/webhook/comments")
        .then()
        .body("configured", equalTo(false));
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team1Slug + "/dashboard")
        .then()
        .body("admin.commentWebhook", nullValue());
  }

  // ------------------------------------------------------------------------------------ relay

  @Test
  void rideComment_andReply_areRelayed_withoutTheirAuthor() throws Exception {
    saveComments(OTHER_URL);
    Ride ride = dataService.createRide(team1, user1, "Sortie", "sortie", nextWeek);
    String root = comment(USER3, "rides", ride.getSlug(), "On part à quelle heure ?", null);
    comment(USER2, "rides", ride.getSlug(), "8h30 au parking", root);
    drain();

    assertEquals(2, sendAll());
    assertEquals(
        List.of(NotificationDeliveryStatus.SENT, NotificationDeliveryStatus.SENT),
        notifications.commentWebhookDeliveryStatuses());
    verify(webhookHttp, times(2))
        .post(
            argThat((URI url) -> url.getHost().equals("example.org")),
            argThat((String json) ->
                json.contains("\"type\":\"COMMENT\"")
                    && !json.contains("actorName")
                    && !json.contains("Test User")));
    verify(webhookHttp)
        .post(
            any(),
            argThat((String json) ->
                json.contains("\"text\":\"On part à quelle heure ?\"")
                    && json.contains("\"reply\":false")));
    verify(webhookHttp)
        .post(
            any(),
            argThat((String json) ->
                json.contains("\"text\":\"8h30 au parking\"") && json.contains("\"reply\":true")));
    // The announcements queue is untouched.
    assertTrue(notifications.webhookDeliveryStatuses().isEmpty());
  }

  /** One batch keeps the order of the conversation: a reply never lands above its comment. */
  @Test
  void commentsOfOneBatch_arePostedInTheOrderTheyWereWritten() throws Exception {
    saveComments(OTHER_URL);
    Ride ride = dataService.createRide(team1, user1, "Sortie", "sortie", nextWeek);
    String root = comment(USER3, "rides", ride.getSlug(), "premier", null);
    comment(USER2, "rides", ride.getSlug(), "deuxième", root);
    comment(USER3, "rides", ride.getSlug(), "troisième", root);
    drain();

    assertEquals(3, sendAll());
    InOrder posts = inOrder(webhookHttp);
    for (String text : List.of("premier", "deuxième", "troisième")) {
      posts.verify(webhookHttp).post(any(), argThat((String json) -> json.contains(text)));
    }
  }

  @Test
  void commentByTheRidesOwnAuthor_isRelayed_thoughNobodyIsNotified() throws Exception {
    saveComments(OTHER_URL);
    Ride ride = dataService.createRide(team1, user1, "Sortie", "sortie", nextWeek);
    comment(USER1, "rides", ride.getSlug(), "Je prends des chambres en rab", null);
    drain();
    assertEquals(1, sendAll());
    assertEquals(
        List.of(NotificationDeliveryStatus.SENT), notifications.commentWebhookDeliveryStatuses());
  }

  @Test
  void tripAndStageComments_areRelayed_theStageOpensItsOwnPage() throws Exception {
    saveComments(OTHER_URL);
    Trip trip = dataService.createTrip(team1, user1, "Voyage", nextWeek);
    TripStage stage = dataService.createTripStage(user2, trip, "Etape 1");
    comment(USER3, "trips", trip.getSlug(), "Sur le voyage", null);
    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .contentType("application/json")
        .body(new CommentRequest("Sur l'étape", null))
        .when()
        .post("/api/teams/" + team1Slug + "/stages/" + stage.getSlug() + "/comments")
        .then()
        .statusCode(201);
    drain();

    assertEquals(2, sendAll());
    verify(webhookHttp)
        .post(
            any(),
            argThat((String json) ->
                json.contains("\"text\":\"Sur l'étape\"")
                    && json.contains("\"stage\":{")
                    && json.contains(
                        "/teams/"
                            + team1Slug
                            + "/trips/"
                            + trip.getSlug()
                            + "/stages/"
                            + stage.getSlug())));
    verify(webhookHttp)
        .post(
            any(),
            argThat((String json) ->
                json.contains("\"text\":\"Sur le voyage\"") && !json.contains("\"stage\"")));
  }

  @Test
  void postAndRouteComments_areNotRelayed_andARideBackToDraftIsSkipped() throws Exception {
    saveComments(OTHER_URL);
    var post = dataService.createPost(team1, user1, "Un billet", nextWeek);
    comment(USER3, "posts", post.getSlug(), "Sur un billet", null);
    var route = dataService.createRoute(team1, user1, "Un parcours");
    comment(USER3, "routes", route.getSlug(), "Sur un parcours", null);
    Ride draft = dataService.createRide(team1, user1, "Brouillon", "brouillon", nextWeek);
    comment(USER3, "rides", draft.getSlug(), "Avant le brouillon", null);
    drain();
    // Only the ride's comment was queued; posts and routes are never relayed.
    assertEquals(1, notifications.commentWebhookDeliveryStatuses().size());
    // Back to draft during the grace period: skipped at the send.
    dataService.setTeamEntityStatus(draft, Status.DRAFT);
    assertEquals(List.of(NotificationDeliveryStatus.SKIPPED), sendAllAndStatuses());
    verify(webhookHttp, never()).post(any(), anyString());
  }

  @Test
  void aCommentOnADraftRide_queuesNothing() throws Exception {
    saveComments(OTHER_URL);
    Ride ride = dataService.createRide(team1, user1, "Sortie", "sortie", nextWeek);
    comment(USER3, "rides", ride.getSlug(), "Avant", null);
    dataService.setTeamEntityStatus(ride, Status.DRAFT);
    drain();
    assertTrue(notifications.commentWebhookDeliveryStatuses().isEmpty());
    verify(webhookHttp, never()).post(any(), anyString());
  }

  @Test
  void aStageComment_isSkipped_whenItsTripIsDeletedDuringTheGracePeriod() throws Exception {
    saveComments(OTHER_URL);
    Trip trip = dataService.createTrip(team1, user1, "Voyage", nextWeek);
    TripStage stage = dataService.createTripStage(user2, trip, "Etape 1");
    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .contentType("application/json")
        .body(new CommentRequest("Sur l'étape", null))
        .when()
        .post("/api/teams/" + team1Slug + "/stages/" + stage.getSlug() + "/comments")
        .then()
        .statusCode(201);
    drain();
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .delete("/api/teams/" + team1Slug + "/trips/" + trip.getSlug())
        .then()
        .statusCode(204);

    assertEquals(List.of(NotificationDeliveryStatus.SKIPPED), sendAllAndStatuses());
    verify(webhookHttp, never()).post(any(), anyString());
  }

  @Test
  void aDisabledCommentsWebhook_queuesNothing() throws Exception {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(new TeamWebhookRequest(OTHER_URL, "fr", false))
        .when()
        .put("/api/teams/" + team1Slug + "/webhook/comments")
        .then()
        .statusCode(200);
    Ride ride = dataService.createRide(team1, user1, "Sortie", "sortie", nextWeek);
    comment(USER3, "rides", ride.getSlug(), "Salut", null);
    drain();
    assertTrue(notifications.commentWebhookDeliveryStatuses().isEmpty());
  }

  @Test
  void bothWebhooks_eachGetTheirOwn() throws Exception {
    save(USER1, "https://example.org/announcements", "", 200);
    saveComments("https://example.org/comments");
    Ride ride = dataService.createRide(team1, user1, "Sortie", "sortie", nextWeek);
    comment(USER3, "rides", ride.getSlug(), "Bonjour", null);
    drain();

    // The comment is not news; only the comments webhook has something to post.
    assertTrue(notifications.webhookDeliveryStatuses().isEmpty());
    assertEquals(1, webhookDeliveryService.sendDue() + sendAll());
    verify(webhookHttp)
        .post(
            argThat((URI url) -> url.getPath().equals("/comments")),
            argThat((String json) -> json.contains("\"text\":\"Bonjour\"")));
    verify(webhookHttp, never())
        .post(argThat((URI url) -> url.getPath().equals("/announcements")), anyString());
  }

  // ------------------------------------------------------------- what is checked when it is sent

  @Test
  void aCommentDeleted_hiddenOrEmptied_beforeTheSend_isSkipped() throws Exception {
    saveComments(OTHER_URL);
    Ride ride = dataService.createRide(team1, user1, "Sortie", "sortie", nextWeek);
    String deleted = comment(USER3, "rides", ride.getSlug(), "Supprimé", null);
    String hidden = comment(USER3, "rides", ride.getSlug(), "Masqué", null);
    String emptied = comment(USER3, "rides", ride.getSlug(), "Vidé", null);
    drain();

    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .when()
        .delete("/api/teams/" + team1Slug + "/rides/" + ride.getSlug() + "/comments/" + deleted)
        .then()
        .statusCode(204);
    QuarkusTransaction.requiringNew()
        .run(() -> {
          em.createNativeQuery("update comments set moderation_hidden_at = now() where id = :id")
              .setParameter("id", fr.pedalons.common.TsidUtils.toLong(hidden))
              .executeUpdate();
          em.createNativeQuery("update comments set content = '' where id = :id")
              .setParameter("id", fr.pedalons.common.TsidUtils.toLong(emptied))
              .executeUpdate();
        });

    assertEquals(3, sendAll());
    assertEquals(
        List.of(
            NotificationDeliveryStatus.SKIPPED,
            NotificationDeliveryStatus.SKIPPED,
            NotificationDeliveryStatus.SKIPPED),
        notifications.commentWebhookDeliveryStatuses());
    verify(webhookHttp, never()).post(any(), anyString());
  }

  @Test
  void aDeliveryWhoseEventIsOlderThanADay_isSkipped() throws Exception {
    saveComments(OTHER_URL);
    Ride ride = dataService.createRide(team1, user1, "Sortie", "sortie", nextWeek);
    comment(USER3, "rides", ride.getSlug(), "Hier", null);
    drain();
    notifications.ageCommentWebhookEvents(Duration.ofHours(25));

    assertEquals(1, sendAll());
    assertEquals(
        List.of(NotificationDeliveryStatus.SKIPPED),
        notifications.commentWebhookDeliveryStatuses());
    verify(webhookHttp, never()).post(any(), anyString());
  }

  @Test
  void aCommentOfAnotherTeam_isNeverPosted() throws Exception {
    saveComments(OTHER_URL);
    Ride ride = dataService.createRide(team1, user1, "Sortie", "sortie", nextWeek);
    comment(USER3, "rides", ride.getSlug(), "Là", null);
    drain();
    // Point the first queued delivery at a comment of a ride of another team.
    Ride elsewhere = dataService.createRide(team2, user1, "Ailleurs", "ailleurs", nextWeek);
    Comment foreign = dataService.createComment(user3, elsewhere, "Secret de l'autre équipe");
    QuarkusTransaction.requiringNew()
        .run(() ->
            em.createNativeQuery("update team_comment_webhook_deliveries set comment_id = :id")
                .setParameter("id", foreign.getId())
                .executeUpdate());

    assertEquals(1, sendAll());
    assertEquals(
        List.of(NotificationDeliveryStatus.SKIPPED),
        notifications.commentWebhookDeliveryStatuses());
    verify(webhookHttp, never()).post(any(), anyString());
  }

  @Test
  void aCommentOfADeactivatedDomain_isNotPosted() throws Exception {
    saveComments(OTHER_URL);
    Ride ride = dataService.createRide(team1, user1, "Sortie", "sortie", nextWeek);
    comment(USER3, "rides", ride.getSlug(), "Là", null);
    drain();
    dataService.setDomainActive(domain, false);

    assertEquals(1, sendAll());
    assertEquals(
        List.of(NotificationDeliveryStatus.SKIPPED),
        notifications.commentWebhookDeliveryStatuses());
    verify(webhookHttp, never()).post(any(), anyString());
  }
}
