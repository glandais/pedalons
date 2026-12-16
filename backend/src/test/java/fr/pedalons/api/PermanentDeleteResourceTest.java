package fr.pedalons.api;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.ad.Ad;
import fr.pedalons.domain.ad.AdContact;
import fr.pedalons.domain.asset.Asset;
import fr.pedalons.domain.comment.Comment;
import fr.pedalons.domain.common.TeamEntity;
import fr.pedalons.domain.notification.Notification;
import fr.pedalons.domain.notification.NotificationDelivery;
import fr.pedalons.domain.notification.NotificationEventEntry;
import fr.pedalons.domain.notification.TeamCommentWebhook;
import fr.pedalons.domain.notification.TeamCommentWebhookDelivery;
import fr.pedalons.domain.notification.TeamWebhook;
import fr.pedalons.domain.notification.TeamWebhookDelivery;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.post.Post;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.ride.RideParticipation;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.tag.Tag;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.team.TeamPage;
import fr.pedalons.domain.trip.Trip;
import fr.pedalons.domain.trip.TripStage;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.AdType;
import fr.pedalons.enums.AssetType;
import fr.pedalons.enums.GpsServiceType;
import fr.pedalons.enums.NotificationChannel;
import fr.pedalons.enums.NotificationEventStatus;
import fr.pedalons.enums.NotificationSubjectType;
import fr.pedalons.enums.NotificationType;
import fr.pedalons.enums.ReportReason;
import fr.pedalons.enums.ReportTargetType;
import fr.pedalons.enums.TagTarget;
import fr.pedalons.enums.Visibility;
import fr.pedalons.infrastructure.storage.StorageService;
import fr.pedalons.service.change.ChangeNature;
import fr.pedalons.service.change.ChangeType;
import fr.pedalons.service.change.ContentChanges;
import fr.pedalons.util.GpsSyncTestData;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.mockito.InjectSpy;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicLong;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;

/**
 * « Supprimer définitivement » a post, ride, trip, route, ad or team page, through REST: the same
 * rights as restoring it, only from the trash, everything that hangs off the row erased, what
 * belongs to its neighbours left alone, and a route still in use refused with where.
 */
@io.quarkus.test.junit.QuarkusTest
class PermanentDeleteResourceTest extends AbstractResourceTest {

  private static final AtomicLong SEQ = new AtomicLong();

  @Inject EntityManager em;
  @InjectSpy ContentChanges contentChanges;
  @Inject StorageService storageService;
  @Inject ObjectMapper objectMapper;
  @Inject GpsSyncTestData gpsData;

  @BeforeEach
  public void setUp() {
    super.setUp();
  }

  // ------------------------------------------------------------------ helpers

  private long count(String sql, Long id) {
    return QuarkusTransaction.requiringNew()
        .call(() ->
            ((Number)
                    em.createNativeQuery(sql, Object.class)
                        .setParameter("id", id)
                        .getSingleResult())
                .longValue());
  }

  private long entityRows(Long id) {
    return count("select count(*) from team_entities where id = :id", id);
  }

  /** The API path of a kind: ads are « classifieds ». */
  private static String path(String kind) {
    return kind.equals("ads") ? "classifieds" : kind;
  }

  private void softDelete(String kind, String slug) {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .delete("/api/teams/" + team1Slug + "/" + path(kind) + "/" + slug)
        .then()
        .statusCode(204);
  }

  private ValidatableResponse purge(@Nullable String user, String kind, String slug) {
    var spec = given();
    if (user != null) {
      spec = spec.auth().oauth2(getAccessToken(user));
    }
    return spec.delete("/api/teams/" + team1Slug + "/" + path(kind) + "/" + slug + "/permanent")
        .then();
  }

  private int undelete(@Nullable String user, String kind, String slug) {
    var spec = given();
    if (user != null) {
      spec = spec.auth().oauth2(getAccessToken(user));
    }
    return spec.contentType(io.restassured.http.ContentType.JSON)
        .post("/api/teams/" + team1Slug + "/" + path(kind) + "/" + slug + "/undelete")
        .then()
        .extract()
        .statusCode();
  }

