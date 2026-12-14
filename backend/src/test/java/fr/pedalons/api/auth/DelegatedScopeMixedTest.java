package fr.pedalons.api.auth;

import static io.restassured.RestAssured.given;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.ad.Ad;
import fr.pedalons.domain.comment.Comment;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.AdType;
import fr.pedalons.enums.OAuthScope;
import io.quarkus.test.junit.QuarkusTest;
import java.time.Instant;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * The two operations a scope cannot settle alone (docs/LEDGER_*.md API-270): deleting a comment and
 * changing an ad are asked for {@code participate}, which covers what is the caller's own; acting
 * on someone else's needs {@code content} (a comment) or {@code team_admin} (an ad), read by the
 * access checkers where the owner of the object is known. The role in the team still decides first:
 * team1 has user1 as admin, user2 as organizer and user3 as member.
 */
@QuarkusTest
class DelegatedScopeMixedTest extends AbstractResourceTest {

  private static final String CLIENT = "mixed-app";

  @BeforeEach
  @Override
  protected void setUp() {
    super.setUp();
  }

  private String token(User user, OAuthScope... scopes) {
    return testTokens.forApplication(user, CLIENT, Set.of(scopes));
  }

  private Ride ride() {
    return dataService.createRide(
        team1, user1, "Mixed ride", "mixed-ride", Instant.now().plusSeconds(86400));
  }

  private int deleteComment(String token, Ride ride, Comment comment) {
    return given()
        .auth()
        .oauth2(token)
        .when()
        .delete(
            "/api/teams/"
                + team1Slug
                + "/rides/"
                + ride.getSlug()
                + "/comments/"
                + TsidUtils.toString(comment.getId()))
        .then()
        .extract()
        .statusCode();
  }

  private int deleteAd(String token, Ad ad) {
    return given()
        .auth()
        .oauth2(token)
        .when()
        .delete("/api/teams/" + team1Slug + "/classifieds/" + ad.getSlug())
        .then()
        .extract()
        .statusCode();
  }

  // ==================== Comments ====================

  @Test
  void anOrganizerWithParticipateDeletesTheirOwnComment() {
    Ride ride = ride();
    Comment own = dataService.createComment(user2, ride, "Mine");
    org.junit.jupiter.api.Assertions.assertEquals(
        204, deleteComment(token(user2, OAuthScope.PARTICIPATE), ride, own));
  }

  @Test
  void anOrganizerWithParticipateCannotDeleteSomeoneElsesComment() {
    Ride ride = ride();
    Comment other = dataService.createComment(user3, ride, "Not mine");
    org.junit.jupiter.api.Assertions.assertEquals(
        403, deleteComment(token(user2, OAuthScope.PARTICIPATE), ride, other));
  }

  @Test
  void anOrganizerWithContentDeletesSomeoneElsesComment() {
    Ride ride = ride();
    Comment other = dataService.createComment(user3, ride, "Moderated");
    org.junit.jupiter.api.Assertions.assertEquals(
        204, deleteComment(token(user2, OAuthScope.PARTICIPATE, OAuthScope.CONTENT), ride, other));
  }

  @Test
  void aMemberWithParticipateDeletesTheirOwnCommentOnly() {
    Ride ride = ride();
    Comment own = dataService.createComment(user3, ride, "Mine");
    Comment other = dataService.createComment(user2, ride, "Not mine");
    String token = token(user3, OAuthScope.PARTICIPATE);
    org.junit.jupiter.api.Assertions.assertEquals(403, deleteComment(token, ride, other));
    org.junit.jupiter.api.Assertions.assertEquals(204, deleteComment(token, ride, own));
  }

  // ==================== Ads ====================

  @Test
  void anAdminWithParticipateDeletesTheirOwnAd() {
    Ad own = dataService.createAd(team1, user1, "Admin own ad", AdType.SALE);
    org.junit.jupiter.api.Assertions.assertEquals(
        204, deleteAd(token(user1, OAuthScope.PARTICIPATE), own));
  }

  @Test
  void anAdminWithParticipateCannotDeleteSomeoneElsesAd() {
    Ad other = dataService.createAd(team1, user3, "Member ad", AdType.SALE);
    org.junit.jupiter.api.Assertions.assertEquals(
        403, deleteAd(token(user1, OAuthScope.PARTICIPATE), other));
  }

  @Test
  void anAdminWithTeamAdminDeletesSomeoneElsesAd() {
    Ad other = dataService.createAd(team1, user3, "Member ad", AdType.SALE);
    org.junit.jupiter.api.Assertions.assertEquals(
        204, deleteAd(token(user1, OAuthScope.PARTICIPATE, OAuthScope.TEAM_ADMIN), other));
  }

  @Test
  void anOrganizerWithTeamAdminStillCannotDeleteSomeoneElsesAd() {
    // The scope never grants a right: the organizer is not an admin of the team.
    Ad other = dataService.createAd(team1, user3, "Member ad", AdType.SALE);
    org.junit.jupiter.api.Assertions.assertEquals(
        403, deleteAd(token(user2, OAuthScope.PARTICIPATE, OAuthScope.TEAM_ADMIN), other));
  }
}
