package fr.pedalons.api.routes;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.route.Route;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.routes.request.RouteLineageRequest;
import fr.pedalons.dto.routes.request.RouteRequest;
import fr.pedalons.dto.routes.request.RouteTakeOverRequest;
import fr.pedalons.enums.SurfaceType;
import fr.pedalons.enums.Visibility;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.response.Response;
import io.restassured.specification.RequestSpecification;
import jakarta.ws.rs.core.MediaType;
import java.io.File;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * The lineage of a route: the route it is a variant of and the metres they share, written at
 * creation by {@code RouteRequest.lineage}, handed over by {@code takeOverVariants}, read as {@code
 * derivedFrom} (docs/LEDGER_*.md API-246).
 */
@QuarkusTest
class RouteLineageResourceTest extends AbstractResourceTest {

  private static final File GPX = new File("src/test/resources/example.gpx");

  private Route parent;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    parent = dataService.createRoute(team1, user1, "Parent Route", Visibility.PUBLIC);
  }

  private String routes() {
    return "/api/teams/" + team1Slug + "/routes";
  }

  private RequestSpecification asAdmin() {
    return given().auth().oauth2(getAccessToken(USER1));
  }

  private RouteRequest request(
      String name, RouteLineageRequest lineage, RouteTakeOverRequest takeOver) {
    return new RouteRequest(
        name,
        MediaDto.builder().build(),
        SurfaceType.ROAD,
        Visibility.PUBLIC,
        null,
        null,
        null,
        null,
        null,
        lineage,
        takeOver);
  }

  private Response create(String name, RouteLineageRequest lineage, RouteTakeOverRequest takeOver) {
    return asAdmin()
        .multiPart("route", request(name, lineage, takeOver), MediaType.APPLICATION_JSON)
        .multiPart("gpxFile", GPX, "application/gpx+xml")
        .when()
        .post(routes());
  }

  private Response createVariant(String name, String parentSlug, float sharedM) {
    return create(name, new RouteLineageRequest(parentSlug, sharedM), null);
  }

  private Response put(String slug, RouteRequest request, boolean withFile) {
    RequestSpecification spec = asAdmin().multiPart("route", request, MediaType.APPLICATION_JSON);
    if (withFile) {
      spec = spec.multiPart("gpxFile", GPX, "application/gpx+xml");
    }
    return spec.when().put(routes() + "/" + slug);
  }

  private Response detail(String token, String slug) {
    RequestSpecification spec = given();
    if (token != null) {
      spec = spec.auth().oauth2(token);
    }
    return spec.when().get(routes() + "/" + slug);
  }

  private Response bulk(String... slugs) {
    return asAdmin()
        .queryParam("slug", List.of(slugs))
        .queryParam("geometry", false)
        .when()
        .get(routes() + "/bulk");
  }

  private Route routeBySlug(String slug) {
    return dataService.findRoute(team1, slug);
  }

  // -------------------------------------------------------------------------- creation

  @Test
  void create_withLineage_derivedFromInEveryView() {
    Response created = createVariant("Variant", parent.getSlug(), 100f);
    created.then().statusCode(201);
    String slug = created.path("slug");
    String parentId = TsidUtils.toString(parent.getId());

    created
        .then()
        .body("derivedFrom.id", equalTo(parentId))
        .body("derivedFrom.slug", equalTo(parent.getSlug()))
        .body("derivedFrom.name", equalTo("Parent Route"))
        .body("derivedFrom.sharedM", equalTo(100f));
    detail(getAccessToken(USER1), slug)
        .then()
        .statusCode(200)
        .body("derivedFrom.slug", equalTo(parent.getSlug()))
        .body("derivedFrom.sharedM", equalTo(100f));
    bulk(slug)
        .then()
        .statusCode(200)
        .body("routes[0].derivedFrom.slug", equalTo(parent.getSlug()))
        .body("routes[0].derivedFrom.sharedM", equalTo(100f));
    asAdmin()
        .get(routes())
        .then()
        .statusCode(200)
        .body(
            "routes.find { it.slug == '" + slug + "' }.derivedFrom.slug", equalTo(parent.getSlug()))
        .body("routes.find { it.name == 'Parent Route' }", not(hasKey("derivedFrom")));
  }

  @Test
  void create_sharedMetresAreReadCappedAtTheDistance() {
    Response created = createVariant("Capped", parent.getSlug(), 1_000_000_000f);
    created.then().statusCode(201);
    float distance = created.path("distance");
    assertEquals(distance, created.<Float>path("derivedFrom.sharedM"));
    // Stored as sent: the distance is not known when it is written
    assertEquals(
        1_000_000_000f, dataService.storedSharedWithParentM(routeBySlug(created.path("slug"))));
  }

  @Test
  void create_withUnknownDeletedOrOtherTeamParent_is400AndCreatesNothing() {
    Route deleted = dataService.createRoute(team1, user1, "Deleted Parent", Visibility.PUBLIC);
    dataService.deleteManagedRoute(deleted);
    Route elsewhere = dataService.createRoute(team2, user1, "Other Team Parent", Visibility.PUBLIC);
    int before = asAdmin().get(routes()).path("routes.size()");

    for (String slug : List.of("no-such-route", deleted.getSlug(), elsewhere.getSlug())) {
      createVariant("Refused " + slug, slug, 10f)
          .then()
          .statusCode(400)
          .body("code", equalTo("ROUTE_LINEAGE_INVALID"));
    }
    assertEquals(before, asAdmin().get(routes()).<Integer>path("routes.size()"));
  }

  @Test
  void create_withLineage_asMember_isStillDenied() {
    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .multiPart(
            "route",
            request("Nope", new RouteLineageRequest(parent.getSlug(), 1f), null),
            MediaType.APPLICATION_JSON)
        .multiPart("gpxFile", GPX, "application/gpx+xml")
        .when()
        .post(routes())
        .then()
        .statusCode(403);
  }

  // -------------------------------------------------------------------------- reading

  @Test
  void parentDeleted_derivedFromIsAbsent_thenBackWhenRestored() {
    Response created = createVariant("Variant", parent.getSlug(), 100f);
    String slug = created.path("slug");

    dataService.deleteManagedRoute(parent);
    detail(getAccessToken(USER1), slug)
        .then()
        .statusCode(200)
        .body("$", not(hasKey("derivedFrom")));
    bulk(slug).then().body("routes[0]", not(hasKey("derivedFrom")));

    asAdmin()
        .contentType(io.restassured.http.ContentType.JSON)
        .post(routes() + "/" + parent.getSlug() + "/undelete")
        .then()
        .statusCode(200);
    detail(getAccessToken(USER1), slug).then().body("derivedFrom.slug", equalTo(parent.getSlug()));
  }

  @Test
  void parentPurged_derivedFromIsAbsent() {
    // The test schema has no foreign key to null the column on a purge: a dangling id stands for it
    Route child = dataService.createRoute(team1, user1, "Orphan Variant", Visibility.PUBLIC);
    dataService.setRouteLineage(child, 999_999_999_999L, 10f);
    detail(getAccessToken(USER1), child.getSlug())
        .then()
        .statusCode(200)
        .body("$", not(hasKey("derivedFrom")));
    asAdmin()
        .get(routes())
        .then()
        .body("routes.find { it.slug == '" + child.getSlug() + "' }", not(hasKey("derivedFrom")));
  }

  @Test
  void parentOnlyTheTeamMayRead_isHiddenFromAnAnonymousReader() {
    Route teamOnly = dataService.createRoute(team1, user1, "Team Only Parent", Visibility.TEAM);
    Route child = dataService.createRoute(team1, user1, "Public Variant", Visibility.PUBLIC);
    dataService.setRouteLineage(child, teamOnly.getId(), 10f);

    detail(null, child.getSlug()).then().statusCode(200).body("$", not(hasKey("derivedFrom")));
    given()
        .queryParam("slug", child.getSlug())
        .get(routes() + "/bulk")
        .then()
        .body("routes[0]", not(hasKey("derivedFrom")));
    detail(getAccessToken(USER3), child.getSlug())
        .then()
        .body("derivedFrom.slug", equalTo(teamOnly.getSlug()));
  }

  // -------------------------------------------------------------------------- updating

  @Test
  void put_ignoresLineageAndTakeOver() {
    Route plain = dataService.createRoute(team1, user1, "Plain", Visibility.PUBLIC);
    Route variant = dataService.createRoute(team1, user1, "Some Variant", Visibility.PUBLIC);
    dataService.setRouteLineage(variant, parent.getId(), 10f);

    put(
            plain.getSlug(),
            request(
                "Plain renamed",
                new RouteLineageRequest(parent.getSlug(), 5f),
                new RouteTakeOverRequest(parent.getSlug(), 1f, List.of(variant.getSlug()))),
            false)
        .then()
        .statusCode(200)
        .body("$", not(hasKey("derivedFrom")));
    assertNull(dataService.storedDerivedFromId(plain));
    assertEquals(parent.getId(), dataService.storedDerivedFromId(variant));
  }

  @Test
  void put_withoutNewTrack_keepsTheLineage_withNewTrack_clearsIt() {
    Response created = createVariant("Variant", parent.getSlug(), 100f);
    String slug = created.path("slug");
    Route variant = routeBySlug(slug);

    put(slug, request("Variant renamed", null, null), false)
        .then()
        .statusCode(200)
        .body("derivedFrom.slug", equalTo(parent.getSlug()));
    assertEquals(parent.getId(), dataService.storedDerivedFromId(variant));

    put(slug, request("Variant redrawn", null, null), true)
        .then()
        .statusCode(200)
        .body("$", not(hasKey("derivedFrom")));
    assertNull(dataService.storedDerivedFromId(variant));
    assertNull(dataService.storedSharedWithParentM(variant));
  }

  @Test
  void replacingTheTrackOfAParent_leavesItsVariantsAlone() {
    Response created = createVariant("Variant", parent.getSlug(), 100f);
    String slug = created.path("slug");

    put(parent.getSlug(), request("Parent Route", null, null), true).then().statusCode(200);
    assertEquals(parent.getId(), dataService.storedDerivedFromId(routeBySlug(slug)));
  }

  // -------------------------------------------------------------------------- takeOverVariants

  @Test
  void takeOverVariants_movesOnlyTheListedVariantsOfTheSource() {
    Route other = dataService.createRoute(team1, user1, "Other Parent", Visibility.PUBLIC);
    String v1 = createVariant("Variant 1", parent.getSlug(), 100f).path("slug");
    String v2 = createVariant("Variant 2", parent.getSlug(), 30f).path("slug");
    String notListed = createVariant("Variant 3", parent.getSlug(), 100f).path("slug");
    String ofOther = createVariant("Variant 4", other.getSlug(), 100f).path("slug");
    Route inOtherTeam = dataService.createRoute(team2, user1, "V5", Visibility.PUBLIC);
    dataService.setRouteLineage(inOtherTeam, parent.getId(), 100f);

    Response copy =
        create(
            "Realigned copy",
            null,
            new RouteTakeOverRequest(
                parent.getSlug(), 50f, List.of(v1, v2, ofOther, inOtherTeam.getSlug())));
    copy.then().statusCode(201);
    String copySlug = copy.path("slug");
    Route copyRoute = routeBySlug(copySlug);

    assertEquals(copyRoute.getId(), dataService.storedDerivedFromId(routeBySlug(v1)));
    assertEquals(50f, dataService.storedSharedWithParentM(routeBySlug(v1)));
    assertEquals(copyRoute.getId(), dataService.storedDerivedFromId(routeBySlug(v2)));
    assertEquals(30f, dataService.storedSharedWithParentM(routeBySlug(v2)));
    // Not listed, of another parent, of another team: untouched
    assertEquals(parent.getId(), dataService.storedDerivedFromId(routeBySlug(notListed)));
    assertEquals(other.getId(), dataService.storedDerivedFromId(routeBySlug(ofOther)));
    assertEquals(parent.getId(), dataService.storedDerivedFromId(inOtherTeam));
    // The copy itself has no parent unless asked
    assertNull(dataService.storedDerivedFromId(copyRoute));

    bulk(v1)
        .then()
        .body("routes[0].derivedFrom.slug", equalTo(copySlug))
        .body("routes[0].derivedFrom.sharedM", equalTo(50f));
  }

  @Test
  void takeOverVariants_neverMakesTheCopysOwnParentItsChild() {
    String v1 = createVariant("Variant 1", parent.getSlug(), 100f).path("slug");
    // A hand-made request: the copy is a variant of V1 and takes V1 over at once
    Response copy =
        create(
            "Copy",
            new RouteLineageRequest(v1, 40f),
            new RouteTakeOverRequest(parent.getSlug(), 50f, List.of(v1)));
    copy.then().statusCode(201);
    Route copyRoute = routeBySlug(copy.path("slug"));
    assertEquals(routeBySlug(v1).getId(), dataService.storedDerivedFromId(copyRoute));
    assertEquals(parent.getId(), dataService.storedDerivedFromId(routeBySlug(v1)));
  }

  @Test
  void takeOverVariants_ofAnUnknownSource_changesNothing() {
    String v1 = createVariant("Variant 1", parent.getSlug(), 100f).path("slug");
    create("Copy", null, new RouteTakeOverRequest("no-such-route", 50f, List.of(v1)))
        .then()
        .statusCode(201);
    assertEquals(parent.getId(), dataService.storedDerivedFromId(routeBySlug(v1)));
  }

  @Test
  void aPutOfAVariant_doesNotRewriteItsParent() {
    String v1 = createVariant("Variant 1", parent.getSlug(), 100f).path("slug");
    // Only that a PUT leaves the columns alone; the race updatable = false guards against (an
    // entity loaded before the native takeover, flushed after) is not reproduced here
    Response copy =
        create("Copy", null, new RouteTakeOverRequest(parent.getSlug(), 50f, List.of(v1)));
    copy.then().statusCode(201);
    put(v1, request("V1 renamed", null, null), false).then().statusCode(200);

    assertEquals(
        routeBySlug(copy.path("slug")).getId(), dataService.storedDerivedFromId(routeBySlug(v1)));
  }
}