  /** One thing that must be gone after the purge, or still there for a neighbour. */
  private record Row(String sql, Long id) {}

  /** Everything built around one entity by {@link #populate}. */
  private record Pop(
      TeamEntity entity, List<Row> rows, List<String> storageKeys, List<Long> eventIds) {}

  private String storageKey(Team team, Asset asset) {
    String idString = TsidUtils.toString(asset.getFileId());
    return "assets/"
        + TsidUtils.toString(team.getId())
        + "/"
        + idString.substring(0, 4)
        + "/"
        + idString;
  }

  /** An event of the team, its inbox row for user3 and its in-app delivery. Returns the event id. */
  private Long seedEvent(
      NotificationType type,
      @Nullable NotificationSubjectType subjectType,
      @Nullable String subjectSlug,
      Map<String, Object> payload) {
    return QuarkusTransaction.requiringNew()
        .call(() -> {
          Instant now = Instant.now();
          NotificationEventEntry event = new NotificationEventEntry();
          event.setDomainId(team1.getDomain().getId());
          event.setType(type);
          event.setStatus(NotificationEventStatus.DONE);
          event.setDedupKey("purge-test:" + SEQ.incrementAndGet() + ":" + System.nanoTime());
          event.setPayload(objectMapper.valueToTree(payload));
          event.setTeamId(team1.getId());
          event.setCreatedAt(now);
          event.setNextAttemptAt(now);
          event.setProcessedAt(now);
          event.setTeamSlug(team1.getSlug());
          event.setTeamName(team1.getName());
          event.setSubjectType(subjectType);
          event.setSubjectSlug(subjectSlug);
          event.setBaseUrl("http://localhost:5173");
          event.setSiteName("Pedalons");
          em.persist(event);
          Notification notification = new Notification(event, user3, now);
          em.persist(notification);
          em.persist(new NotificationDelivery(notification, NotificationChannel.IN_APP, now));
          em.flush();
          return event.getId();
        });
  }

  private void addEventRows(List<Row> rows, Long eventId) {
    rows.add(new Row("select count(*) from notification_events where id = :id", eventId));
    rows.add(new Row("select count(*) from notifications where event_id = :id", eventId));
    rows.add(
        new Row(
            "select count(*) from notification_deliveries d join notifications n"
                + " on n.id = d.notification_id where n.event_id = :id",
            eventId));
  }

  /**
   * A comment with a reply, a deleted comment, a stored image, a tag, an old slug, an open report
   * and the notification events that point at the entity: through its payload key, through its
   * subject slug (current and old), through a deleted comment and through its report.
   */
  private Pop populate(
      TeamEntity entity,
      @Nullable NotificationSubjectType subjectType,
      @Nullable String payloadKey,
      @Nullable ReportTargetType reportType,
      int entityType) {
    Long id = entity.getId();
    String slug = entity.getSlug();
    List<Row> rows = new ArrayList<>();
    List<Long> eventIds = new ArrayList<>();
    rows.add(new Row("select count(*) from team_entities where id = :id", id));

    Comment top = dataService.createComment(user3, entity, "Top");
    Comment reply = dataService.createReply(user4, entity, top, "Reply");
    Comment gone = dataService.createComment(user3, entity, "Deleted before");
    Long goneId = gone.getId();
    dataService.deleteComment(gone);
    rows.add(new Row("select count(*) from comments where id = :id", top.getId()));
    rows.add(new Row("select count(*) from comments where id = :id", reply.getId()));

    Asset asset = dataService.attachAsset(entity, user1, AssetType.IMAGE, "pic-" + id + ".png");
    rows.add(new Row("select count(*) from assets where id = :id", asset.getId()));
    String key = storageKey(team1, asset);
    assertTrue(storageService.exists(key));

    if (reportType != null) {
      Tag tag =
          dataService.createTag(team1, user1, TagTarget.of(entity), "tag-" + SEQ.incrementAndGet());
      dataService.tagContent(entity, tag);
      rows.add(new Row("select count(*) from team_entity_tags where team_entity_id = :id", id));
      dataService.createReport(team1, user3, reportType, id, user1, ReportReason.OTHER);
    }

    dataService.createTeamEntitySlugRedirect("old-" + slug, team1, entityType, id);
    rows.add(new Row("select count(*) from team_entity_slug_redirects where entity_id = :id", id));

    if (payloadKey != null) {
      eventIds.add(
          seedEvent(NotificationType.POST_PUBLISHED, subjectType, slug, Map.of(payloadKey, id)));
    }
    if (subjectType != null) {
      eventIds.add(seedEvent(NotificationType.POST_PUBLISHED, subjectType, slug, Map.of()));
      eventIds.add(
          seedEvent(NotificationType.POST_PUBLISHED, subjectType, "old-" + slug, Map.of()));
      eventIds.add(
          seedEvent(
              NotificationType.COMMENT_ON_MY_PUBLICATION,
              subjectType,
              slug,
              Map.of("commentId", goneId)));
    }
    if (reportType != null) {
      eventIds.add(
          seedEvent(
              NotificationType.CONTENT_REPORTED,
              NotificationSubjectType.REPORT,
              team1.getSlug(),
              Map.of("reportId", 1L, "targetId", id)));
    }
    eventIds.forEach(e -> addEventRows(rows, e));
    return new Pop(entity, rows, List.of(key), eventIds);
  }

