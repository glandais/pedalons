package fr.pedalons.api.rides;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.enums.Visibility;
import fr.pedalons.repository.ride.RideParticipationRepository;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.mockito.InjectSpy;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Two callers of one roll call at the same time (docs/LEDGER_*.md API-348). Each, once it has
 * written its ticks and before its unticks, waits a moment for the other: without the lock on all
 * the named rows both get there, and two opposite batches then deadlock. With it, the second one is
 * held before its first write, the first one stops waiting and commits.
 */
@QuarkusTest
class RollCallConcurrencyTest extends AbstractResourceTest {

  @InjectSpy RideParticipationRepository participationRepository;
  @Inject EntityManager em;

  private final List<User> people = new ArrayList<>();
  private String path;
  private RideGroup group;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    dataService.setTeamRollCall(team1, true);
    Ride ride =
        dataService.createRide(
            team1,
            user1,
            "Sortie",
            "sortie",
            Instant.now().plus(1, ChronoUnit.HOURS),
            Visibility.PUBLIC,
            Status.PUBLISHED);
    group = dataService.createRideGroup(user1, ride, "G", 0);
    people.clear();
    for (int i = 0; i < 8; i++) {
      User user = dataService.createUser("p" + i + "@example.com", "P" + i);
      dataService.addUserToTeam(user, team1, TeamRole.MEMBER);
      dataService.createParticipation(group, user);
      people.add(user);
    }
    path =
        "/api/teams/"
            + team1Slug
            + "/rides/sortie/groups/"
            + TsidUtils.toString(group.getId())
            + "/roll-call";
  }

  @Test
  void twoOppositeBatches_bothPass_andOneOfThemStands() throws Exception {
    Set<Long> odd = new HashSet<>();
    Set<Long> even = new HashSet<>();
    for (int i = 0; i < people.size(); i++) {
      (i % 2 == 0 ? even : odd).add(people.get(i).getId());
    }

    assertEquals(List.of(200, 200), together(batch(even), batch(odd)));

    Set<Long> ticked = ticked();
    assertTrue(ticked.equals(even) || ticked.equals(odd), ticked.toString());
  }

  @Test
  void twoCallersAtOnce_areBothCounted() throws Exception {
    Long one = people.get(0).getId();
    Long other = people.get(1).getId();

    assertEquals(
        List.of(200, 200),
        together(
            Map.of("marks", List.of(mark(one, true))),
            Map.of("marks", List.of(mark(other, true)))));

    assertEquals(Set.of(one, other), ticked());
  }

  private static Map<String, Object> mark(Long userId, boolean present) {
    return Map.of("userId", TsidUtils.toString(userId), "present", present);
  }

  /** Everyone, those of {@code present} ticked and the others unticked. */
  private Map<String, Object> batch(Set<Long> present) {
    return Map.of(
        "marks", people.stream().map(u -> mark(u.getId(), present.contains(u.getId()))).toList());
  }

  /** The two statuses of the two requests sent at once. */
  private List<Integer> together(Map<String, Object> first, Map<String, Object> second)
      throws Exception {
    CyclicBarrier written = new CyclicBarrier(2);
    doAnswer(
            invocation -> {
              invocation.callRealMethod();
              try {
                written.await(2, TimeUnit.SECONDS);
              } catch (TimeoutException | java.util.concurrent.BrokenBarrierException e) {
                // The other one is held by the lock: go on and commit.
              }
              return null;
            })
        .when(participationRepository)
        .markPresent(any(), any(), any(), any());

    String admin = getAccessToken(USER1);
    String organizer = getAccessToken(USER2);
    CompletableFuture<Integer> a = CompletableFuture.supplyAsync(() -> patch(admin, first));
    CompletableFuture<Integer> b = CompletableFuture.supplyAsync(() -> patch(organizer, second));
    return List.of(a.get(30, TimeUnit.SECONDS), b.get(30, TimeUnit.SECONDS));
  }

  private int patch(String token, Map<String, Object> body) {
    return given()
        .auth()
        .oauth2(token)
        .contentType("application/json")
        .body(body)
        .when()
        .patch(path)
        .statusCode();
  }

  private Set<Long> ticked() {
    return QuarkusTransaction.requiringNew()
        .call(() ->
            new HashSet<>(
                em.createQuery(
                        "select p.user.id from RideParticipation p"
                            + " where p.rideGroup.id = :g and p.presentAt is not null",
                        Long.class)
                    .setParameter("g", group.getId())
                    .getResultList()));
  }
}
