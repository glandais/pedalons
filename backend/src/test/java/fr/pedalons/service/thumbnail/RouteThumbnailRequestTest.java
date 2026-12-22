package fr.pedalons.service.thumbnail;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.notNullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.GeoPoint;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.asset.TrackExtent;
import fr.pedalons.domain.route.Route;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.routes.request.RouteRequest;
import fr.pedalons.dto.routes.request.WaypointRequest;
import fr.pedalons.enums.AssetType;
import fr.pedalons.enums.SurfaceType;
import fr.pedalons.enums.Visibility;
import fr.pedalons.enums.WaypointType;
import fr.pedalons.infrastructure.image.TestImages;
import fr.pedalons.repository.asset.AssetRepository;
import fr.pedalons.repository.thumbnail.ThumbnailBackfillRepository;
import fr.pedalons.service.change.ChangeNature;
import fr.pedalons.service.change.ChangeType;
import fr.pedalons.service.change.ContentChanges;
import fr.pedalons.service.publication.PublicationEndCalculator;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.InjectMock;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.mockito.InjectSpy;
import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.ws.rs.core.MediaType;
import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * docs/LEDGER_*.md OPS-78, the routes: saving a track records a request, the thumbnails are drawn
 * after the answer by {@link ThumbnailRequestWorker}, and nothing else a route owns (its row, its
 * GPX and FIT) is held meanwhile. What rides and trips share is in {@link ThumbnailRequestTest}.
 *
 * <p>The saves made « during the drawing » run inside the first render, over HTTP, so in another
 * transaction: a lock held by the drawing makes them time out, which fails the render and so the
 * test, instead of hanging.
 */
@QuarkusTest
class RouteThumbnailRequestTest extends AbstractResourceTest {

  private static final File EXAMPLE = new File("src/test/resources/example.gpx");
  private static final File TWO_TRACKS = new File("src/test/resources/two_tracks.gpx");

  private static final Set<AssetType> THUMBNAILS =
      Set.of(AssetType.ROUTE_THUMBNAIL_LIGHT, AssetType.ROUTE_THUMBNAIL_DARK);

  @InjectMock MapThumbnailRenderer renderer;
  @InjectSpy ContentChanges contentChanges;
  @InjectSpy PublicationEndCalculator publicationEndCalculator;

  @Inject ThumbnailRequestWorker worker;
  @Inject ThumbnailRequestWake wake;
  @Inject ThumbnailBackfillRepository repository;
  @Inject AssetRepository assetRepository;
  @Inject EntityManager entityManager;

  private record Saved(String slug, long id) {}

  private record StoredFile(long assetId, long fileId, String fileName, long createdBy) {}

  @FunctionalInterface
  private interface ThrowingRunnable {
    void run() throws Exception;
  }

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    stubRender(() -> {});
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

  /** {@code action} runs once, within the first render of the next drawing. */
  private void duringTheDrawing(ThrowingRunnable action) {
    AtomicBoolean done = new AtomicBoolean();
    stubRender(() -> {
      if (done.compareAndSet(false, true)) {
        action.run();
      }
    });
  }

  private void verifyRenders(int count) throws Exception {
    verify(renderer, times(count))
        .render(
            any(File.class),
            anyList(),
            any(MapThumbnailRenderer.Tone.class),
            any(MapThumbnailRenderer.Palette.class));
  }

  // ------------------------------------------------------------------ helpers

  private static RouteRequest request(String name, @Nullable List<WaypointRequest> waypoints) {
    return new RouteRequest(
        name,
        MediaDto.builder().markdown("Parcours").build(),
        SurfaceType.ROAD,
        Visibility.PUBLIC,
        null,
        null,
        null,
        waypoints);
  }

  private RequestSpecification save(RouteRequest request, @Nullable File gpx) {
    RequestSpecification spec =
        given()
            .auth()
            .oauth2(getAccessToken(USER1))
            .multiPart("route", request, MediaType.APPLICATION_JSON);
    return gpx == null ? spec : spec.multiPart("gpxFile", gpx, "application/gpx+xml");
  }

