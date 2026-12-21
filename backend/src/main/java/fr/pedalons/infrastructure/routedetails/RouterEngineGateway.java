package fr.pedalons.infrastructure.routedetails;

import fr.pedalons.infrastructure.json.ExternalJson;
import fr.pedalons.infrastructure.routedetails.RouteGeneratorException.Kind;
import fr.pedalons.infrastructure.routedetails.RouteGeneratorGateway.Call;
import fr.pedalons.infrastructure.routedetails.RouteGeneratorGateway.Exchange;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.time.Duration;
import java.util.Optional;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jspecify.annotations.Nullable;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;

/**
 * The point to point engine of osm-route-details (api 1.15, {@code POST /v1/router/route}) for the
 * route planner (plan docs/plans/archive/2026-11-23-itineraire-velo-osm.md, lot 3). It rides on {@link
 * RouteGeneratorGateway}: same url, same namespace key, same problems of RFC 9457, same {@code
 * Ord-Team} header. A call without a team carries neither header (the engine then routes on the
 * common taste); the key is only read when there is a team.
 *
 * <p>Faked in tests by overriding {@link #send} and {@link #offered}, as the generator is.
 * Never logs the key, a team or a coordinate.
 */
@ApplicationScoped
public class RouterEngineGateway {

  @ConfigProperty(name = "pedalons.router-engine.enabled", defaultValue = "true")
  boolean enabled;

  @ConfigProperty(name = "pedalons.router-engine.timeout", defaultValue = "PT6S")
  Duration timeout;

  @ConfigProperty(name = "pedalons.router-engine.cursor", defaultValue = "0.25")
  double cursor;

  @Inject @ExternalJson ObjectMapper mapper;
  @Inject RouteDetailsGateway routeDetails;
  @Inject RouteGeneratorGateway generator;

  /** The kill switch of the configuration. */
  public boolean switchedOn() {
    return enabled;
  }

  /**
   * The longest leg, as the crow flies in metres, the engine calculates ({@code
   * capabilities.router.crow_m_max}); empty when it does not say. Read from the cached
   * capabilities, never afresh.
   */
  public Optional<Double> crowMaxM() {
    return routeDetails
        .capabilities()
        .map(RouteDetailsCapabilities::router)
        .map(RouteDetailsCapabilities.RouterSection::crowMMax);
  }

  /**
   * Whether the engine accepts {@code use_roads} / {@code use_roads_neutral} ({@code
   * capabilities.router.use_roads}, api 1.16): an older engine refuses any unknown field, so they
   * are only sent when this is true. Read from the cached capabilities, never afresh.
   */
  public boolean acceptsUseRoads() {
    return routeDetails
        .capabilities()
        .map(RouteDetailsCapabilities::router)
        .map(RouteDetailsCapabilities.RouterSection::useRoads)
        .orElse(false);
  }

  /**
   * Whether the engine accepts {@code avoid_main_roads} ({@code
   * capabilities.router.avoid_main_roads}, api 1.16); same rule as {@link #acceptsUseRoads()}.
   */
  public boolean acceptsAvoidMainRoads() {
    return routeDetails
        .capabilities()
        .map(RouteDetailsCapabilities::router)
        .map(RouteDetailsCapabilities.RouterSection::avoidMainRoads)
        .orElse(false);
  }

  /**
   * Whether the engine can be asked: switched on, a namespace key configured, and the cached
   * capabilities announce {@code router.enabled}. Never calls the service afresh, never throws.
   */
  public boolean offered() {
    if (!enabled || !generator.configured()) {
      return false;
    }
    Optional<RouteDetailsCapabilities> capabilities = routeDetails.capabilities();
    return capabilities.isPresent() && capabilities.get().routerEnabled();
  }