  private void assertGone(Pop pop) {
    for (Row row : pop.rows()) {
      assertEquals(0, count(row.sql(), row.id()), row.sql() + " " + row.id());
    }
    pop.storageKeys().forEach(k -> assertFalse(storageService.exists(k), k));
  }

  private void assertIntact(Pop pop) {
    for (Row row : pop.rows()) {
      assertTrue(count(row.sql(), row.id()) >= 1, row.sql() + " " + row.id());
    }
    pop.storageKeys().forEach(k -> assertTrue(storageService.exists(k), k));
  }

  private long reportsOf(Long targetId, String status) {
    return count(
        "select count(*) from content_reports where target_id = :id and status = '" + status + "'",
        targetId);
  }

  private Post newPost(String name) {
    return dataService.createPost(team1, user1, name, Instant.now());
  }

  private Ride newRide(String slug) {
    return dataService.createRide(team1, user1, slug, slug, Instant.now());
  }

  // ------------------------------------------------------------------ happy paths, populated

  @Test
  void post_isErasedWithEverythingAroundIt_andNeighboursStay() {
    Post post = newPost("Post purge");
    Post control = newPost("Post control");
    Pop pop = populate(post, NotificationSubjectType.POST, "postId", ReportTargetType.POST, 3);
    Pop other = populate(control, NotificationSubjectType.POST, "postId", ReportTargetType.POST, 3);
    softDelete("posts", post.getSlug());

    purge(USER1, "posts", post.getSlug()).statusCode(204);

    assertGone(pop);
    assertIntact(other);
    assertEquals(1, reportsOf(post.getId(), "REMOVED"));
    assertEquals(1, reportsOf(control.getId(), "OPEN"));
    // A second call: nothing left to erase.
    purge(USER1, "posts", post.getSlug()).statusCode(404);
  }