  private Saved create(File gpx) {
    var created =
        save(request("Boucle", null), gpx)
            .when()
            .post("/api/teams/" + team1Slug + "/routes")
            .then()
            .statusCode(201)
            .extract();
    return new Saved(created.path("slug"), TsidUtils.toLong(created.path("id")));
  }

  private Saved createDrawn() {
    Saved route = create(EXAMPLE);
    assertEquals(1, worker.processDue(Instant.now()));
    clearInvocations(renderer, contentChanges);
    return route;
  }

  private ValidatableResponse update(Saved route, RouteRequest request, @Nullable File gpx) {
    return save(request, gpx)
        .when()
        .put("/api/teams/" + team1Slug + "/routes/" + route.slug())
        .then();
  }

  private void askAgain(Saved route) {
    QuarkusTransaction.requiringNew().run(() -> repository.request(route.id()));
  }

  private @Nullable Timestamp requested(Saved route) {
    return QuarkusTransaction.requiringNew().call(() -> repository.requestedAt(route.id()));
  }

  private Map<AssetType, StoredFile> files(Saved route) {
    return QuarkusTransaction.requiringNew()
        .call(() ->
            assetRepository.list("teamEntity.id = ?1", route.id()).stream()
                .collect(
                    Collectors.toMap(
                        a -> a.getType(),
                        a ->
                            new StoredFile(
                                a.getId(),
                                a.getFileId(),
                                a.getFileName(),
                                a.getCreatedBy().getId()))));
  }

  private static Map<AssetType, StoredFile> thumbnailsOf(Map<AssetType, StoredFile> files) {
    return files.entrySet().stream()
        .filter(e -> THUMBNAILS.contains(e.getKey()))
        .collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
  }

  private Object[] row(Saved route, String columns) {
    return QuarkusTransaction.requiringNew()
        .call(() ->
            entityManager
                .createNativeQuery(
                    "select " + columns + " from team_entities where id = ?1", Object[].class)
                .setParameter(1, route.id())
                .getSingleResult());
  }

  private static void assertRedrawnInPlace(
      Map<AssetType, StoredFile> before, Map<AssetType, StoredFile> after) {
    for (AssetType type : THUMBNAILS) {
      assertEquals(before.get(type).assetId(), after.get(type).assetId(), "same row: " + type);
      assertNotEquals(before.get(type).fileId(), after.get(type).fileId(), "new file: " + type);
    }
  }

  // ------------------------------------------------------------------ tests

  @Test
  void aNewRoute_answersWithoutThumbnails_theyAreDrawnLater() throws Exception {
    Saved route = create(EXAMPLE);

    verifyRenders(0);
    assertNotNull(requested(route), "the request is recorded");
    assertEquals(
        Set.of(AssetType.ROUTE_ORIGINAL_GPX, AssetType.ROUTE_FILTERED_GPX, AssetType.ROUTE_FIT),
        files(route).keySet());

    assertEquals(1, worker.processDue(Instant.now()));

    verifyRenders(2);
    Map<AssetType, StoredFile> thumbnails = thumbnailsOf(files(route));
    assertEquals(THUMBNAILS, thumbnails.keySet());
    for (StoredFile thumbnail : thumbnails.values()) {
      assertEquals(route.slug() + ".webp", thumbnail.fileName());
      assertEquals(user1.getId(), thumbnail.createdBy(), "authored by the route's creator");
    }
    assertNull(requested(route), "the request is cleared");
    assertEquals(
        MapThumbnailRenderer.VERSION,
        ((Number) row(route, "thumbnail_version, thumbnail_attempts")[0]).intValue());
    verify(contentChanges, times(1)).emit(ChangeType.ROUTE, route.id(), ChangeNature.THUMBNAIL);
  }