  /**
   * {@code POST /v1/router/route}.
   *
   * @param team the team's TSID, or null for a planner without a team
   * @param rideType {@code road}, {@code gravel} or {@code mtb}
   * @param useRoads the traffic setting asked for, or null to send none (an engine that does not
   *     accept it)
   * @param avoidMainRoads {@code true} to send {@code avoid_main_roads}; null to send nothing
   *     (never {@code false})
   * @param useRoadsNeutral the profile's own setting, for which the engine changes nothing; null
   *     exactly when {@code useRoads} is
   * @throws RouteGeneratorException the service's refusal, no answer, or an unreadable answer
   */
  public RouterEngineV1.Response route(
      @Nullable String team,
      double fromLat,
      double fromLon,
      double toLat,
      double toLon,
      String rideType,
      @Nullable Double useRoads,
      @Nullable Double useRoadsNeutral,
      @Nullable Boolean avoidMainRoads) {
    byte[] body;
    try {
      body =
          mapper.writeValueAsBytes(
              new RouterEngineV1.Request(
                  new RouterEngineV1.Point(fromLat, fromLon),
                  new RouterEngineV1.Point(toLat, toLon),
                  rideType,
                  cursor,
                  useRoads,
                  useRoadsNeutral,
                  avoidMainRoads));
    } catch (JacksonException e) {
      throw RouteGeneratorException.of(Kind.UNEXPECTED, e);
    }
    return read(
        send(
            new Call(
                "POST", "/v1/router/route", generator.routerHeaders(team), body, null, timeout)));
  }

  /**
   * Whether the engine can fit a line on its graph: {@link #offered()} and its cached capabilities
   * announce {@code router.match} enabled (api 1.19). An older engine refuses the route, so nothing
   * is sent without it. Never calls the service afresh, never throws.
   */
  public boolean matchOffered() {
    return offered()
        && routeDetails
            .capabilities()
            .filter(RouteDetailsCapabilities::routerMatchEnabled)
            .isPresent();
  }

  /** The bounds {@code router.match} announces, empty when the engine does not say. */
  public Optional<RouteDetailsCapabilities.MatchSection> matchSection() {
    return routeDetails
        .capabilities()
        .map(RouteDetailsCapabilities::router)
        .map(RouteDetailsCapabilities.RouterSection::match);
  }

  /**
   * {@code POST /v1/router/match} (api 1.19): the line, already in the wanted direction, fitted on
   * the graph. No team: the fit does not depend on a taste, so neither header is sent. Never logs
   * the line.
   *
   * @param polyline the line, precision 6, latitude then longitude
   * @param rideType {@code road}, {@code gravel} or {@code mtb}
   * @param callTimeout how long this call may wait for the answer
   * @throws RouteGeneratorException the service's refusal, no answer, or an unreadable answer
   */
  public RouterEngineV1.MatchResponse match(
      String polyline, String rideType, Duration callTimeout) {
    byte[] body;
    try {
      body = mapper.writeValueAsBytes(new RouterEngineV1.MatchRequest(polyline, rideType));
    } catch (JacksonException e) {
      throw RouteGeneratorException.of(Kind.UNEXPECTED, e);
    }
    Exchange answer =
        send(
            new Call(
                "POST",
                "/v1/router/match",
                generator.routerHeaders(null),
                body,
                null,
                callTimeout));
    try {
      RouterEngineV1.MatchResponse value =
          mapper.readValue(answer.body(), RouterEngineV1.MatchResponse.class);
      if (value == null) {
        throw RouteGeneratorException.of(Kind.UNEXPECTED, null);
      }
      return value;
    } catch (JacksonException e) {
      throw RouteGeneratorException.of(Kind.UNEXPECTED, e);
    }
  }

  /** The seam the test fake overrides: one call, an error answer thrown as a classified exception. */
  Exchange send(Call call) {
    return generator.call(call);
  }

  private RouterEngineV1.Response read(Exchange answer) {
    try {
      RouterEngineV1.Response value =
          mapper.readValue(answer.body(), RouterEngineV1.Response.class);
      if (value == null) {
        throw RouteGeneratorException.of(Kind.UNEXPECTED, null);
      }
      return value;
    } catch (JacksonException e) {
      throw RouteGeneratorException.of(Kind.UNEXPECTED, e);
    }
  }
}