  @Test
  void ride_isErasedWithGroupsParticipationsAndTheEventsOfWhoLeft() {
    Ride ride = newRide("ride-purge");
    Ride control = newRide("ride-control");
    Pop pop = populate(ride, NotificationSubjectType.RIDE, "rideId", ReportTargetType.RIDE, 1);
    Pop other = populate(control, NotificationSubjectType.RIDE, "rideId", ReportTargetType.RIDE, 1);

    RideGroup group = dataService.createRideGroup(user1, ride, "G1");
    RideParticipation stays = dataService.createParticipation(group, user3);
    RideParticipation left = dataService.createParticipation(group, user4);
    Long leftId = left.getId();
    dataService.deleteParticipation(left);
    // RIDE_JOINED of the participant who left: no participation row points at it any more.
    Long joinedAndLeft =
        seedEvent(
            NotificationType.RIDE_JOINED,
            NotificationSubjectType.RIDE,
            ride.getSlug(),
            Map.of("participationId", leftId));
    Long joinedAndStays =
        seedEvent(
            NotificationType.RIDE_JOINED,
            NotificationSubjectType.RIDE,
            ride.getSlug(),
            Map.of("participationId", stays.getId()));
    addEventRows(pop.rows(), joinedAndLeft);
    addEventRows(pop.rows(), joinedAndStays);
    pop.rows().add(new Row("select count(*) from ride_groups where id = :id", group.getId()));
    pop.rows()
        .add(new Row("select count(*) from ride_participations where id = :id", stays.getId()));

    RideGroup otherGroup = dataService.createRideGroup(user1, control, "G1");
    RideParticipation otherPart = dataService.createParticipation(otherGroup, user3);
    other
        .rows()
        .add(new Row("select count(*) from ride_groups where id = :id", otherGroup.getId()));
    other
        .rows()
        .add(new Row("select count(*) from ride_participations where id = :id", otherPart.getId()));

    // A webhook delivery of an event of the ride.
    Long ownEvent = pop.eventIds().get(0);
    QuarkusTransaction.requiringNew()
        .run(() -> {
          TeamWebhook hook =
              new TeamWebhook(
                  em.getReference(Team.class, team1.getId()), "https://example.org/h", "fr", true);
          em.persist(hook);
          em.persist(
              new TeamWebhookDelivery(
                  em.getReference(NotificationEventEntry.class, ownEvent), hook, Instant.now()));
          // And of the team's comments webhook (NOTIF-23).
          TeamCommentWebhook commentHook =
              new TeamCommentWebhook(
                  em.getReference(Team.class, team1.getId()), "https://example.org/c", "fr", true);
          em.persist(commentHook);
          em.persist(
              new TeamCommentWebhookDelivery(
                  em.getReference(NotificationEventEntry.class, ownEvent),
                  commentHook,
                  1L,
                  Instant.now(),
                  Instant.now()));
        });
    pop.rows()
        .add(
            new Row("select count(*) from team_webhook_deliveries where event_id = :id", ownEvent));
    pop.rows()
        .add(
            new Row(
                "select count(*) from team_comment_webhook_deliveries where event_id = :id",
                ownEvent));

    softDelete("rides", ride.getSlug());
    purge(USER1, "rides", ride.getSlug()).statusCode(204);

    // The trash of another organizer drops the line (docs/LEDGER_*.md API-260)
    // Once by the soft delete, once by the purge
    verify(contentChanges, times(2)).emit(ChangeType.RIDE, ride.getId(), ChangeNature.DELETED);
    assertGone(pop);
    assertIntact(other);
  }

  @Test
  void ride_oldSlugNowHeldByAnotherRide_keepsItsNotifications() {
    Ride ride = newRide("ride-erased");
    Ride holder = newRide("ride-holder");
    // The erased ride once had the slug the other one holds now.
    dataService.createTeamEntitySlugRedirect("ride-holder", team1, 1, ride.getId());
    Long holderEvent =
        seedEvent(
            NotificationType.POST_PUBLISHED,
            NotificationSubjectType.RIDE,
            "ride-holder",
            Map.of("rideId", holder.getId()));
    softDelete("rides", ride.getSlug());

    purge(USER1, "rides", ride.getSlug()).statusCode(204);

    assertEquals(1, count("select count(*) from notification_events where id = :id", holderEvent));
    assertEquals(1, entityRows(holder.getId()));
  }

