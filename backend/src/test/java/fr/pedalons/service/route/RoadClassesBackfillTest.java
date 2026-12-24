package fr.pedalons.service.route;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.route.TrackSurfaceDocument;
import fr.pedalons.domain.route.TrackSurfaceDocument.SurfaceRange;
import fr.pedalons.domain.route.TrackSurfaceDocument.WayRange;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.Visibility;
import fr.pedalons.infrastructure.routedetails.FakeRouteDetailsClient;
import fr.pedalons.infrastructure.routedetails.RouteDetailsProfile;
import fr.pedalons.infrastructure.routedetails.RouteDetailsSection;
import fr.pedalons.repository.route.GpxTrackRepository;
import fr.pedalons.repository.route.RoadClassesBackfillRepository;
import fr.pedalons.service.route.RoadClassesBackfill.Report;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** docs/LEDGER_*.md API-337: the road classes of the tracks saved before the service gave them. */
@QuarkusTest
class RoadClassesBackfillTest extends AbstractBaseTest {

  @Inject RoadClassesBackfill backfill;
  @Inject RoadClassesBackfillRepository repository;
  @Inject GpxTrackRepository trackRepository;
  @Inject EntityManager entityManager;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject DomainResolver domainResolver;

  private User user;
  private Team team;
  private int routeCount;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    Domain domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    user = dataService.createUser("admin@example.com", "Admin");
    team = dataService.createTeam(user, "Test Team", "test-team", Visibility.PUBLIC);
    routeCount = 0;
    FakeRouteDetailsClient.apiVersion = "1.20";
    FakeRouteDetailsClient.segmentsOf =
        length ->
            List.of(
                FakeRouteDetailsClient.road(0, length / 2, "major_road", "secondary"),
                FakeRouteDetailsClient.road(length / 2, length, "major_road", "primary"));
    backfill.setForTest(true, 120);
  }

  @AfterEach
  void restoreSwitches() {
    backfill.setForTest(false, 120);
  }

  private Route route() {
    routeCount++;
    return dataService.createRoute(team, user, "Parcours " + routeCount);
  }

  private static long trackId(Route route) {
    return route.getTracks().getFirst().getId();
  }

  /** A track with the surface an earlier release stored: a main road, no class. */
  private long oldTrack() {
    long track = trackId(route());
    store(track, old());
    return track;
  }

  private static TrackSurfaceDocument old() {
    return new TrackSurfaceDocument(
        TrackSurfaceDocument.VERSION_ROUTE_DETAILS,
        TrackSurfaceDocument.STATUS_OK,
        null,
        null,
        Instant.now(),
        "bicycle",
        1000,
        List.of(new SurfaceRange(0, 1000, "paved")),
        List.of(new WayRange(0, 1000, "major_road", null, "ground", true, "paved", "asphalt")));
  }

  private void store(long track, TrackSurfaceDocument document) {
    QuarkusTransaction.requiringNew().run(() -> trackRepository.updateSurfaces(track, document));
  }

  private TrackSurfaceDocument surfaces(long track) {
    return Objects.requireNonNull(
        QuarkusTransaction.requiringNew()
            .call(() -> Objects.requireNonNull(repository.find(track)).surfaces()));
  }

  private List<Long> candidates() {
    return QuarkusTransaction.requiringNew().call(() -> repository.findCandidates(100));
  }

  @Test
  void aPass_addsTheClasses_fromAFastCallOnTheStoredPoints() {
    long track = oldTrack();
    TrackSurfaceDocument before = surfaces(track);

    assertEquals(new Report(1, 0), backfill.runOnce());

    TrackSurfaceDocument after = surfaces(track);
    assertEquals(TrackSurfaceDocument.ROAD_CLASSES_OK, after.roadClasses());
    assertEquals(before.surfaces(), after.surfaces());
    assertEquals(before.computedAt(), after.computedAt());
    assertEquals(
        List.of("secondary", "primary"), after.ways().stream().map(WayRange::roadClass).toList());
    assertEquals(500, after.ways().getFirst().to(), 1);
    assertEquals(1000, after.ways().getLast().to());
    var options = FakeRouteDetailsClient.REQUESTS.getLast().options();
    assertEquals(RouteDetailsProfile.FAST, options.profile());
    assertTrue(options.sections().contains(RouteDetailsSection.TYPOLOGY));

    assertTrue(candidates().isEmpty());
    assertEquals(new Report(0, 0), backfill.runOnce());
    assertEquals(1, FakeRouteDetailsClient.REQUESTS.size(), "nothing left to ask");
  }

  @Test
  void onlyTracksWithASurfaceAndNoClasses_ofLiveRoutesNotPending_areTaken() {
    long older = oldTrack();
    long recent = oldTrack();
    route(); // no surface at all
    store(
        trackId(route()),
        TrackSurfaceDocument.unavailable(
            TrackSurfaceDocument.VERSION_ROUTE_DETAILS,
            "no-typology",
            1000,
            "bicycle",
            Instant.now()));
    store(trackId(route()), old().withRoadClasses(old().ways(), "ok"));
    Route pending = route();
    store(trackId(pending), old());
    Route deleted = route();
    store(trackId(deleted), old());
    QuarkusTransaction.requiringNew()
        .run(() -> {
          entityManager
              .createNativeStatement(
                  "update team_entities set elevation_state = 'PENDING' where id = ?1")
              .setParameter(1, pending.getId())
              .execute();
          entityManager
              .createNativeStatement("update team_entities set deleted = true where id = ?1")
              .setParameter(1, deleted.getId())
              .execute();
        });

    assertEquals(List.of(recent, older), candidates());
    assertEquals(2, QuarkusTransaction.requiringNew().call(repository::remaining));
  }

  @Test
  void aDocumentWrittenMeanwhile_isNotOverwritten() {
    long track = oldTrack();
    var plain = FakeRouteDetailsClient.segmentsOf;
    TrackSurfaceDocument newer =
        TrackSurfaceDocument.unavailable("no-typology", 1000, "bicycle", Instant.now());
    FakeRouteDetailsClient.segmentsOf =
        length -> {
          store(track, newer);
          return plain.apply(length);
        };

    assertEquals(new Report(0, 0), backfill.runOnce());

    assertEquals("no-typology", surfaces(track).reason());
  }

  @Test
  void aTransientFailure_endsThePass_withoutWritingAnything() {
    oldTrack();
    oldTrack();
    FakeRouteDetailsClient.failFast = true;

    assertEquals(new Report(0, 0), backfill.runOnce());

    assertEquals(1, FakeRouteDetailsClient.REQUESTS.size(), "the pass stopped at the first");
    assertEquals(2, candidates().size());
  }

  @Test
  void anAnswerWithoutSegments_marksTheTrack_andKeepsItsSurface() {
    long track = oldTrack();
    FakeRouteDetailsClient.segmentsOf = length -> null;

    assertEquals(new Report(1, 1), backfill.runOnce());

    TrackSurfaceDocument after = surfaces(track);
    assertEquals(TrackSurfaceDocument.ROAD_CLASSES_ERROR, after.roadClasses());
    assertEquals(old().ways(), after.ways());
    assertTrue(after.ok());
    assertTrue(candidates().isEmpty());
  }

  @Test
  void switchedOff_orWithAnEngineBefore120_noCallIsMade() {
    long track = oldTrack();

    FakeRouteDetailsClient.apiVersion = "1.19";
    assertEquals(new Report(0, 0), backfill.runOnce());
    FakeRouteDetailsClient.apiVersion = "1.20";
    backfill.setForTest(false, 120);
    assertEquals(new Report(0, 0), backfill.runOnce());

    assertTrue(FakeRouteDetailsClient.REQUESTS.isEmpty());
    assertNull(surfaces(track).roadClasses());
  }
}
