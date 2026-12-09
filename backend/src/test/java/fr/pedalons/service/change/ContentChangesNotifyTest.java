package fr.pedalons.service.change;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.dto.common.request.SlugChangeRequest;
import fr.pedalons.enums.Visibility;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.narayana.jta.QuarkusTransactionException;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.mockito.InjectSpy;
import jakarta.inject.Inject;
import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * docs/LEDGER_*.md API-243: {@code ContentChanges.emit} issues a {@code pg_notify} that reaches the
 * listener at commit, and nothing on a rollback.
 */
@QuarkusTest
class ContentChangesNotifyTest extends AbstractResourceTest {

  @Inject ContentChanges contentChanges;

  @InjectSpy ChangeHub hub;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
  }

  private Ride ride(String slug) {
    return dataService.createRide(
        team1, user1, slug, slug, Instant.now().plus(Duration.ofDays(2)), Visibility.PUBLIC);
  }

  private static boolean isRide(ChangeNotification n, String slug) {
    return n.type() == ChangeType.RIDE && slug.equals(n.slug());
  }

  @Test
  void committedEmit_reachesTheHub_withTeamAndSlug() {
    Ride ride = ride("committed");

    QuarkusTransaction.requiringNew()
        .run(() -> contentChanges.emit(ChangeType.RIDE, ride.getId(), ChangeNature.EDITED));

    verify(hub, timeout(10_000))
        .dispatch(
            argThat(n ->
                isRide(n, "committed")
                    && team1.getSlug().equals(n.teamSlug())
                    && n.teamId().equals(team1.getId())
                    && n.domainId() == domain.getId()
                    && TsidUtils.toString(ride.getId()).equals(n.id())
                    && n.natures().contains(ChangeNature.EDITED)));
  }

  @Test
  void aSlugChange_notifiesTheOldSlugToo() {
    Ride ride = ride("old-address");

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(new SlugChangeRequest("new-address"))
        .when()
        .patch("/api/teams/" + team1.getSlug() + "/rides/old-address/slug")
        .then()
        .statusCode(200);

    // docs/LEDGER_*.md API-260: every later signal carries the new slug
    verify(hub, timeout(10_000))
        .dispatch(
            argThat(n ->
                isRide(n, "new-address")
                    && "old-address".equals(n.previousSlug())
                    && n.natures().contains(ChangeNature.EDITED)));
  }

  @Test
  void rolledBackEmit_notifiesNothing() {
    Ride rolledBack = ride("rolled-back");
    Ride sentinel = ride("sentinel");

    // Marked rollback-only: the commit at the end of the block rolls back and says so
    assertThrows(
        QuarkusTransactionException.class,
        () ->
            QuarkusTransaction.requiringNew()
                .run(() -> {
                  contentChanges.emit(ChangeType.RIDE, rolledBack.getId(), ChangeNature.EDITED);
                  QuarkusTransaction.setRollbackOnly();
                }));
    QuarkusTransaction.requiringNew()
        .run(() -> contentChanges.emit(ChangeType.RIDE, sentinel.getId(), ChangeNature.EDITED));

    // The later notification arrives, so an earlier committed one would have too.
    verify(hub, timeout(10_000)).dispatch(argThat(n -> isRide(n, "sentinel")));
    verify(hub, never()).dispatch(argThat(n -> isRide(n, "rolled-back")));
  }
}