  @Test
  void trip_isErasedWithItsStagesAndParticipations_notItsRoute() {
    Trip trip = dataService.createTrip(team1, user1, "Trip purge", Instant.now());
    Trip control = dataService.createTrip(team1, user1, "Trip control", Instant.now());
    Route route = dataService.createRoute(team1, user1, "Trip route");
    dataService.setTripRoute(trip, route);
    TripStage stage = dataService.createTripStage(user1, trip, "Stage one");
    Comment onStage = dataService.createComment(user3, stage, "On the stage");
    Pop pop = populate(trip, NotificationSubjectType.TRIP, "tripId", ReportTargetType.TRIP, 5);
    Pop other = populate(control, NotificationSubjectType.TRIP, "tripId", ReportTargetType.TRIP, 5);
    var participation = dataService.createTripParticipation(trip, user3);
    pop.rows().add(new Row("select count(*) from team_entities where id = :id", stage.getId()));
    pop.rows().add(new Row("select count(*) from comments where id = :id", onStage.getId()));
    pop.rows()
        .add(
            new Row(
                "select count(*) from trip_participations where id = :id", participation.getId()));
    TripStage otherStage = dataService.createTripStage(user1, control, "Control stage");
    other
        .rows()
        .add(new Row("select count(*) from team_entities where id = :id", otherStage.getId()));

    softDelete("trips", trip.getSlug());
    purge(USER1, "trips", trip.getSlug()).statusCode(204);
    // Once by the soft delete, once by the purge
    verify(contentChanges, times(2)).emit(ChangeType.TRIP, trip.getId(), ChangeNature.DELETED);

    assertGone(pop);
    assertIntact(other);
    assertEquals(1, entityRows(route.getId()));
  }

  @Test
  void route_isErasedWithItsTrackAndManualSyncs_neighbourKeepsHis() {
    Route route = dataService.createRoute(team1, user1, "Route purge");
    Route control = dataService.createRoute(team1, user1, "Route control");
    Pop pop = populate(route, NotificationSubjectType.ROUTE, null, ReportTargetType.ROUTE, 2);
    Pop other = populate(control, NotificationSubjectType.ROUTE, null, ReportTargetType.ROUTE, 2);
    pop.rows().add(new Row("select count(*) from gpx_tracks where route_id = :id", route.getId()));
    other
        .rows()
        .add(new Row("select count(*) from gpx_tracks where route_id = :id", control.getId()));
    var connection = gpsData.connect(user3, GpsServiceType.GARMIN, false);
    gpsData.recordManualUpload(domain.getId(), connection, route, "ext-1");
    gpsData.recordManualUpload(domain.getId(), connection, control, "ext-2");
    pop.rows()
        .add(
            new Row(
                "select count(*) from gps_route_syncs where desired_route_id = :id",
                route.getId()));
    other
        .rows()
        .add(
            new Row(
                "select count(*) from gps_route_syncs where desired_route_id = :id",
                control.getId()));

    softDelete("routes", route.getSlug());
    purge(USER1, "routes", route.getSlug()).statusCode(204);
    // Once by the soft delete, once by the purge
    verify(contentChanges, times(2)).emit(ChangeType.ROUTE, route.getId(), ChangeNature.DELETED);

    assertGone(pop);
    assertIntact(other);
  }

  @Test
  void ad_isErasedWithItsContacts() {
    Ad ad = dataService.createAd(team1, user3, "Ad purge", AdType.SALE);
    Ad control = dataService.createAd(team1, user3, "Ad control", AdType.SALE);
    Pop pop = populate(ad, null, null, ReportTargetType.AD, 7);
    Pop other = populate(control, null, null, ReportTargetType.AD, 7);
    QuarkusTransaction.requiringNew()
        .run(() -> {
          em.persist(
              new AdContact(
                  em.getReference(User.class, user4.getId()),
                  em.getReference(Ad.class, ad.getId())));
          em.persist(
              new AdContact(
                  em.getReference(User.class, user4.getId()),
                  em.getReference(Ad.class, control.getId())));
        });
    assertEquals(1, count("select count(*) from ad_contacts where ad_id = :id", ad.getId()));

    softDelete("ads", ad.getSlug());
    purge(USER1, "ads", ad.getSlug()).statusCode(204);

    assertGone(pop);
    assertIntact(other);
    assertEquals(0, count("select count(*) from ad_contacts where ad_id = :id", ad.getId()));
    assertEquals(1, count("select count(*) from ad_contacts where ad_id = :id", control.getId()));
  }

  @Test
  void page_isErased_aboutPageIsNot() {
    TeamPage page =
        dataService.createAdditionalPage(team1, user1, "Page purge", 1, Visibility.PUBLIC);
    TeamPage control =
        dataService.createAdditionalPage(team1, user1, "Page control", 2, Visibility.PUBLIC);
    Pop pop = populate(page, null, null, null, 4);
    Pop other = populate(control, null, null, null, 4);
    softDelete("pages", page.getSlug());
    purge(USER1, "pages", page.getSlug()).statusCode(204);
    assertGone(pop);
    assertIntact(other);

    TeamPage about = team1.getAboutPage();
    purge(USER1, "pages", about.getSlug())
        .statusCode(org.hamcrest.Matchers.anyOf(equalTo(409), equalTo(403)));
    assertEquals(1, entityRows(about.getId()));
  }