  @Test
  void theAnswerOfASave_saysWhereTheTracksWillBe_thenThePicturesOwnExtent() {
    var created =
        save(request("Boucle", null), EXAMPLE)
            .when()
            .post("/api/teams/" + team1Slug + "/routes")
            .then()
            .statusCode(201)
            .body("$", not(hasKey("thumbnailUrl")))
            .extract()
            .jsonPath();
    double width = created.getDouble("thumbnailExtent.width");
    double height = created.getDouble("thumbnailExtent.height");
    // One side at its bound: half the width, or the full height of the widest box
    assertTrue(
        Math.abs(width - 0.5) < 0.01
            || Math.abs(height - 1 / MapThumbnailRenderer.MAX_RATIO) < 0.01,
        width + " x " + height);
    Saved route = new Saved(created.getString("slug"), TsidUtils.toLong(created.getString("id")));
    assertEquals(1, worker.processDue(Instant.now()));

    // The previous picture is still the one shown: its extent, not the new track's
    update(route, request("Boucle", null), TWO_TRACKS)
        .statusCode(200)
        .body("thumbnailUrl", notNullValue())
        .body("thumbnailExtent.width", equalTo(0.5f))
        .body("thumbnailExtent.height", equalTo(0.25f));
  }

  @Test
  void withTheWakeUpOn_theSaveAnswersBeforeTheDrawingEnds() throws Exception {
    Saved route = createDrawn();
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
      update(route, request("Boucle", null), TWO_TRACKS).statusCode(200);
      assertEquals(0, completed.get());
      assertTrue(entered.await(10, TimeUnit.SECONDS), "the wake-up draws after the commit");
    } finally {
      release.countDown();
    }
    worker.drainForTest();
    assertEquals(2, completed.get());
    assertNull(requested(route));
  }

  @Test
  void aNewTrack_keepsThePreviousThumbnails_untilTheDrawing() throws Exception {
    Saved route = createDrawn();
    Map<AssetType, StoredFile> before = files(route);

    update(route, request("Boucle", null), TWO_TRACKS).statusCode(200);

    verifyRenders(0);
    Map<AssetType, StoredFile> answered = files(route);
    assertEquals(thumbnailsOf(before), thumbnailsOf(answered), "same rows, same files, same URLs");
    assertNotEquals(
        before.get(AssetType.ROUTE_ORIGINAL_GPX).fileId(),
        answered.get(AssetType.ROUTE_ORIGINAL_GPX).fileId());

    assertEquals(1, worker.processDue(Instant.now()));

    assertRedrawnInPlace(before, files(route));
  }

  @Test
  void aSaveThatKeepsTheTrack_asksForNothing_andKeepsTheThumbnails() throws Exception {
    Saved route = create(EXAMPLE);
    // What an editor opened before the drawing holds: a media without the thumbnails
    MediaDto opened =
        given()
            .auth()
            .oauth2(getAccessToken(USER1))
            .get("/api/teams/" + team1Slug + "/routes/" + route.slug())
            .then()
            .statusCode(200)
            .extract()
            .jsonPath()
            .getObject("media", MediaDto.class);
    assertNull(opened.assets().thumbnailLight());
    assertEquals(1, worker.processDue(Instant.now()));
    Map<AssetType, StoredFile> before = files(route);

    update(
            route,
            new RouteRequest("Boucle du soir", opened, SurfaceType.ROAD, Visibility.PUBLIC, null),
            null)
        .statusCode(200);

    assertEquals(before, files(route));
    assertNull(requested(route));
  }

  @Test
  void aTitleSavedDuringTheDrawing_neitherWaitsNorConflicts() throws Exception {
    Saved route = createDrawn();
    Map<AssetType, StoredFile> before = files(route);
    askAgain(route);
    duringTheDrawing(() -> update(route, request("Boucle du soir", null), null).statusCode(200));

    assertEquals(1, worker.processDue(Instant.now()));

    verifyRenders(2);
    assertRedrawnInPlace(before, files(route));
    assertEquals("Boucle du soir", row(route, "name, slug")[0]);
    assertNull(requested(route));
  }

  /** The thumbnail's name differs from the slug then: a save must not rewrite its row for it. */
  @Test
  void aRouteWhoseAddressChanged_isSavedDuringTheDrawing_withoutADeadlock() throws Exception {
    Saved drawn = createDrawn();
    Map<AssetType, StoredFile> before = files(drawn);
    QuarkusTransaction.requiringNew()
        .run(() ->
            entityManager
                .createNativeStatement(
                    "update team_entities set slug = 'nouvelle-adresse' where id = ?1")
                .setParameter(1, drawn.id())
                .execute());
    Saved route = new Saved("nouvelle-adresse", drawn.id());
    askAgain(route);
    duringTheDrawing(() -> update(route, request("Boucle", null), null).statusCode(200));

    assertEquals(1, worker.processDue(Instant.now()));

    Map<AssetType, StoredFile> after = files(route);
    assertRedrawnInPlace(before, after);
    assertEquals("nouvelle-adresse.webp", after.get(AssetType.ROUTE_THUMBNAIL_LIGHT).fileName());
    assertNull(requested(route));
  }

  /** The files the HD catch-up rewrites too, under the same locks (the route, then its assets). */
  @Test
  void theFilteredGpxAndTheFit_areRewrittenDuringTheDrawing_withoutADeadlock() throws Exception {
    Saved route = createDrawn();
    Map<AssetType, StoredFile> before = files(route);
    askAgain(route);
    WaypointRequest summit =
        new WaypointRequest(
            null,
            new GeoPoint(-1.5456685, 47.2024271),
            WaypointType.SUMMIT,
            "Sommet",
            null,
            null,
            null);
    duringTheDrawing(() -> update(route, request("Boucle", List.of(summit)), null).statusCode(200));

    assertEquals(1, worker.processDue(Instant.now()));

    Map<AssetType, StoredFile> after = files(route);
    assertRedrawnInPlace(before, after);
    for (AssetType type : List.of(AssetType.ROUTE_FILTERED_GPX, AssetType.ROUTE_FIT)) {
      assertNotEquals(before.get(type).fileId(), after.get(type).fileId(), "rewritten: " + type);
    }
    assertNull(requested(route));
  }

  @Test
  void aNewTrackSavedDuringTheDrawing_isDrawnNext() throws Exception {
    Saved route = createDrawn();
    Map<AssetType, StoredFile> before = files(route);
    askAgain(route);
    duringTheDrawing(() -> update(route, request("Boucle", null), TWO_TRACKS).statusCode(200));

    // The first drawing is rolled back (stale), the second one counts
    assertEquals(1, worker.processDue(Instant.now()));

    verifyRenders(4);
    assertRedrawnInPlace(before, files(route));
    assertNull(requested(route));
    verify(contentChanges, times(1)).emit(ChangeType.ROUTE, route.id(), ChangeNature.THUMBNAIL);
  }

  @Test
  void theDrawing_changesNeitherTheVersionNorTheUpdatedAt() {
    Saved route = create(EXAMPLE);
    Object[] before = row(route, "version, updated_at");

    assertEquals(1, worker.processDue(Instant.now()));

    Object[] after = row(route, "version, updated_at");
    assertEquals(before[0], after[0], "version");
    assertEquals(before[1], after[1], "updated_at");
  }

  @Test
  void aSaveRolledBack_leavesNoRequest() throws Exception {
    Saved route = createDrawn();
    // Called by updateRoute once the new track is persisted and the drawing asked for
    doThrow(new IllegalStateException("boom"))
        .when(publicationEndCalculator)
        .refreshUsersOf(any(Route.class));

    update(route, request("Boucle", null), TWO_TRACKS).statusCode(500);

    assertNull(requested(route));
    assertEquals(0, worker.processDue(Instant.now()));
    verifyRenders(0);
    verify(contentChanges, never()).emit(ChangeType.ROUTE, route.id(), ChangeNature.THUMBNAIL);
  }

  @Test
  void aFailedRender_removesThePreviousTracksThumbnails_andKeepsTheRequest() throws Exception {
    Saved route = createDrawn();
    update(route, request("Boucle", null), TWO_TRACKS).statusCode(200);
    stubRender(() -> {
      throw new IOException("static-map down");
    });

    assertEquals(0, worker.processDue(Instant.now()));

    assertEquals(Map.of(), thumbnailsOf(files(route)), "a missing thumbnail beats a wrong one");
    assertNotNull(requested(route), "the request is kept");
    assertEquals(1, ((Number) row(route, "thumbnail_attempts, thumbnail_retry_at")[0]).intValue());
    verify(contentChanges, times(1)).emit(ChangeType.ROUTE, route.id(), ChangeNature.THUMBNAIL);
  }
}
