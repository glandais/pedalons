package fr.pedalons.service.elevation;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.asset.TrackExtent;
import fr.pedalons.domain.gpx.GpxPreview;
import fr.pedalons.domain.route.ElevationRefresh;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.routes.request.RouteRequest;
import fr.pedalons.dto.routes.response.RouteDto;
import fr.pedalons.enums.SurfaceType;
import fr.pedalons.enums.TeamTier;
import fr.pedalons.enums.Visibility;
import fr.pedalons.repository.route.ElevationRefreshRepository;
import fr.pedalons.service.gpx.GpxPreviewService;
import fr.pedalons.service.route.RouteService;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.thumbnail.MapThumbnailRenderer;
import fr.pedalons.service.weather.WeatherDemandWake;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.InjectMock;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.mockito.InjectSpy;
import jakarta.inject.Inject;
import java.awt.image.BufferedImage;
import java.io.File;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * docs/LEDGER_*.md API-236: the HD recompute of a track saved by the Illimitée plan (a route of an
 * {@code UNLOCKED} team, a GPX-tool preview of who organizes or administers one) is due at once;
 * the Essentielle plan, and a plain member of an Illimitée team, keep the quiet period. The wake-up
 * is off in the tests: they call the worker themselves.
 */
@QuarkusTest
class ImmediateTrackProcessingTest extends AbstractResourceTest {

  private static final Path EXAMPLE = new File("src/test/resources/example.gpx").toPath();

  @InjectMock MapThumbnailRenderer renderer;

  @Inject RouteService routeService;
  @Inject GpxPreviewService previewService;
  @Inject ElevationRefreshService service;
  @Inject ElevationRefreshWorker worker;
  @Inject ElevationRefreshRepository refreshRepository;
  @Inject PedalonsQueryContext queryContext;
  @Inject DomainResolver domainResolver;
  @Inject jakarta.persistence.EntityManager em;

  @InjectSpy WeatherDemandWake demandWake;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    domainResolver.setDomainForTest(domain);
    try {
      doAnswer(
              invocation -> {
                File output = invocation.getArgument(0);
                ImageIO.write(new BufferedImage(1, 1, BufferedImage.TYPE_INT_RGB), "png", output);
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
    service.setAsyncHdEnabledForTest(true);
  }

  @AfterEach
  void restore() {
    dataService.setTeamTier(team1, TeamTier.FREE);
    service.setAsyncHdEnabledForTest(true);
  }

  private RouteDto createRoute() {
    queryContext.setUserForTest(user1);
    return routeService.createRoute(
        team1Slug,
        new RouteRequest(
            "Boucle",
            MediaDto.builder().markdown("Parcours").build(),
            SurfaceType.ROAD,
            Visibility.PUBLIC,
            null),
        EXAMPLE);
  }

  private ElevationRefresh routeRefresh(RouteDto route) {
    return QuarkusTransaction.requiringNew()
        .call(() -> refreshRepository.findByRouteId(TsidUtils.toLong(route.id())).orElse(null));
  }

  private ElevationRefresh previewRefresh(GpxPreview preview) {
    return QuarkusTransaction.requiringNew()
        .call(() -> refreshRepository.findByPreviewId(preview.getId()).orElse(null));
  }

  private GpxPreview createPreviewAs(fr.pedalons.domain.user.User user) {
    queryContext.setUserForTest(user);
    return previewService.create(EXAMPLE, "example.gpx");
  }

  @Test
  void route_ofUnlockedTeam_isDueAtOnce() {
    dataService.setTeamTier(team1, TeamTier.UNLOCKED);

    ElevationRefresh request = routeRefresh(createRoute());

    assertNotNull(request);
    assertTrue(!request.getDueAt().isAfter(Instant.now()), "due now, no quiet period");
  }

  @Test
  void route_ofFreeTeam_waitsForTheQuietPeriod() {
    ElevationRefresh request = routeRefresh(createRoute());

    assertNotNull(request);
    assertTrue(request.getDueAt().isAfter(Instant.now().plus(Duration.ofSeconds(60))));
  }

  @Test
  void drain_processesTheDueRequest() {
    dataService.setTeamTier(team1, TeamTier.UNLOCKED);
    RouteDto route = createRoute();

    worker.drain();

    assertNull(routeRefresh(route), "the request was served and removed");
  }

  @Test
  void preview_ofAnOrganizerOfAnUnlockedTeam_isDueAtOnce() {
    dataService.setTeamTier(team1, TeamTier.UNLOCKED);

    ElevationRefresh request = previewRefresh(createPreviewAs(user2));

    assertNotNull(request);
    assertTrue(!request.getDueAt().isAfter(Instant.now()));
  }

  @Test
  void preview_ofAMemberOfAnUnlockedTeam_waitsForTheQuietPeriod() {
    dataService.setTeamTier(team1, TeamTier.UNLOCKED);

    ElevationRefresh request = previewRefresh(createPreviewAs(user3));

    assertNotNull(request);
    assertTrue(request.getDueAt().isAfter(Instant.now().plus(Duration.ofSeconds(60))));
  }

  @Test
  void preview_ofAFreeTeamOrganizer_waitsForTheQuietPeriod() {
    ElevationRefresh request = previewRefresh(createPreviewAs(user2));

    assertNotNull(request);
    assertTrue(request.getDueAt().isAfter(Instant.now().plus(Duration.ofSeconds(60))));
  }

  /** Dates the preview for tomorrow, as a save with a departure would, and makes its request due. */
  private void datedAndDue(GpxPreview preview) {
    QuarkusTransaction.requiringNew()
        .run(() -> {
          em.find(GpxPreview.class, preview.getId())
              .setDepartureAt(Instant.now().plus(Duration.ofDays(1)));
          refreshRepository.update(
              "dueAt = ?1 where preview.id = ?2", Instant.now().minusSeconds(1), preview.getId());
        });
  }

  /**
   * The HD write of a dated preview of who organizes an Illimitée team asks for its forecast again:
   * the new profile moves forecast points between altitude bands (docs/LEDGER_*.md API-240).
   */
  @Test
  void hdWrite_ofADatedPreview_ofAnUnlockedTeamOrganizer_plansItsWeatherAgain() {
    dataService.setTeamTier(team1, TeamTier.UNLOCKED);
    GpxPreview preview = createPreviewAs(user2);
    datedAndDue(preview);

    worker.drain();

    assertNull(previewRefresh(preview), "the HD profile was written");
    verify(demandWake).previewAfterCommit(preview.getId());
  }

  @Test
  void hdWrite_ofAnUndatedPreview_plansNoWeather() {
    dataService.setTeamTier(team1, TeamTier.UNLOCKED);
    GpxPreview preview = createPreviewAs(user2);

    worker.drain();

    assertNull(previewRefresh(preview), "the HD profile was written");
    verify(demandWake, never()).previewAfterCommit(anyLong());
  }

  @Test
  void hdWrite_ofADatedPreview_ofAPlainMember_leavesItToThePlanner() {
    dataService.setTeamTier(team1, TeamTier.UNLOCKED);
    GpxPreview preview = createPreviewAs(user3);
    datedAndDue(preview);

    worker.drain();

    assertNull(previewRefresh(preview), "the HD profile was written");
    verify(demandWake, never()).previewAfterCommit(anyLong());
  }
}
