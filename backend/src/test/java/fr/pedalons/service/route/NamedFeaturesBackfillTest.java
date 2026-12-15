package fr.pedalons.service.route;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.route.GpxTrack;
import fr.pedalons.domain.route.NamedFeaturesDocument;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.Visibility;
import fr.pedalons.infrastructure.routedetails.FakeRouteDetailsClient;
import fr.pedalons.infrastructure.routedetails.RouteDetailsProfile;
import fr.pedalons.infrastructure.routedetails.RouteDetailsResponse.NamedFeature;
import fr.pedalons.infrastructure.routedetails.RouteDetailsSection;
import fr.pedalons.repository.route.GpxTrackRepository;
import fr.pedalons.repository.route.NamedFeaturesBackfillRepository;
import fr.pedalons.repository.route.NamedFeaturesBackfillRepository.Candidate;
import fr.pedalons.service.route.NamedFeaturesBackfill.Report;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * docs/LEDGER_*.md API-281: the catch-up of the named passes, saddles and peaks of the tracks saved
 * before they were asked for. The "old" tracks are routes written by the test helper, which has
 * none; no test reaches osm-route-details, the fake answers.
 */
@QuarkusTest
class NamedFeaturesBackfillTest extends AbstractBaseTest {

  @Inject NamedFeaturesBackfill backfill;
  @Inject NamedFeaturesBackfillRepository repository;
  @Inject GpxTrackRepository trackRepository;
  @Inject GpxPipeline pipeline;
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
    backfill.setForTest(false, 120);
  }

  @AfterEach
  void restoreSwitches() {
    backfill.setForTest(false, 120);
    pipeline.setNamedFeaturesEnabledForTest(true);
  }

  // ------------------------------------------------------------------ helpers

  private void on() {
    backfill.setForTest(true, 120);
  }

  private static void serveThePass() {
    FakeRouteDetailsClient.apiVersion = "1.18";
    FakeRouteDetailsClient.namedFeaturesOf =
        request ->
            List.of(
                new NamedFeature(
                    "pass",
                    "Col du Test",
                    null,
                    2115.0,
                    2116.0,
                    "mapterhorn",
                    "node",
                    42L,
                    null,
                    47.25,
                    -1.5,
                    5000,
                    10,
                    true,
                    true));
  }

  private Route route() {
    routeCount++;
    return dataService.createRoute(team, user, "Parcours " + routeCount);
  }

  private static long trackId(Route route) {
    return route.getTracks().getFirst().getId();
  }

  private void sql(String statement, Object... params) {
    QuarkusTransaction.requiringNew()
        .run(() -> {
          var query = entityManager.createNativeStatement(statement);
          for (int i = 0; i < params.length; i++) {
            query.setParameter(i + 1, params[i]);
          }
          query.execute();
        });
  }

  /** A document of version {@code v}, as a release would have written it. */
  private void setDocument(long trackId, int v, String status) {
    sql(
        "update gpx_tracks set named_features = cast(?1 as jsonb) where id = ?2",
        "{\"v\":" + v + ",\"at\":0,\"status\":\"" + status + "\",\"features\":[]}",
        trackId);
  }

  private NamedFeaturesDocument documentOf(long trackId) {
    return QuarkusTransaction.requiringNew()
        .call(() -> trackRepository.findById(trackId).getNamedFeatures());
  }

  private List<Long> candidateTracks() {
    return QuarkusTransaction.requiringNew()
        .call(() -> repository.findCandidates(100).stream().map(Candidate::trackId).toList());
  }

  // ------------------------------------------------------------------ who is a candidate

  @Test
  void candidates_areTheTracksWithoutADocumentOrWithAnOlderOne_mostRecentRouteFirst() {
    long first = trackId(route());
    long second = trackId(route());
    long current = trackId(route());
    long older = trackId(route());
    setDocument(current, NamedFeaturesDocument.VERSION, "ok");
    setDocument(older, NamedFeaturesDocument.VERSION - 1, "ok");

    assertEquals(List.of(older, second, first), candidateTracks());
    assertEquals(3, QuarkusTransaction.requiringNew().call(repository::remaining));
  }

  @Test
  void aPendingRoute_aDeletedOne_andOneOfADeletedTeam_areLeftAlone_aFastOneIsNot() {
    Route pending = route();
    Route fast = route();
    Route deleted = route();
    Route inDeletedTeam =
        dataService.createRoute(
            dataService.createTeam(user, "Other Team", "other-team", Visibility.PUBLIC),
            user,
            "Ailleurs");
    Route hd = route();
    sql("update team_entities set elevation_state = 'PENDING' where id = ?1", pending.getId());
    sql("update team_entities set elevation_state = 'FAST' where id = ?1", fast.getId());
    sql("update team_entities set elevation_state = 'HD' where id = ?1", hd.getId());
    sql("update team_entities set deleted = true where id = ?1", deleted.getId());
    sql(
        "update teams set deleted = true where id = (select team_id from team_entities where id ="
            + " ?1)",
        inDeletedTeam.getId());

    // A FAST route gave its HD catch-up up for good: nothing else will ever write its document
    assertEquals(Set.of(trackId(hd), trackId(fast)), Set.copyOf(candidateTracks()));
    assertEquals(2, QuarkusTransaction.requiringNew().call(repository::remaining));
  }

  // ------------------------------------------------------------------ a pass

  @Test
  void aPass_writesADocument_fromAFastCallOnTheStoredPoints() {
    serveThePass();
    long track = trackId(route());
    on();

    Report report = backfill.runOnce(Instant.now());

    assertEquals(new Report(1, 0), report);
    NamedFeaturesDocument document = documentOf(track);
    assertNotNull(document);
    assertEquals(NamedFeaturesDocument.STATUS_OK, document.status());
    assertEquals(NamedFeaturesDocument.VERSION, document.v());
    assertEquals("fast", document.profile());
    assertEquals("Col du Test", document.features().getFirst().name());
    assertEquals(1, FakeRouteDetailsClient.REQUESTS.size());
    var options = FakeRouteDetailsClient.REQUESTS.getLast().options();
    assertEquals(RouteDetailsProfile.FAST, options.profile());
    assertEquals(List.of(RouteDetailsSection.SUMMARY), options.sections());
    assertTrue(options.wantsNamedFeatures());
    assertTrue(candidateTracks().isEmpty());
    assertEquals(new Report(0, 0), backfill.runOnce(Instant.now()));
    assertEquals(1, FakeRouteDetailsClient.REQUESTS.size(), "nothing left to ask");
  }

  @Test
  void aDocumentWrittenMeanwhile_isNotOverwritten() {
    serveThePass();
    long track = trackId(route());
    var plain = FakeRouteDetailsClient.namedFeaturesOf;
    // A save (or the HD catch-up) writes the current document while the call is in flight
    FakeRouteDetailsClient.namedFeaturesOf =
        request -> {
          setDocument(track, NamedFeaturesDocument.VERSION, "ok");
          return plain.apply(request);
        };
    on();

    Report report = backfill.runOnce(Instant.now());

    assertEquals(new Report(0, 0), report);
    assertTrue(documentOf(track).features().isEmpty(), "the one written meanwhile stays");
  }

  @Test
  void aTransientFailure_endsThePass_withoutWritingAnything() {
    serveThePass();
    long first = trackId(route());
    long second = trackId(route());
    FakeRouteDetailsClient.failFast = true;
    on();

    Report report = backfill.runOnce(Instant.now());

    assertEquals(new Report(0, 0), report);
    assertEquals(1, FakeRouteDetailsClient.REQUESTS.size(), "the pass stopped at the first");
    assertNull(documentOf(first));
    assertNull(documentOf(second));
    assertEquals(2, candidateTracks().size(), "both are tried again by the next pass");
  }

  @Test
  void anUnusableTrack_isMarkedAsError_andNeverTakenAgain() {
    serveThePass();
    // Two stored points at the same place: nothing to send, whatever their cumulative distance says
    long track =
        trackId(
            dataService.createRoute(
                team,
                user,
                "Immobile",
                Visibility.PUBLIC,
                "LINESTRING(-1.55 47.2,-1.45 47.3)",
                List.of(
                    new GpxTrack.TrackPoint(47.2, -1.55, 500.0, 0.0),
                    new GpxTrack.TrackPoint(47.2, -1.55, 500.0, 10000.0))));
    on();

    Report report = backfill.runOnce(Instant.now());

    assertEquals(new Report(1, 1), report);
    assertEquals(NamedFeaturesDocument.STATUS_ERROR, documentOf(track).status());
    assertTrue(candidateTracks().isEmpty());
    int calls = FakeRouteDetailsClient.REQUESTS.size();
    assertEquals(new Report(0, 0), backfill.runOnce(Instant.now()));
    assertEquals(calls, FakeRouteDetailsClient.REQUESTS.size());
  }

  @Test
  void noListWhileTheServiceStillServesThem_marksTheTrackAsError_andTheNextOneIsTried() {
    serveThePass();
    var plain = FakeRouteDetailsClient.namedFeaturesOf;
    long first = trackId(route());
    long second = trackId(route());
    // The most recent route comes first; its list is lost (a stitching failure), the other's is
    // fine
    FakeRouteDetailsClient.namedFeaturesOf = request -> null;
    on();

    Report report = backfill.runOnce(Instant.now());

    assertEquals(new Report(2, 2), report);
    assertEquals(NamedFeaturesDocument.STATUS_ERROR, documentOf(first).status());
    assertEquals(NamedFeaturesDocument.STATUS_ERROR, documentOf(second).status());
    FakeRouteDetailsClient.namedFeaturesOf = plain;
  }

  // ------------------------------------------------------------------ nothing to do

  @Test
  void switchedOff_noCallIsMade() {
    serveThePass();
    long track = trackId(route());

    assertEquals(new Report(0, 0), backfill.runOnce(Instant.now()));

    assertTrue(FakeRouteDetailsClient.REQUESTS.isEmpty());
    assertNull(documentOf(track));
  }

  @Test
  void aServiceWithoutNamedFeatures_noCallIsMade() {
    long track = trackId(route());
    on();

    // Api 1.7
    assertEquals(new Report(0, 0), backfill.runOnce(Instant.now()));
    // Api 1.18 without its table
    FakeRouteDetailsClient.apiVersion = "1.18";
    FakeRouteDetailsClient.namedFeaturesEnabled = false;
    assertEquals(new Report(0, 0), backfill.runOnce(Instant.now()));
    // The switch of the pipeline
    FakeRouteDetailsClient.namedFeaturesEnabled = true;
    pipeline.setNamedFeaturesEnabledForTest(false);
    assertEquals(new Report(0, 0), backfill.runOnce(Instant.now()));

    assertTrue(FakeRouteDetailsClient.REQUESTS.isEmpty());
    assertNull(documentOf(track));
  }

  @Test
  void thePace_isTheHourlyCapOverTwelvePasses_atLeastOne() {
    backfill.setForTest(true, 120);
    assertEquals(10, backfill.batch());
    backfill.setForTest(true, 1);
    assertEquals(1, backfill.batch());
    backfill.setForTest(true, 30);
    assertEquals(3, backfill.batch());
  }
}
