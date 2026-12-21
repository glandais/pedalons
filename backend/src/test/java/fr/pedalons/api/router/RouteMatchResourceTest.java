package fr.pedalons.api.router;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.verifyNoInteractions;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.infrastructure.routedetails.FakeRouteDetailsClient;
import fr.pedalons.infrastructure.routedetails.FakeRouterEngineGateway;
import fr.pedalons.infrastructure.routedetails.RouteDetailsCapabilities;
import fr.pedalons.infrastructure.valhalla.StadiaMapsClient;
import fr.pedalons.service.route.GpxLimits;
import fr.pedalons.service.route.planner.PolylineCodec;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.InjectMock;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.path.json.JsonPath;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.ws.rs.core.MediaType;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;
import org.eclipse.microprofile.rest.client.inject.RestClient;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import tools.jackson.databind.ObjectMapper;

/**
 * {@code POST /api/router/match} (ledger {@code API-317}): lines fitted on the graph of the engine
 * of osm-route-details. Neither it nor Stadia Maps is reached: the engine is a fake, Stadia Maps a
 * mock that must never be called.
 */
@QuarkusTest
class RouteMatchResourceTest extends AbstractResourceTest {

  @InjectMock @RestClient StadiaMapsClient stadiaMapsClient;

  @Inject EntityManager em;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    Mockito.reset(stadiaMapsClient);
    FakeRouterEngineGateway.reset();
    FakeRouteDetailsClient.reset();
    dataService.setDomainEnableGpxPlanner(domain, true);
  }

  // ==================== Helpers ====================

  /** 11 points about 100 m apart heading east at {@code lat}: a line a client would send. */
  private static String sent(double lat) {
    double[][] points = new double[11][];
    for (int i = 0; i < points.length; i++) {
      points[i] = new double[] {4.83 + 0.0013 * i, lat};
    }
    return PolylineCodec.encode2(points);
  }

  /** A zigzag of 21 points about 235 m apart, which survives the pipeline, at {@code lat}. */
  private static double[][] zigzagPoints(double lat) {
    double[][] points = new double[21][];
    for (int i = 0; i < points.length; i++) {
      points[i] = new double[] {4.83 + 0.001 * i, lat + (i % 2) * 0.002};
    }
    return points;
  }

  private void engineMatches(String flagsJson) {
    FakeRouterEngineGateway.offered = true;
    FakeRouterEngineGateway.acceptsMatch = true;
    FakeRouterEngineGateway.responder =
        () ->
            FakeRouterEngineGateway.answer(
                200,
                "application/json",
                FakeRouterEngineGateway.matchBody(
                    PolylineCodec.encode2(zigzagPoints(45.80)), flagsJson));
  }

  private static String body(String profile, String teamSlug, List<String> lines) {
    return "{\"profile\": "
        + (profile == null ? "null" : "\"" + profile + "\"")
        + (teamSlug == null ? "" : ", \"teamSlug\": \"" + teamSlug + "\"")
        + ", \"lines\": ["
        + lines.stream()
            .map(l -> "\"" + l.replace("\\", "\\\\") + "\"")
            .collect(Collectors.joining(","))
        + "]}";
  }

  private ValidatableResponse post(String user, String json) {
    var spec = given();
    if (user != null) {
      spec = spec.auth().oauth2(getAccessToken(user));
    }
    return spec.contentType(MediaType.APPLICATION_JSON)
        .body(json)
        .when()
        .post("/api/router/match")
        .then();
  }

  private ValidatableResponse match(String profile, String... lines) {
    return post(USER1, body(profile, null, List.of(lines)));
  }

  private long dailyCalls() {
    Object calls =
        QuarkusTransaction.requiringNew()
            .call(() ->
                em.createNativeQuery(
                        "select coalesce(sum(calls), 0) from router_daily_calls"
                            + " where user_id = :userId",
                        Object.class)
                    .setParameter("userId", user1.getId())
                    .getSingleResult());
    return ((Number) calls).longValue();
  }

  private ValidatableResponse engines(String user) {
    return given().auth().oauth2(getAccessToken(user)).when().get("/api/router/engines").then();
  }

  // ==================== The answer ====================

  @Test
  void match_shouldReturnTheTrackAsAnImportedOneAndNeverCallStadia() {
    engineMatches("[]");

    JsonPath json =
        match("BIKE", sent(45.78))
            .statusCode(200)
            .body("elevationFallback", equalTo(false))
            .body("tracks.size()", equalTo(1))
            .body("tracks[0].flags.size()", equalTo(0))
            .extract()
            .jsonPath();

    double[][] line =
        PolylineCodec.decode2(json.getString("tracks[0].track.line"), GpxLimits.MAX_PLANNER_POINTS);
    assertEquals(45.80, line[0][1], 0.01);
    // The shape is the engine's raw geometry, 21 points, as the import carries it
    double[][] shape =
        PolylineCodec.decode2(
            json.getString("tracks[0].track.shape"), GpxLimits.MAX_PLANNER_POINTS);
    assertEquals(21, shape.length);
    assertEquals(4.83, shape[0][0], 1e-6);
    assertTrue(json.getDouble("tracks[0].track.dist") > 4000.0);
    verifyNoInteractions(stadiaMapsClient);
    assertEquals(1, FakeRouterEngineGateway.CALLS.size());
    assertEquals("/v1/router/match", FakeRouterEngineGateway.CALLS.getFirst().path());
  }

  @Test
  void match_shouldSendTheLineAndTheRideTypeOnly_withoutTeamHeaders() throws Exception {
    engineMatches("[]");
    String line = sent(45.78);

    post(USER1, body("GRAVEL", team1Slug, List.of(line))).statusCode(200);

    var seen = FakeRouterEngineGateway.CALLS.getFirst();
    var sentBody = new ObjectMapper().readTree(seen.body());
    assertEquals(line, sentBody.path("polyline").asString());
    assertEquals("gravel", sentBody.path("ride_type").asString());
    assertEquals(2, sentBody.size());
    assertTrue(seen.headers().keySet().stream().noneMatch(h -> h.toLowerCase().startsWith("ord-")));
  }

  @Test
  void match_shouldMapEachProfileToItsRideType() throws Exception {
    engineMatches("[]");
    for (String profile : List.of("BIKE", "FASTBIKE", "GRAVEL", "MTB")) {
      match(profile, sent(45.78)).statusCode(200);
    }
    List<String> rideTypes = new ArrayList<>();
    for (var seen : FakeRouterEngineGateway.CALLS) {
      rideTypes.add(new ObjectMapper().readTree(seen.body()).path("ride_type").asString());
    }
    assertEquals(List.of("road", "road", "gravel", "mtb"), rideTypes);
  }

  @Test
  void match_shouldKeepTheElevationOfTheFittedLine() {
    engineMatches("[]");
    FakeRouteDetailsClient.terrain = d -> 0.01 * d;

    JsonPath json = match("BIKE", sent(45.78)).statusCode(200).extract().jsonPath();

    double[][] line =
        PolylineCodec.decode2(json.getString("tracks[0].track.line"), GpxLimits.MAX_PLANNER_POINTS);
    double[] ele = PolylineCodec.decode1(json.getString("tracks[0].track.ele"), line.length);
    double[] climb = PolylineCodec.decode1(json.getString("tracks[0].track.climb"), line.length);
    assertTrue(ele[ele.length - 1] > ele[0] + 10.0);
    assertEquals(json.getDouble("tracks[0].track.ascend"), climb[climb.length - 1], 0.05);
    assertTrue(json.getDouble("tracks[0].track.ascend") > 10.0);
  }

  @Test
  void match_severalLines_shouldAnswerOneTrackPerLineInOrder_forOnePointOfTheCounter() {
    FakeRouterEngineGateway.offered = true;
    FakeRouterEngineGateway.acceptsMatch = true;
    // The first call answers at 45.80, the second at 45.90, the third at 46.00
    FakeRouterEngineGateway.responder =
        () ->
            FakeRouterEngineGateway.answer(
                200,
                "application/json",
                FakeRouterEngineGateway.matchBody(
                    PolylineCodec.encode2(
                        zigzagPoints(45.70 + 0.1 * FakeRouterEngineGateway.CALLS.size())),
                    "[]"));
    long before = dailyCalls();

    JsonPath json =
        match("BIKE", sent(45.71), sent(45.72), sent(45.73)).statusCode(200).extract().jsonPath();

    assertEquals(3, json.getList("tracks").size());
    for (int k = 0; k < 3; k++) {
      double[][] shape =
          PolylineCodec.decode2(
              json.getString("tracks[" + k + "].track.shape"), GpxLimits.MAX_PLANNER_POINTS);
      assertEquals(45.80 + 0.1 * k, shape[0][1], 1e-6);
    }
    assertEquals(3, FakeRouterEngineGateway.CALLS.size());
    assertEquals(before + 1, dailyCalls());
  }

  // ==================== Flags ====================

  @Test
  void match_shouldMapTheFlagsWithTheirOwnGeometry() {
    engineMatches(
        "[{\"kind\":\"on_foot\",\"from\":2,\"to\":5,\"length_m\":700.5,\"added_m\":900},"
            + "{\"kind\":\"detour\",\"from\":8,\"to\":9,\"length_m\":300,\"added_m\":420.5},"
            + "{\"kind\":\"wrong_way\",\"from\":12,\"to\":14,\"length_m\":600},"
            + "{\"kind\":\"off_network\",\"from\":18,\"to\":20,\"length_m\":500}]");

    JsonPath json = match("BIKE", sent(45.78)).statusCode(200).extract().jsonPath();

    assertEquals(
        List.of("ON_FOOT", "DETOUR", "WRONG_WAY", "OFF_NETWORK"),
        json.getList("tracks[0].flags.kind"));
    assertEquals(700.5, json.getDouble("tracks[0].flags[0].lengthM"), 1e-9);
    assertEquals(900.0, json.getDouble("tracks[0].flags[0].addedM"), 1e-9);
    assertEquals(420.5, json.getDouble("tracks[0].flags[1].addedM"), 1e-9);
    org.junit.jupiter.api.Assertions.assertNull(json.get("tracks[0].flags[2].addedM"));

    double[][] engine = zigzagPoints(45.80);
    int[][] ranges = {{2, 5}, {8, 9}, {12, 14}, {18, 20}};
    for (int k = 0; k < ranges.length; k++) {
      double[][] cut =
          PolylineCodec.decode2(
              json.getString("tracks[0].flags[" + k + "].line"), GpxLimits.MAX_PLANNER_POINTS);
      assertEquals(ranges[k][1] - ranges[k][0] + 1, cut.length);
      for (int i = 0; i < cut.length; i++) {
        assertArrayEquals(engine[ranges[k][0] + i], cut[i], 1e-6);
      }
    }
  }

  @Test
  void match_shouldDropAFlagOfAnUnknownKind_andBoundTheIndices() {
    engineMatches(
        "[{\"kind\":\"teleport\",\"from\":1,\"to\":3,\"length_m\":10},"
            + "{\"kind\":\"detour\",\"from\":19,\"to\":400,\"length_m\":10,\"added_m\":5},"
            + "{\"kind\":\"detour\",\"from\":20,\"to\":400,\"length_m\":10},"
            + "{\"kind\":\"detour\",\"from\":7,\"to\":2,\"length_m\":10}]");

    JsonPath json = match("BIKE", sent(45.78)).statusCode(200).extract().jsonPath();

    assertEquals(1, json.getList("tracks[0].flags").size());
    assertEquals("DETOUR", json.getString("tracks[0].flags[0].kind"));
    double[][] cut =
        PolylineCodec.decode2(
            json.getString("tracks[0].flags[0].line"), GpxLimits.MAX_PLANNER_POINTS);
    assertEquals(2, cut.length); // indices 19 and 20, the end clamped to the polyline
  }

  // ==================== Rights and quota ====================

  @Test
  void match_withoutAuth_shouldReturn401() {
    engineMatches("[]");
    post(null, body("BIKE", null, List.of(sent(45.78)))).statusCode(401);
  }

  @Test
  void match_withATeamTheCallerCannotCreateRoutesIn_shouldReturn403_andNotCallTheEngine() {
    engineMatches("[]");

    post(USER4, body("BIKE", team1Slug, List.of(sent(45.78)))).statusCode(403);

    assertEquals(0, FakeRouterEngineGateway.CALLS.size());
  }

  @Test
  void match_withAnUnknownTeam_shouldReturn404() {
    engineMatches("[]");
    post(USER1, body("BIKE", "no-such-team-slug", List.of(sent(45.78)))).statusCode(404);
    assertEquals(0, FakeRouterEngineGateway.CALLS.size());
  }

  @Test
  void match_withPlannerDisabled_shouldReturn400_andNotCallTheEngine() {
    engineMatches("[]");
    dataService.setDomainEnableGpxPlanner(domain, false);

    match("BIKE", sent(45.78)).statusCode(400).body("code", equalTo("ROUTE_PLANNER_DISABLED"));

    assertEquals(0, FakeRouterEngineGateway.CALLS.size());
  }

  @Test
  void match_withATeamAtAFullQuota_shouldReturn403_andNotCallTheEngine() {
    engineMatches("[]");
    dataService.setTeamTier(team1, fr.pedalons.enums.TeamTier.FREE);
    dataService.addPlannerSaves(user1, team1, 20, java.time.Instant.now());
    long before = dailyCalls();

    post(USER1, body("BIKE", team1Slug, List.of(sent(45.78), sent(45.79))))
        .statusCode(403)
        .body("code", equalTo("PLANNER_QUOTA_REACHED"));

    assertEquals(0, FakeRouterEngineGateway.CALLS.size());
    assertEquals(before, dailyCalls());
  }

  // ==================== The engine cannot answer ====================

  @Test
  void match_withTheEngineNotOffered_shouldReturn503_withoutStadia() {
    FakeRouterEngineGateway.offered = false;
    FakeRouterEngineGateway.acceptsMatch = true;

    match("BIKE", sent(45.78)).statusCode(503).body("code", equalTo("ROUTING_UNAVAILABLE"));

    assertEquals(0, FakeRouterEngineGateway.CALLS.size());
    verifyNoInteractions(stadiaMapsClient);
  }

  @Test
  void match_withAnEngineThatDoesNotAnnounceTheMatch_shouldReturn503_withoutACall() {
    engineMatches("[]");
    FakeRouterEngineGateway.acceptsMatch = false;

    match("BIKE", sent(45.78)).statusCode(503).body("code", equalTo("ROUTING_UNAVAILABLE"));

    assertEquals(0, FakeRouterEngineGateway.CALLS.size());
    verifyNoInteractions(stadiaMapsClient);
  }

  @Test
  void match_whenTheEngineIsOverloadedOrSlowOrBroken_shouldReturn503() {
    FakeRouterEngineGateway.offered = true;
    FakeRouterEngineGateway.acceptsMatch = true;
    List<FakeRouterEngineGateway.Reply> replies =
        List.of(
            FakeRouterEngineGateway.problem(503, "overloaded", null),
            FakeRouterEngineGateway.problem(504, "timeout", null),
            FakeRouterEngineGateway.problem(503, "data_unavailable", null),
            FakeRouterEngineGateway.problem(500, "internal", null),
            FakeRouterEngineGateway.problem(400, "invalid_input", null),
            FakeRouterEngineGateway.answer(200, "application/json", "not json"),
            FakeRouterEngineGateway.answer(
                200, "application/json", FakeRouterEngineGateway.matchBody("", "[]")),
            FakeRouterEngineGateway.answer(
                200, "application/json", FakeRouterEngineGateway.matchBody("_p~iF~ps|U_", "[]")),
            // Decodes, but to latitudes past the pole
            FakeRouterEngineGateway.answer(
                200,
                "application/json",
                FakeRouterEngineGateway.matchBody(
                    PolylineCodec.encode2(new double[][] {{2.0, 95.0}, {2.1, 95.1}}), "[]")));
    for (var reply : replies) {
      FakeRouterEngineGateway.responder = () -> reply;
      match("BIKE", sent(45.78)).statusCode(503).body("code", equalTo("ROUTING_UNAVAILABLE"));
    }
    verifyNoInteractions(stadiaMapsClient);
  }

  @Test
  void match_whenTheEngineCannotFitALine_shouldReturn400NoRoute() {
    FakeRouterEngineGateway.offered = true;
    FakeRouterEngineGateway.acceptsMatch = true;
    for (var reply :
        List.of(
            FakeRouterEngineGateway.problem(422, "out_of_coverage", null),
            FakeRouterEngineGateway.problem(422, "generation_failed", "route_not_matched"))) {
      FakeRouterEngineGateway.responder = () -> reply;
      match("BIKE", sent(45.78)).statusCode(400).body("code", equalTo("ROUTING_NO_ROUTE"));
    }
    verifyNoInteractions(stadiaMapsClient);
  }

  @Test
  void match_withOneLineThatFails_shouldFailTheWholeRequest() {
    FakeRouterEngineGateway.offered = true;
    FakeRouterEngineGateway.acceptsMatch = true;
    FakeRouterEngineGateway.responder =
        () ->
            FakeRouterEngineGateway.CALLS.size() < 2
                ? FakeRouterEngineGateway.answer(
                    200,
                    "application/json",
                    FakeRouterEngineGateway.matchBody(
                        PolylineCodec.encode2(zigzagPoints(45.80)), "[]"))
                : FakeRouterEngineGateway.problem(422, "generation_failed", "route_not_matched");

    match("BIKE", sent(45.71), sent(45.72), sent(45.73))
        .statusCode(400)
        .body("code", equalTo("ROUTING_NO_ROUTE"));

    assertEquals(2, FakeRouterEngineGateway.CALLS.size());
  }

  // ==================== Bad requests ====================

  @Test
  void match_withAProfileThatIsNotABicycle_shouldReturn400Validation_andNotCallTheEngine() {
    engineMatches("[]");
    for (String profile : List.of("RUN_HIKE", "MOTORCYCLE")) {
      post(USER1, body(profile, null, List.of(sent(45.78))))
          .statusCode(400)
          .body("code", equalTo("VALIDATION"));
    }
    assertEquals(0, FakeRouterEngineGateway.CALLS.size());
  }

  @Test
  void match_withoutAProfile_shouldReturn400() {
    engineMatches("[]");
    post(USER1, body(null, null, List.of(sent(45.78)))).statusCode(400);
  }

  @Test
  void match_withNoLineOrNine_shouldReturn400() {
    engineMatches("[]");
    post(USER1, body("BIKE", null, List.of())).statusCode(400).body("code", equalTo("VALIDATION"));
    post(USER1, body("BIKE", null, java.util.Collections.nCopies(9, sent(45.78))))
        .statusCode(400)
        .body("code", equalTo("VALIDATION"));
    assertEquals(0, FakeRouterEngineGateway.CALLS.size());
  }

  @Test
  void match_withEightLines_shouldBeAccepted() {
    engineMatches("[]");
    match("BIKE", java.util.Collections.nCopies(8, sent(45.78)).toArray(String[]::new))
        .statusCode(200)
        .body("tracks.size()", equalTo(8));
    assertEquals(8, FakeRouterEngineGateway.CALLS.size());
  }

  @Test
  void match_withAnUnreadableLine_shouldReturn400Validation_andCallNothing() {
    engineMatches("[]");
    long before = dailyCalls();

    // A latitude without its longitude, and characters outside the alphabet
    match("BIKE", "_p~iF", "not a polyline \u00e9")
        .statusCode(400)
        .body("code", equalTo("VALIDATION"));
    match("BIKE", sent(45.78), "_p~iF").statusCode(400).body("code", equalTo("VALIDATION"));

    assertEquals(0, FakeRouterEngineGateway.CALLS.size());
    assertEquals(before + 2, dailyCalls());
  }

  @Test
  void match_withUnderTwoDistinctPoints_shouldReturn400Validation() {
    engineMatches("[]");
    String same = PolylineCodec.encode2(new double[][] {{4.83, 45.78}, {4.83, 45.78}});
    String one = PolylineCodec.encode2(new double[][] {{4.83, 45.78}});

    match("BIKE", same).statusCode(400).body("code", equalTo("VALIDATION"));
    match("BIKE", one).statusCode(400).body("code", equalTo("VALIDATION"));
    match("BIKE", "").statusCode(400);

    assertEquals(0, FakeRouterEngineGateway.CALLS.size());
  }

  @Test
  void match_withALineOverTheAnnouncedPoints_shouldReturnSegmentTooLong_withoutACall() {
    engineMatches("[]");
    FakeRouterEngineGateway.matchLimits =
        new RouteDetailsCapabilities.MatchSection(true, 5L, 400_000.0);

    match("BIKE", sent(45.78)).statusCode(400).body("code", equalTo("ROUTING_SEGMENT_TOO_LONG"));

    assertEquals(0, FakeRouterEngineGateway.CALLS.size());
  }

  @Test
  void match_withALineOverTheAnnouncedLength_shouldReturnSegmentTooLong_withoutACall() {
    engineMatches("[]");
    FakeRouterEngineGateway.matchLimits =
        new RouteDetailsCapabilities.MatchSection(true, 10_000L, 500.0);

    match("BIKE", sent(45.78)).statusCode(400).body("code", equalTo("ROUTING_SEGMENT_TOO_LONG"));

    assertEquals(0, FakeRouterEngineGateway.CALLS.size());
  }

  @Test
  void match_withoutAnnouncedLimits_shouldStillBoundTheLength() {
    engineMatches("[]");
    // 600 km as the crow flies in two points: past the 400 km default
    String far = PolylineCodec.encode2(new double[][] {{0.0, 40.0}, {0.0, 45.4}});

    match("BIKE", far).statusCode(400).body("code", equalTo("ROUTING_SEGMENT_TOO_LONG"));

    assertEquals(0, FakeRouterEngineGateway.CALLS.size());
  }

  // ==================== What is offered ====================

  @Test
  void engines_shouldOfferTheMatchOnlyWhenTheEngineAnnouncesIt() {
    FakeRouterEngineGateway.offered = true;

    engines(USER1).statusCode(200).body("engines[1].options.size()", equalTo(0));

    FakeRouterEngineGateway.acceptsMatch = true;
    engines(USER1).statusCode(200).body("engines[1].options", contains("MATCH"));

    FakeRouterEngineGateway.acceptsUseRoads = true;
    engines(USER1).statusCode(200).body("engines[1].options", contains("USE_ROADS", "MATCH"));

    // Not offered at all: the option is not either
    FakeRouterEngineGateway.offered = false;
    engines(USER1).statusCode(200).body("engines.size()", equalTo(1));
    assertNotNull(FakeRouterEngineGateway.CALLS);
  }
}
