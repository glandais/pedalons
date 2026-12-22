package fr.pedalons.service.thumbnail;

import static fr.pedalons.util.WallTimes.wall;
import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.asset.TrackExtent;
import fr.pedalons.domain.route.Route;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.rides.request.GroupRequest;
import fr.pedalons.dto.rides.request.RideRequest;
import fr.pedalons.dto.trips.request.TripRequest;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.Visibility;
import fr.pedalons.infrastructure.image.TestImages;
import fr.pedalons.repository.thumbnail.ThumbnailBackfillRepository;
import fr.pedalons.service.change.ChangeNature;
import fr.pedalons.service.change.ChangeType;
import fr.pedalons.service.change.ContentChanges;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.InjectMock;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.mockito.InjectSpy;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InOrder;

/**
 * docs/LEDGER_*.md OPS-78: saving a ride or a trip records a request, the thumbnails are drawn
 * after the answer by {@link ThumbnailRequestWorker}. The wake-up is off in the tests: they call
 * {@code processDue} — but one, which proves the answer comes before the drawing.
 */
@QuarkusTest
class ThumbnailRequestTest extends AbstractResourceTest {

  @InjectMock MapThumbnailRenderer renderer;

  @InjectSpy ContentChanges contentChanges;
  @Inject ThumbnailRequestWorker worker;
  @Inject ThumbnailRequestWake wake;
  @Inject ThumbnailBackfillRepository repository;
  @Inject EntityManager entityManager;

