package fr.pedalons.api;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.mockingDetails;

import fr.pedalons.domain.user.User;
import fr.pedalons.enums.AdType;
import fr.pedalons.repository.team.UserTeamRepository;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.mockito.InjectSpy;
import io.restassured.specification.RequestSpecification;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Set;
import java.util.function.Supplier;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.invocation.Invocation;

/**
 * The caller's role in a team is read from the database at most once per request
 * (docs/LEDGER_*.md API-177), however many access checks, entity lookups and permissions blocks ask
 * for it.
 *
 * <p>Counted on the repository, not as a number of SQL statements: a fixed statement bound rots
 * with the fixture (see {@link AbstractQueryCountTest}), while "how many times was this caller's
 * membership asked for" is exactly the claim. Both doors to the membership are watched — {@code
 * findMemberRoles}, the one the request memo goes through, and {@code findByUserAndTeam}, the one
 * the request context used before.
 */
@QuarkusTest
class CallerRoleQueryCountTest extends AbstractResourceTest {

  private static final Set<String> ROLE_READS = Set.of("findMemberRoles", "findByUserAndTeam");

  @InjectSpy UserTeamRepository userTeamRepository;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
  }

  /** How many times {@code user}'s membership was read during {@code request}. */
  private long roleReads(User user, Supplier<RequestSpecification> as, String path) {
    clearInvocations(userTeamRepository);
    as.get().when().get(path).then().statusCode(200);
    List<Invocation> reads =
        mockingDetails(userTeamRepository).getInvocations().stream()
            .filter(i -> ROLE_READS.contains(i.getMethod().getName()))
            .filter(i -> user.getId().equals(i.getArgument(0)))
            .toList();
    return reads.size();
  }

  private Supplier<RequestSpecification> as(String userName) {
    return () -> given().auth().oauth2(getAccessToken(userName));
  }

  private String team1(String path) {
    return "/api/teams/" + team1Slug + path;
  }

  private static Instant inAWeek() {
    return Instant.now().plus(7, ChronoUnit.DAYS);
  }

  @Test
  void aRouteDetailReadsTheRoleOnce() {
    var route = dataService.createRoute(team1, user1, "Route");
    assertEquals(1, roleReads(user3, as(USER3), team1("/routes/" + route.getSlug())));
  }

  @Test
  void aRideDetailReadsTheRoleOnce() {
    var ride = dataService.createRide(team1, user1, "Ride", "ride", inAWeek());
    dataService.createRideGroup(user1, ride, "Group");
    assertEquals(1, roleReads(user3, as(USER3), team1("/rides/" + ride.getSlug())));
  }

  @Test
  void aTripDetailReadsTheRoleOnce() {
    var trip = dataService.createTrip(team1, user1, "Trip", inAWeek());
    assertEquals(1, roleReads(user3, as(USER3), team1("/trips/" + trip.getSlug())));
  }

  @Test
  void aPostDetailReadsTheRoleOnce() {
    var post = dataService.createPost(team1, user1, "Post", Instant.now());
    assertEquals(1, roleReads(user3, as(USER3), team1("/posts/" + post.getSlug())));
  }

  @Test
  void anAdDetailReadsTheRoleOnce() {
    var ad = dataService.createAd(team1, user1, "Ad", AdType.SALE);
    assertEquals(1, roleReads(user3, as(USER3), team1("/classifieds/" + ad.getSlug())));
  }

  @Test
  void aTeamPageDetailReadsTheRoleOnce() {
    var page = dataService.createAdditionalPage(team1, user1, "Page", 1);
    assertEquals(1, roleReads(user3, as(USER3), team1("/pages/" + page.getSlug())));
  }

  @Test
  void anOrganizerAndAnAdminReadTheirRoleOnceToo() {
    var route = dataService.createRoute(team1, user1, "Route");
    assertEquals(1, roleReads(user2, as(USER2), team1("/routes/" + route.getSlug())));
    assertEquals(1, roleReads(user1, as(USER1), team1("/routes/" + route.getSlug())));
  }

  /** A stranger's absence is remembered like a role: asked once, not once per reader. */
  @Test
  void aNonMemberIsLookedUpOnce() {
    var route = dataService.createRoute(team1, user1, "Route");
    assertEquals(1, roleReads(user4, as(USER4), team1("/routes/" + route.getSlug())));
  }

  @Test
  void aTeamListReadsTheRoleOnce() {
    for (int i = 0; i < 3; i++) {
      dataService.createRoute(team1, user1, "Route " + i);
    }
    assertEquals(1, roleReads(user3, as(USER3), team1("/routes")));
  }

  @Test
  void anAnonymousCallerCostsNoRoleRead() {
    var route = dataService.createRoute(team1, user1, "Route");
    clearInvocations(userTeamRepository);
    given().when().get(team1("/routes/" + route.getSlug())).then().statusCode(200);
    long reads =
        mockingDetails(userTeamRepository).getInvocations().stream()
            .filter(i -> ROLE_READS.contains(i.getMethod().getName()))
            .count();
    assertEquals(0, reads);
  }

  /** The trash of a team is its admins': the platform admin's real role is read, once at most. */
  @Test
  void aPlatformAdminReadsTheirRoleAtMostOnce() {
    User platformAdmin =
        dataService.createPlatformAdminUser("platform@example.com", "Platform Admin");
    var route = dataService.createRoute(team1, user1, "Route");
    long reads =
        roleReads(
            platformAdmin,
            () -> given().auth().oauth2(testTokens.site(platformAdmin)),
            team1("/routes/" + route.getSlug()));
    assertTrue(reads <= 1, "role reads: " + reads);
  }
}
