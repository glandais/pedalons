package fr.pedalons.service.route;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.route.ClimbData;
import fr.pedalons.domain.route.GpxTrack.TrackPoint;
import fr.pedalons.domain.route.NamedFeaturesDocument;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.Visibility;
import fr.pedalons.infrastructure.hibernate.JsonbMapper;
import fr.pedalons.repository.route.ClimbsBackfillRepository;
import fr.pedalons.repository.route.NamedFeaturesBackfillRepository;
import fr.pedalons.service.route.ClimbsBackfill.Report;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** docs/LEDGER_*.md API-352: the climbs of the tracks saved under an earlier detector. */
@QuarkusTest
class ClimbsBackfillTest extends AbstractBaseTest {

  @Inject ClimbsBackfill backfill;
  @Inject ClimbsBackfillRepository repository;
  @Inject NamedFeaturesBackfillRepository namedFeaturesRepository;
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
    backfill.setForTest(true, 200);
  }

  @AfterEach
  void restoreSwitches() {
    backfill.setForTest(false, 200);
  }

  /** 3 km at 3.3 %, 2.5 km flat, 10 km at 10 %: the case the earlier detector got wrong. */
  static List<TrackPoint> aClimbAheadOfAStrongerOne() {
    List<TrackPoint> points = new ArrayList<>();
    for (int d = 0; d <= 15_500; d += 100) {
      double ele = 200 + Math.min(d, 3_000) * 0.033 + Math.max(0, d - 5_500) * 0.10;
      points.add(new TrackPoint(45.0 + d / 111_195.0, 6.0, ele, d));
    }
    return points;
  }

  private Route route() {
    routeCount++;
    return dataService.createRoute(
        team,
        user,
        "Parcours " + routeCount,
        Visibility.PUBLIC,
        "LINESTRING(6 45,6 45.139)",
        aClimbAheadOfAStrongerOne());
  }

  /** A track as an earlier release left it: these climbs, no version. */
  private long oldTrack(List<ClimbData> climbs) {
    long track = route().getTracks().getFirst().getId();
    QuarkusTransaction.requiringNew()
        .run(() ->
            entityManager
                .createNativeStatement(
                    "update gpx_tracks set climbs = cast(?1 as jsonb), climbs_version = null,"
                        + " named_features = cast(?2 as jsonb) where id = ?3")
                .setParameter(1, JsonbMapper.INSTANCE.toString(climbs))
                .setParameter(
                    2, JsonbMapper.INSTANCE.toString(NamedFeaturesDocument.tooShort(Instant.now())))
                .setParameter(3, track)
                .execute());
    return track;
  }

  private List<ClimbData> climbs(long track) {
    return QuarkusTransaction.requiringNew()
        .call(() -> Objects.requireNonNull(repository.find(track)).climbs());
  }

  private List<Long> candidates() {
    return QuarkusTransaction.requiringNew().call(() -> repository.findCandidates(100));
  }

  private List<Long> namedFeaturesCandidates() {
    return QuarkusTransaction.requiringNew()
        .call(() -> namedFeaturesRepository.findCandidates(100))
        .stream()
        .map(NamedFeaturesBackfillRepository.Candidate::trackId)
        .toList();
  }

  @Test
  void theClimbTheEarlierDetectorDropped_isFound_andItsNameAskedAgain() {
    List<ClimbData> current = pipeline.climbsOf(aClimbAheadOfAStrongerOne());
    assertEquals(2, current.size());
    assertEquals(0, current.getFirst().startDist());
    long track = oldTrack(current.subList(1, 2));
    assertTrue(namedFeaturesCandidates().isEmpty());

    assertEquals(new Report(1, 1), backfill.runOnce());

    assertEquals(current, climbs(track));
    assertEquals(List.of(track), namedFeaturesCandidates());
    assertTrue(candidates().isEmpty());
    assertEquals(new Report(0, 0), backfill.runOnce());
  }

  @Test
  void theSameClimbs_areConfirmed_andTheirNamesKept() {
    long track = oldTrack(pipeline.climbsOf(aClimbAheadOfAStrongerOne()));

    assertEquals(new Report(1, 0), backfill.runOnce());

    assertTrue(namedFeaturesCandidates().isEmpty());
    assertTrue(candidates().isEmpty());
    assertEquals(2, climbs(track).size());
  }

  @Test
  void aNewTrack_isCurrent_andADeletedRouteIsLeftAlone() {
    route();
    oldTrack(List.of());
    QuarkusTransaction.requiringNew()
        .run(() ->
            entityManager
                .createNativeStatement(
                    "update team_entities set deleted = true where id in"
                        + " (select route_id from gpx_tracks where climbs_version is null)")
                .execute());

    assertTrue(candidates().isEmpty());
  }

  /** A save made between the read and the write wins. */
  @Test
  void aTrackSavedMeanwhile_isNotOverwritten() {
    long track = route().getTracks().getFirst().getId();
    List<ClimbData> before = climbs(track);

    assertEquals(
        List.of(false, false),
        QuarkusTransaction.requiringNew()
            .call(() ->
                List.of(
                    repository.replace(track, pipeline.climbsOf(aClimbAheadOfAStrongerOne())),
                    repository.confirm(track))));

    assertEquals(before, climbs(track));
  }

  @Test
  void switchedOff_nothingIsRead() {
    long track = oldTrack(List.of());
    backfill.setForTest(false, 200);

    assertEquals(new Report(0, 0), backfill.runOnce());

    assertEquals(List.of(track), candidates());
  }
}
