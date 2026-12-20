package fr.pedalons.service.route.network;

import fr.pedalons.common.GeoDistance;
import fr.pedalons.common.GeoPoint;
import fr.pedalons.common.exception.BusinessException;
import fr.pedalons.domain.place.Place;
import fr.pedalons.domain.route.RouteGeneratorCatalogEntry;
import fr.pedalons.domain.team.Team;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.error.ErrorValidationDetails;
import fr.pedalons.dto.error.FieldError;
import fr.pedalons.dto.routes.response.BoundsDto;
import fr.pedalons.dto.routes.response.GeneratedRouteDto;
import fr.pedalons.dto.routes.response.RouteGeneratorCatalogEntryDto;
import fr.pedalons.dto.routes.response.RouteGeneratorCatalogResponse;
import fr.pedalons.enums.RouteGeneratorType;
import fr.pedalons.repository.route.RouteGeneratorCatalogRepository;
import fr.pedalons.service.limits.PlannerQuota;
import fr.pedalons.service.router.PlannerAccess;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.annotation.Logged;
import fr.pedalons.service.team.TeamService;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.geolatte.geom.G2D;
import org.geolatte.geom.Point;
import org.jspecify.annotations.Nullable;

/**
 * Serves the route generator's nightly catalog (docs/LEDGER_*.md API-207, lot 7) to the members
 * who may generate: the rights of the generation (planner access first, so a non-member learns
 * nothing; the switch; the team's quota of the month), but neither the rate limit nor a count,
 * since nothing is computed. Every row is the team's own, generated from its own overlay, and the
 * read is bound to the team and to the current domain: no route of another team ever comes out.
 */
@ApplicationScoped
public class RouteGeneratorCatalogService {

  /** Beyond this, the start stored with a row is not the team's start any more. */
  static final double START_MOVED_M = 200;

  static final double MIN_KM = 10;
  static final double MAX_KM = 200;

  @Inject PlannerAccess plannerAccess;
  @Inject PedalonsQueryContext pedalonsContext;
  @Inject TeamService teamService;
  @Inject PlannerQuota plannerQuota;
  @Inject RouteGeneratorCatalogRepository repository;
  @Inject RouteGeneratorCatalogJob job;

  @ConfigProperty(name = "pedalons.route-generator.enabled", defaultValue = "true")
  boolean generatorEnabled;

  @Logged
  @Transactional
  public RouteGeneratorCatalogResponse catalog(
      String teamSlug, @Nullable RouteGeneratorType type, @Nullable Double distanceKm) {
    plannerAccess.check(teamSlug);
    if (!generatorEnabled) {
      throw new BusinessException(ErrorCode.ROUTE_PLANNER_DISABLED);
    }
    Team team = teamService.getTeam(teamSlug);
    plannerQuota.requireTeamRoom(team);

    double asked = distanceKm == null ? RouteGeneratorCatalogJob.defaultKm() : distanceKm;
    if (!(asked >= MIN_KM && asked <= MAX_KM)) {
      throw new BusinessException(
          ErrorCode.VALIDATION,
          new ErrorValidationDetails(
              List.of(new FieldError("distanceKm", "must be between 10 and 200"))),
          null);
    }
    RouteGeneratorType rideType = type == null ? RouteGeneratorType.ROAD : type;
    int band = nearest(job.distancesKm(), asked);
    GeoPoint start = startOf(team);
    if (!job.enabled() || rideType == RouteGeneratorType.MTB || start == null) {
      return new RouteGeneratorCatalogResponse(rideType, band, start, null, List.of());
    }
    List<RouteGeneratorCatalogEntry> rows =
        repository.cells(team.getId(), pedalonsContext.getDomainId(), rideType, band).stream()
            .filter(r ->
                GeoDistance.haversineMeters(
                        r.getStartLat(), r.getStartLon(), start.lat(), start.lng())
                    <= START_MOVED_M)
            .sorted(Comparator.comparing(RouteGeneratorCatalogEntry::getBearing))
            .toList();
    Instant preparedAt =
        rows.stream()
            .map(RouteGeneratorCatalogEntry::getPreparedAt)
            .min(Comparator.naturalOrder())
            .orElse(null);
    return new RouteGeneratorCatalogResponse(
        rideType,
        band,
        start,
        preparedAt,
        rows.stream()
            .map(r -> new RouteGeneratorCatalogEntryDto(r.getBearing(), toDto(r)))
            .toList());
  }

  /** The band nearest {@code km}; the shorter one on a tie. */
  static int nearest(List<Integer> bands, double km) {
    int best = bands.getFirst();
    for (int b : bands) {
      if (Math.abs(b - km) < Math.abs(best - km)) {
        best = b;
      }
    }
    return best;
  }

  /** The default start place's position, otherwise the team's location; null without either. */
  static @Nullable GeoPoint startOf(Team team) {
    Place place = team.getDefaultStartPlace();
    Point<G2D> p = place == null ? null : place.getGeometry();
    if (p == null) {
      p = team.getGeometry();
    }
    return p == null ? null : new GeoPoint(p.getPosition().getLon(), p.getPosition().getLat());
  }

  private static GeneratedRouteDto toDto(RouteGeneratorCatalogEntry r) {
    return new GeneratedRouteDto(
        r.getPolyline(),
        ProposalFingerprint.of(r.getPolyline()),
        r.getDistanceM(),
        r.getAscentM(),
        r.getDescentM(),
        r.getBearingDeviationDeg(),
        r.getTeamShare(),
        r.getUnpavedShare(),
        r.getUnpavedTarget(),
        r.getUnpavedTargetReached(),
        r.getSharedM(),
        r.getCrossings(),
        new BoundsDto(r.getMinLon(), r.getMinLat(), r.getMaxLon(), r.getMaxLat()));
  }
}