  private final Instant nextWeek = Instant.now().plus(7, ChronoUnit.DAYS);
  private final AtomicBoolean failing = new AtomicBoolean();

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    failing.set(false);
    stubRender(() -> {
      if (failing.get()) {
        throw new IOException("static-map down");
      }
    });
  }

  @AfterEach
  void restore() {
    wake.setEnabledForTest(false);
  }

  /** Every render runs {@code before}, then writes a real image. */
  private void stubRender(ThrowingRunnable before) {
    try {
      doAnswer(
              invocation -> {
                before.run();
                File output = invocation.getArgument(0);
                Files.write(output.toPath(), TestImages.load(TestImages.WEBP));
                return new TrackExtent(0.5, 0.25);
              })
          .when(renderer)
          .render(
              any(File.class),
              anyList(),
              any(MapThumbnailRenderer.Tone.class),
              any(MapThumbnailRenderer.Palette.class));
    } catch (Exception e) {
      throw new IllegalStateException(e);
    }
  }

  @FunctionalInterface
  private interface ThrowingRunnable {
    void run() throws Exception;
  }

  // ------------------------------------------------------------------ helpers

  private void verifyRenders(int count) throws Exception {
    verify(renderer, times(count))
        .render(
            any(File.class),
            anyList(),
            any(MapThumbnailRenderer.Tone.class),
            any(MapThumbnailRenderer.Palette.class));
  }

  private RideRequest ride(String name, @Nullable String routeSlug, @Nullable Long expected) {
    return new RideRequest(
        name,
        MediaDto.builder().build(),
        wall(nextWeek),
        Status.PUBLISHED,
        Visibility.PUBLIC,
        null,
        null,
        null,
        List.of(new GroupRequest(null, "G1", null, null, null, routeSlug)),
        null,
        null,
        null,
        expected);
  }

  private TripRequest trip(String name, @Nullable String routeSlug) {
    return new TripRequest(
        name,
        MediaDto.builder().build(),
        wall(nextWeek),
        Status.PUBLISHED,
        Visibility.PUBLIC,
        routeSlug,
        null,
        List.of(),
        null);
  }

  private io.restassured.response.ValidatableResponse post(String path, Object body) {
    return given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(body)
        .when()
        .post("/api/teams/" + team1Slug + path)
        .then();
  }

  private io.restassured.response.ValidatableResponse put(String path, Object body) {
    return given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(body)
        .when()
        .put("/api/teams/" + team1Slug + path)
        .then();
  }

  /** Creates a ride, returns {slug, id}. */
  private String[] createRide(String name, Route route) {
    var response = post("/rides", ride(name, route.getSlug(), null)).statusCode(201);
    String slug = response.extract().path("slug");
    return new String[] {slug, String.valueOf(idOf(slug))};
  }

  private long idOf(String slug) {
    return QuarkusTransaction.requiringNew()
        .call(() ->
            ((Number)
                    entityManager
                        .createNativeQuery(
                            "select id from team_entities where slug = ?1 and team_id = ?2",
                            Object.class)
                        .setParameter(1, slug)
                        .setParameter(2, team1.getId())
                        .getSingleResult())
                .longValue());
  }

  private @Nullable Timestamp requested(long id) {
    return QuarkusTransaction.requiringNew().call(() -> repository.requestedAt(id));
  }

  private Object[] row(long id, String columns) {
    return QuarkusTransaction.requiringNew()
        .call(() ->
            entityManager
                .createNativeQuery(
                    "select " + columns + " from team_entities where id = ?1", Object[].class)
                .setParameter(1, id)
                .getSingleResult());
  }

  /** {attempts, retry_at}. */
  private Object[] failures(long id) {
    return row(id, "thumbnail_attempts, thumbnail_retry_at");
  }

  private int thumbnails(long id) {
    return QuarkusTransaction.requiringNew()
        .call(() ->
            ((Number)
                    entityManager
                        .createNativeQuery(
                            "select count(*) from assets where team_entity_id = ?1"
                                + " and type like '%THUMBNAIL%'",
                            Object.class)
                        .setParameter(1, id)
                        .getSingleResult())
                .intValue());
  }

  // ------------------------------------------------------------------ tests

  @Test
  void theAnswerDoesNotWaitForTheDrawing_theRequestIsDrawnLater() throws Exception {
    Route route = dataService.createRoute(team1, user1, "Parcours");

    String[] ride = createRide("Sortie", route);
    long id = Long.parseLong(ride[1]);

    verifyRenders(0);
    assertNotNull(requested(id), "the request is recorded");
    assertEquals(0, thumbnails(id));

    assertEquals(1, worker.processDue(Instant.now()));

    verifyRenders(2);
    assertEquals(2, thumbnails(id));
    assertNull(requested(id), "the request is cleared");
    Object[] stamp = row(id, "thumbnail_version, thumbnail_attempts");
    assertEquals(MapThumbnailRenderer.VERSION, ((Number) stamp[0]).intValue());
    verify(contentChanges, times(1)).emit(ChangeType.RIDE, id, ChangeNature.THUMBNAIL);
    // The thumbnails are authored by the ride's creator
    assertEquals(
        2,
        QuarkusTransaction.requiringNew()
            .call(() ->
                ((Number)
                        entityManager
                            .createNativeQuery(
                                "select count(*) from assets where team_entity_id = ?1"
                                    + " and created_by_id = ?2",
                                Object.class)
                            .setParameter(1, id)
                            .setParameter(2, user1.getId())
                            .getSingleResult())
                    .intValue()));

    // Nothing left
    clearInvocations(renderer);
    assertEquals(0, worker.processDue(Instant.now()));
    verifyRenders(0);
  }

  @Test
  void withTheWakeUpOn_theSaveAnswersBeforeTheDrawingEnds() throws Exception {
    Route first = dataService.createRoute(team1, user1, "Premier");
    Route second = dataService.createRoute(team1, user1, "Second");
    String[] ride = createRide("Sortie", first);
    long id = Long.parseLong(ride[1]);
    worker.processDue(Instant.now());

    CountDownLatch entered = new CountDownLatch(1);
    CountDownLatch release = new CountDownLatch(1);
    AtomicInteger completed = new AtomicInteger();
    stubRender(() -> {
      entered.countDown();
      assertTrue(release.await(20, TimeUnit.SECONDS));
      completed.incrementAndGet();
    });
    wake.setEnabledForTest(true);
    try {
      // A synchronous drawing would have blocked here and counted 2
      put("/rides/" + ride[0], ride("Sortie", second.getSlug(), null)).statusCode(200);
      assertEquals(0, completed.get());
      assertTrue(entered.await(10, TimeUnit.SECONDS), "the wake-up draws after the commit");
    } finally {
      release.countDown();
    }
    worker.drainForTest();
    assertEquals(2, completed.get());
    assertNull(requested(id));
  }

  @Test
  void theDrawing_changesNeitherTheVersionNorTheUpdatedAt_soTheNextSaveIsNoConflict()
      throws Exception {
    Route first = dataService.createRoute(team1, user1, "Premier");
    Route second = dataService.createRoute(team1, user1, "Second");
    String[] ride = createRide("Sortie", first);
    long id = Long.parseLong(ride[1]);
    worker.processDue(Instant.now());
    long version =
        ((Number)
                given()
                    .auth()
                    .oauth2(getAccessToken(USER1))
                    .get("/api/teams/" + team1Slug + "/rides/" + ride[0])
                    .then()
                    .statusCode(200)
                    .extract()
                    .path("version"))
            .longValue();

    put("/rides/" + ride[0], ride("Sortie", second.getSlug(), version)).statusCode(200);
    long answered =
        ((Number)
                given()
                    .auth()
                    .oauth2(getAccessToken(USER1))
                    .get("/api/teams/" + team1Slug + "/rides/" + ride[0])
                    .then()
                    .extract()
                    .path("version"))
            .longValue();
    Object[] before = row(id, "version, updated_at");

    assertEquals(1, worker.processDue(Instant.now()));

    Object[] after = row(id, "version, updated_at");
    assertEquals(before[0], after[0], "version");
    assertEquals(before[1], after[1], "updated_at");
    // The sheet's autosave: the version it holds is still the ride's
    put("/rides/" + ride[0], ride("Sortie bis", second.getSlug(), answered)).statusCode(200);
  }

  @Test
  void aSaveRolledBack_leavesNoRequest() throws Exception {
    Route first = dataService.createRoute(team1, user1, "Premier");
    Route second = dataService.createRoute(team1, user1, "Second");
    String[] ride = createRide("Sortie", first);
    long id = Long.parseLong(ride[1]);
    worker.processDue(Instant.now());

    put("/rides/" + ride[0], ride("Sortie", second.getSlug(), 9999L)).statusCode(409);

    assertNull(requested(id));
    clearInvocations(renderer);
    assertEquals(0, worker.processDue(Instant.now()));
    verifyRenders(0);
  }

  @Test
  void aRequestRenewedDuringTheDrawing_isNotCleared_theNewerOneIsDrawnNext() throws Exception {
    Route route = dataService.createRoute(team1, user1, "Parcours");
    String[] ride = createRide("Sortie", route);
    long id = Long.parseLong(ride[1]);
    AtomicBoolean renewed = new AtomicBoolean();
    stubRender(() -> {
      if (renewed.compareAndSet(false, true)) {
        QuarkusTransaction.requiringNew().run(() -> repository.request(id));
      }
    });

    // The first drawing is rolled back (stale), the second one counts
    assertEquals(1, worker.processDue(Instant.now()));

    verifyRenders(4);
    assertEquals(2, thumbnails(id), "one pair of thumbnails");
    assertNull(requested(id));
    verify(contentChanges, times(1)).emit(ChangeType.RIDE, id, ChangeNature.THUMBNAIL);
  }

  @Test
  void aSaveWithTheSameRoutes_whileTheRequestWaits_doesNotRenewIt() throws Exception {
    Route route = dataService.createRoute(team1, user1, "Parcours");
    String[] ride = createRide("Sortie", route);
    long id = Long.parseLong(ride[1]);
    Timestamp first = requested(id);
    assertNotNull(first);

    // The sheet's autosave: the ride has no thumbnail yet, its routes did not change
    put("/rides/" + ride[0], ride("Sortie renommée", route.getSlug(), null)).statusCode(200);

    assertEquals(first, requested(id), "the waiting request is kept, not renewed");
    assertEquals(1, worker.processDue(Instant.now()));
    verifyRenders(2);
    assertNull(requested(id));
  }

  @Test
  void aFailedRender_removesTheThumbnail_keepsTheRequest_andBacksOff() throws Exception {
    Route first = dataService.createRoute(team1, user1, "Premier");
    Route second = dataService.createRoute(team1, user1, "Second");
    Route third = dataService.createRoute(team1, user1, "Troisième");
    String[] ride = createRide("Sortie", first);
    long id = Long.parseLong(ride[1]);
    worker.processDue(Instant.now());
    assertEquals(2, thumbnails(id));
    put("/rides/" + ride[0], ride("Sortie", second.getSlug(), null)).statusCode(200);
    failing.set(true);
    clearInvocations(contentChanges);
    Instant now = Instant.now();

    assertEquals(0, worker.processDue(now));

    assertEquals(0, thumbnails(id), "a missing thumbnail beats a wrong one");
    assertNotNull(requested(id), "the request is kept");
    Object[] failed = failures(id);
    assertEquals(1, ((Number) failed[0]).intValue());
    assertNotNull(failed[1]);
    verify(contentChanges, times(1)).emit(ChangeType.RIDE, id, ChangeNature.THUMBNAIL);

    // No new attempt before its time
    clearInvocations(renderer);
    assertEquals(0, worker.processDue(now.plus(Duration.ofMinutes(5))));
    verifyRenders(0);

    // A new save with another route starts afresh
    put("/rides/" + ride[0], ride("Sortie", third.getSlug(), null)).statusCode(200);
    Object[] renewed = failures(id);
    assertEquals(0, ((Number) renewed[0]).intValue());
    assertNull(renewed[1]);

    // static-map is back, and the retry is due
    failing.set(false);
    assertEquals(1, worker.processDue(now.plus(Duration.ofMinutes(20))));
    assertEquals(2, thumbnails(id));
    assertNull(requested(id));
  }

  @Test
  void aRequestGivenUpAfterFiveFailures_isLeftAlone() throws Exception {
    Route route = dataService.createRoute(team1, user1, "Parcours");
    long id = Long.parseLong(createRide("Sortie", route)[1]);
    QuarkusTransaction.requiringNew()
        .run(() ->
            entityManager
                .createNativeStatement(
                    "update team_entities set thumbnail_attempts = 5 where id = ?1")
                .setParameter(1, id)
                .execute());

    assertEquals(0, worker.processDue(Instant.now().plus(Duration.ofDays(2))));

    verifyRenders(0);
    assertNotNull(requested(id));
  }

  @Test
  void aLeaseInForce_isRespected_aLeaseOver_isTakenUp() throws Exception {
    Route route = dataService.createRoute(team1, user1, "Parcours");
    long id = Long.parseLong(createRide("Sortie", route)[1]);
    Instant now = Instant.now();
    // A backend took the request and died before drawing
    assertNotNull(
        QuarkusTransaction.requiringNew()
            .call(() ->
                repository.claimRequested(
                    now, ThumbnailBackfill.MAX_ATTEMPTS, ThumbnailRequestWorker.LEASE)));

    assertEquals(0, worker.processDue(now.plus(Duration.ofMinutes(1))));
    verifyRenders(0);

    assertEquals(1, worker.processDue(now.plus(Duration.ofMinutes(6))));
    verifyRenders(2);
    assertNull(requested(id));
  }

  @Test
  void aTrip_isDrawnAfterItsSave_andTheMostRecentRequestFirst() throws Exception {
    Route route = dataService.createRoute(team1, user1, "Parcours");
    String tripSlug =
        post("/trips", trip("Voyage", route.getSlug())).statusCode(201).extract().path("slug");
    long tripId = idOf(tripSlug);
    long firstRide = Long.parseLong(createRide("Sortie A", route)[1]);
    long secondRide = Long.parseLong(createRide("Sortie B", route)[1]);
    verifyRenders(0);
    assertNotNull(requested(tripId));

    assertEquals(3, worker.processDue(Instant.now()));

    verifyRenders(6);
    assertEquals(2, thumbnails(tripId));
    InOrder order = inOrder(contentChanges);
    order.verify(contentChanges).emit(ChangeType.RIDE, secondRide, ChangeNature.THUMBNAIL);
    order.verify(contentChanges).emit(ChangeType.RIDE, firstRide, ChangeNature.THUMBNAIL);
    order.verify(contentChanges).emit(ChangeType.TRIP, tripId, ChangeNature.THUMBNAIL);
    verify(contentChanges, never()).emit(ChangeType.ROUTE, tripId, ChangeNature.THUMBNAIL);
  }

  @Test
  void aRideWithNoRoute_hasNothingToDraw_noRequest_itIsStamped() throws Exception {
    String slug =
        post("/rides", ride("Sans parcours", null, null)).statusCode(201).extract().path("slug");
    long id = idOf(slug);

    assertNull(requested(id));
    assertEquals(
        MapThumbnailRenderer.VERSION, ((Number) row(id, "thumbnail_version")[0]).intValue());
    verifyRenders(0);
  }

  /** The version a client reads, which the sheet sends back with its next save. */
  private long version(String path) {
    return ((Number)
            given()
                .auth()
                .oauth2(getAccessToken(USER1))
                .get("/api/teams/" + team1Slug + path)
                .then()
                .statusCode(200)
                .extract()
                .path("version"))
        .longValue();
  }

  /** docs/LEDGER_*.md API-322, as the next two. */
  @Test
  void aRideLeftWithNoRoute_losesTheMapOfTheFormerTrack_andTheVersionAnsweredHolds()
      throws Exception {
    Route route = dataService.createRoute(team1, user1, "Parcours");
    String[] ride = createRide("Sortie", route);
    long id = Long.parseLong(ride[1]);
    worker.processDue(Instant.now());
    assertEquals(2, thumbnails(id));
    clearInvocations(renderer);

    long answered =
        ((Number)
                put("/rides/" + ride[0], ride("Sortie", null, null))
                    .statusCode(200)
                    .extract()
                    .path("version"))
            .longValue();

    assertEquals(0, thumbnails(id));
    assertNull(requested(id), "nothing to draw, nothing asked");
    assertEquals(
        MapThumbnailRenderer.VERSION, ((Number) row(id, "thumbnail_version")[0]).intValue());
    verifyRenders(0);
    // Removing the thumbnails does not move the version: the next autosave is no conflict
    assertEquals(answered, version("/rides/" + ride[0]));
    put("/rides/" + ride[0], ride("Sortie bis", null, answered)).statusCode(200);
  }

  @Test
  void aTripLeftWithNoRoute_losesTheMapOfTheFormerTrack() throws Exception {
    Route route = dataService.createRoute(team1, user1, "Parcours");
    String slug =
        post("/trips", trip("Voyage", route.getSlug())).statusCode(201).extract().path("slug");
    long id = idOf(slug);
    worker.processDue(Instant.now());
    assertEquals(2, thumbnails(id));

    put("/trips/" + slug, trip("Voyage", null)).statusCode(200);

    assertEquals(0, thumbnails(id));
    assertNull(requested(id));
  }

  @Test
  void routesRemovedDuringTheDrawing_theFormerTrackIsNotStoredAfterTheSave() throws Exception {
    Route route = dataService.createRoute(team1, user1, "Parcours");
    String[] ride = createRide("Sortie", route);
    long id = Long.parseLong(ride[1]);
    AtomicBoolean saved = new AtomicBoolean();
    stubRender(() -> {
      if (saved.compareAndSet(false, true)) {
        put("/rides/" + ride[0], ride("Sortie", null, null)).statusCode(200);
      }
    });

    worker.processDue(Instant.now());

    verifyRenders(2);
    assertEquals(0, thumbnails(id), "the drawing of the former track is rolled back");
    assertNull(requested(id));
  }

  /** The thumbnails exist and are being replaced: their rows are locked while the save comes. */
  @Test
  void routesRemovedDuringARedraw_theSaveNeitherWaitsNorLeavesAThumbnail() throws Exception {
    Route first = dataService.createRoute(team1, user1, "Premier");
    Route second = dataService.createRoute(team1, user1, "Second");
    String[] ride = createRide("Sortie", first);
    long id = Long.parseLong(ride[1]);
    worker.processDue(Instant.now());
    put("/rides/" + ride[0], ride("Sortie", second.getSlug(), null)).statusCode(200);
    AtomicBoolean saved = new AtomicBoolean();
    stubRender(() -> {
      if (saved.compareAndSet(false, true)) {
        put("/rides/" + ride[0], ride("Sortie", null, null)).statusCode(200);
      }
    });

    worker.processDue(Instant.now());

    assertEquals(0, thumbnails(id));
    assertNull(requested(id));
  }

  @Test
  void aThumbnailLeftBehindByAFormerRelease_goesAtTheNextSave() throws Exception {
    Route route = dataService.createRoute(team1, user1, "Parcours");
    String[] ride = createRide("Sortie", route);
    long id = Long.parseLong(ride[1]);
    worker.processDue(Instant.now());
    // What the former release left: no route any more, still the thumbnails
    QuarkusTransaction.requiringNew()
        .run(() ->
            entityManager
                .createNativeStatement("update ride_groups set route_id = null where ride_id = ?1")
                .setParameter(1, id)
                .execute());
    assertEquals(2, thumbnails(id));

    put("/rides/" + ride[0], ride("Sortie renommée", null, null)).statusCode(200);

    assertEquals(0, thumbnails(id));
  }
}