  // ------------------------------------------------------------------ refusals

  private TeamEntity create(String kind, String name) {
    return switch (kind) {
      case "posts" -> newPost(name);
      case "rides" -> newRide(name);
      case "trips" -> dataService.createTrip(team1, user1, name, Instant.now());
      case "routes" -> dataService.createRoute(team1, user1, name);
      // The author is a plain member: an ad is also the author's to restore.
      case "ads" -> dataService.createAd(team1, user3, name, AdType.SALE);
      case "pages" -> dataService.createAdditionalPage(team1, user1, name, 3, Visibility.PUBLIC);
      default -> throw new IllegalArgumentException(kind);
    };
  }

  private static final List<String> KINDS =
      List.of("posts", "rides", "trips", "routes", "ads", "pages");

  @Test
  void liveEntity_isRefused_forEveryKind() {
    for (String kind : KINDS) {
      TeamEntity entity = create(kind, "Live " + kind);
      purge(USER1, kind, entity.getSlug())
          .statusCode(409)
          .body("code", equalTo("ENTITY_NOT_DELETED"));
      assertEquals(1, entityRows(entity.getId()), kind);
    }
  }

  @Test
  void rights_areThoseOfRestoring_forEveryKindAndRole() {
    for (String kind : KINDS) {
      for (String role : new String[] {USER1, USER2, USER3, USER4, null}) {
        TeamEntity entity = create(kind, "Rights " + kind + " " + role);
        softDelete(kind, entity.getSlug());
        int restored = undelete(role, kind, entity.getSlug());
        if (restored >= 200 && restored < 300) {
          // The role may restore it, so it may erase it once back in the trash.
          softDelete(kind, entity.getSlug());
          purge(role, kind, entity.getSlug()).statusCode(204);
          assertEquals(0, entityRows(entity.getId()), kind + " " + role);
        } else {
          purge(role, kind, entity.getSlug()).statusCode(restored);
          assertEquals(1, entityRows(entity.getId()), kind + " " + role);
        }
      }
    }
  }

  @Test
  void removedByModeration_isErasedByAPlatformAdminOnly() {
    for (String kind : List.of("posts", "ads")) {
      TeamEntity entity = create(kind, "Moderated " + kind);
      // Public: a platform admin outside the team reaches a TEAM content neither to restore nor to
      // erase it.
      QuarkusTransaction.requiringNew()
          .run(() ->
              em.createNativeStatement(
                      "update team_entities set visibility = 'PUBLIC' where id = :id")
                  .setParameter("id", entity.getId())
                  .execute());
      ReportTargetType type = kind.equals("posts") ? ReportTargetType.POST : ReportTargetType.AD;
      Long reportId =
          dataService
              .createReport(team1, user3, type, entity.getId(), user1, ReportReason.SPAM)
              .getId();
      QuarkusTransaction.requiringNew()
          .run(() ->
              em.createNativeStatement(
                      "update content_reports set status = 'REMOVED' where id = :id")
                  .setParameter("id", reportId)
                  .execute());
      softDelete(kind, entity.getSlug());

      purge(USER1, kind, entity.getSlug()).statusCode(403);
      assertEquals(1, entityRows(entity.getId()), kind);

      dataService.createPlatformAdminUser(kind + "-admin@example.com", "Platform Admin");
      purge(kind + "-admin", kind, entity.getSlug()).statusCode(204);
      assertEquals(0, entityRows(entity.getId()), kind);
    }
  }

