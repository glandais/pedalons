package fr.pedalons.service.route.network;

import fr.pedalons.common.GeoPoint;
import fr.pedalons.common.exception.ConflictException;
import fr.pedalons.domain.team.Team;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.routes.request.RouteGeneratorRequest;
import fr.pedalons.dto.routes.request.RouteLineageRequest;
import fr.pedalons.dto.routes.request.RouteRequest;
import fr.pedalons.dto.routes.request.SaveGeneratedRouteRequest;
import fr.pedalons.dto.routes.request.SaveRetouchedRouteRequest;
import fr.pedalons.dto.routes.response.GeneratedRouteDto;
import fr.pedalons.dto.routes.response.RetouchedRouteDto;
import fr.pedalons.dto.routes.response.RouteDto;
import fr.pedalons.dto.routes.response.RouteRetouchResponse;
import fr.pedalons.enums.RouteGeneratorType;
import fr.pedalons.enums.SurfaceType;
import fr.pedalons.enums.Visibility;
import fr.pedalons.service.route.GpxLimits;
import fr.pedalons.service.route.RouteService;
import fr.pedalons.service.route.planner.PolylineCodec;
import fr.pedalons.service.router.PlannerAccess;
import fr.pedalons.service.security.annotation.Logged;
import fr.pedalons.service.team.TeamService;
import io.quarkus.narayana.jta.QuarkusTransaction;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.util.ArrayList;
import java.util.List;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;

/**
 * Saves a proposal of the generator or of a retouch as a route (docs/LEDGER_*.md API-308). The
 * server computes the proposals again from the request the client gives and keeps the one whose
 * fingerprint matches: the geometry stored is never one a client supplied. Not transactional: no
 * connection is held while the engine computes; the save itself is {@link
 * RouteService#createRoute}, which counts a planner save exactly as the site's save does.
 */
@ApplicationScoped
public class RouteProposalSaveService {
  private static final Logger LOG = Logger.getLogger(RouteProposalSaveService.class);

  @Inject RouteGeneratorService generatorService;
  @Inject RouteRetouchService retouchService;
  @Inject PlannerAccess plannerAccess;
  @Inject RouteService routeService;
  @Inject TeamService teamService;

  @Logged
  public RouteDto saveGenerated(String teamSlug, SaveGeneratedRouteRequest request) {
    RouteGeneratorRequest generation = request.generation();
    // Every right, the quota and the window of requests are those of the generation itself
    List<GeneratedRouteDto> candidates =
        generatorService.generate(teamSlug, generation).candidates();
    GeneratedRouteDto chosen =
        candidates.stream()
            .filter(c -> c.fingerprint().equals(request.fingerprint()))
            .findFirst()
            .orElseThrow(() -> changed(teamSlug));
    SurfaceType surface =
        request.surfaceType() != null
            ? request.surfaceType()
            : SurfaceType.valueOf(
                (generation.type() == null ? RouteGeneratorType.ROAD : generation.type()).name());
    return routeService.createRoute(
        teamSlug,
        new RouteRequest(
            request.name(),
            new MediaDto("", null),
            surface,
            visibility(teamSlug, request.visibility(), null),
            points(chosen.polyline()),
            null,
            null,
            null,
            false,
            null,
            null),
        null);
  }

  @Logged
  public RouteDto saveRetouched(
      String teamSlug, String routeSlug, SaveRetouchedRouteRequest request) {
    // Rights first, as retouch() does: a non-member learns nothing about the route
    plannerAccess.check(teamSlug);
    // A redirected slug is followed here: the lineage reads the canonical one only
    Team team = teamService.getTeam(teamSlug);
    var source =
        QuarkusTransaction.requiringNew()
            .call(() -> {
              var route = routeService.findBySlug(team, routeSlug);
              return new Source(route.getSlug(), route.getSurfaceType(), route.getVisibility());
            });
    RouteRetouchResponse answer = retouchService.retouch(teamSlug, routeSlug, request.retouch());
    RetouchedRouteDto chosen =
        answer.candidates().stream()
            .filter(c -> c.fingerprint().equals(request.fingerprint()))
            .findFirst()
            .orElseThrow(() -> changed(teamSlug));
    SurfaceType surface =
        request.surfaceType() != null
            ? request.surfaceType()
            : source.surface() != null ? source.surface() : SurfaceType.ROAD;
    return routeService.createRoute(
        teamSlug,
        new RouteRequest(
            request.name(),
            new MediaDto("", null),
            surface,
            visibility(teamSlug, request.visibility(), source.visibility()),
            points(chosen.polyline()),
            null,
            null,
            null,
            false,
            new RouteLineageRequest(
                source.slug(), (float) (chosen.keptShare() * answer.originalDistanceM())),
            null),
        null);
  }

  private record Source(
      String slug, @Nullable SurfaceType surface, @Nullable Visibility visibility) {}

  private ConflictException changed(String teamSlug) {
    LOG.warnf("Route proposal no longer among the proposals again computed (team %s)", teamSlug);
    return new ConflictException(ErrorCode.ROUTE_PROPOSAL_CHANGED);
  }

  /**
   * The rule of the ride sheet: never PUBLIC by default. A variant of a route kept for the team
   * stays for the team: its track is mostly the source's, so it must not become readable by link
   * (the person saving through an agent sees no form that shows the visibility).
   */
  private Visibility visibility(
      String teamSlug, @Nullable Visibility asked, @Nullable Visibility source) {
    if (asked != null) {
      return asked;
    }
    if (source == Visibility.TEAM) {
      return Visibility.TEAM;
    }
    return teamService.getTeam(teamSlug).getVisibility() == Visibility.TEAM
        ? Visibility.TEAM
        : Visibility.PUBLIC_UNLISTED;
  }

  private static List<GeoPoint> points(String polyline) {
    double[][] lonLat = PolylineCodec.decode2(polyline, GpxLimits.MAX_PLANNER_POINTS);
    List<GeoPoint> out = new ArrayList<>(lonLat.length);
    for (double[] p : lonLat) {
      out.add(new GeoPoint(p[0], p[1]));
    }
    return out;
  }
}