  @Test
  void otherDomain_cannotReachTheEntity() {
    Post post = newPost("Domain post");
    softDelete("posts", post.getSlug());
    Domain other =
        dataService.createDomain("other.example.com", "Other", "https://other.example.com");
    User stranger = dataService.createVerifiedUser(other, "stranger@other.example.com", "Stranger");
    dataService.createTeam(stranger, "Team 1", team1Slug, Visibility.PUBLIC);

    given()
        .header("X-Forwarded-Host", "other.example.com")
        .auth()
        .oauth2(testTokens.site(stranger))
        .delete("/api/teams/" + team1Slug + "/posts/" + post.getSlug() + "/permanent")
        .then()
        .statusCode(404);
    assertEquals(1, entityRows(post.getId()));
  }

  @Test
  void aboutPage_cannotBeErased() {
    TeamPage about = team1.getAboutPage();
    purge(USER1, "pages", about.getSlug())
        .statusCode(org.hamcrest.Matchers.anyOf(equalTo(409), equalTo(403)));
    assertEquals(1, entityRows(about.getId()));
  }

  // ------------------------------------------------------------------ a route still in use

  @Test
  void route_inUseByRideTripAndDeletedStage_isRefusedWithWhere_withoutMemberNames() {
    Route route = dataService.createRoute(team1, user1, "Route in use");
    Ride ride = newRide("ride-on-route");
    RideGroup group = dataService.createRideGroup(user1, ride, "G1");
    dataService.setRideGroupRoute(group, route);
    Trip trip = dataService.createTrip(team1, user1, "Trip on route", Instant.now());
    dataService.setTripRoute(trip, route);
    Trip stageTrip = dataService.createTrip(team1, user1, "Trip with stage", Instant.now());
    TripStage stage = dataService.createTripStage(user1, stageTrip, "Stage on route");
    dataService.setTripStageRoute(stage, route);
    dataService.deleteTripStage(stage);
    softDelete("rides", ride.getSlug());
    softDelete("routes", route.getSlug());

    String body =
        purge(USER1, "routes", route.getSlug())
            .statusCode(409)
            .body("code", equalTo("ROUTE_IN_USE"))
            .body("errorDetails.type", equalTo("ROUTE_IN_USE"))
            .body("errorDetails.rides", equalTo(1))
            .body("errorDetails.trips", equalTo(1))
            .body("errorDetails.stages", equalTo(1))
            .body("errorDetails.usages.size()", equalTo(3))
            .extract()
            .asString();
    assertEquals(1, entityRows(route.getId()));
    assertTrue(body.contains("ride-on-route"), body);
    assertTrue(body.contains(stageTrip.getSlug()), body);
    for (User member : List.of(user1, user2, user3)) {
      assertFalse(body.contains(member.getDisplayName()), body);
      assertFalse(body.contains(member.getEmail()), body);
      assertFalse(body.contains(TsidUtils.toString(member.getId())), body);
    }

    // Free the route one reference at a time: still refused until the last goes.
    purge(USER1, "rides", ride.getSlug()).statusCode(204);
    purge(USER1, "routes", route.getSlug()).statusCode(409);
    softDelete("trips", trip.getSlug());
    purge(USER1, "trips", trip.getSlug()).statusCode(204);
    purge(USER1, "routes", route.getSlug()).statusCode(409).body("errorDetails.stages", equalTo(1));
    softDelete("trips", stageTrip.getSlug());
    purge(USER1, "trips", stageTrip.getSlug()).statusCode(204);

    purge(USER1, "routes", route.getSlug()).statusCode(204);
    assertEquals(0, entityRows(route.getId()));
  }

  /** Organizer is not enough: the trash is the admins', as for restoring. */
  @Test
  void route_inTheTrash_isUnknownToAnOrganizer_asForRestoring() {
    Route route = dataService.createRoute(team1, user3, "Route of a member");
    Ride ride = newRide("ride-hidden-from-organizer");
    RideGroup group = dataService.createRideGroup(user1, ride, "G1");
    dataService.setRideGroupRoute(group, route);
    softDelete("routes", route.getSlug());

    assertEquals(404, undelete(USER2, "routes", route.getSlug()));
    String body = purge(USER2, "routes", route.getSlug()).statusCode(404).extract().asString();
    assertFalse(body.contains("ride-hidden-from-organizer"), body);
    assertEquals(1, entityRows(route.getId()));
  }
}
