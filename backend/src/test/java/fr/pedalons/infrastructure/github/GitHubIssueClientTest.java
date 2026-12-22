package fr.pedalons.infrastructure.github;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.infrastructure.github.FakeGitHub.Request;
import fr.pedalons.infrastructure.github.GitHubIssueClient.IssueStatus;
import fr.pedalons.infrastructure.json.ExternalJsonMapper;
import io.quarkus.test.junit.QuarkusTest;
import java.io.IOException;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

/**
 * {@link GitHubIssueClient} on the wire, against {@link FakeGitHub} (docs/LEDGER_*.md ISSUE-5): the
 * URL, headers and JSON the feedback pipeline sends, and how it reads GitHub's answers. What the
 * Mockito mock of {@code FeedbackResourceTest} cannot see.
 */
@QuarkusTest
class GitHubIssueClientTest extends AbstractBaseTest {

  private FakeGitHub fake;
  private GitHubIssueClient client;

  @BeforeEach
  void start() throws IOException {
    fake = new FakeGitHub();
    client = fake.client(ExternalJsonMapper.TREES);
  }

  @AfterEach
  void stop() {
    fake.close();
  }

  @Test
  void createIssue_postsTitleBodyAndLabels_withTheTokenAndHeaders() {
    int number = client.createIssue("Titre", "Corps", List.of("feedback", "visitor"));

    assertEquals(1, number);
    Request request = fake.requests().getFirst();
    assertEquals("POST", request.method());
    assertEquals("/repos/pedalons/feedback-test/issues", request.path());
    assertEquals("Bearer " + FakeGitHub.TOKEN, request.header("Authorization"));
    assertEquals("pedalons-feedback", request.header("User-Agent"));
    assertEquals("2022-11-28", request.header("X-GitHub-Api-Version"));
    JsonNode json = request.json();
    assertEquals("Titre", json.path("title").asString());
    assertEquals("Corps", json.path("body").asString());
    assertEquals(2, json.path("labels").size());
    assertEquals("visitor", json.path("labels").get(1).asString());

    assertEquals(2, client.createIssue("Deuxième", "…", List.of()));
  }

  @Test
  void comment_postsTheBody() {
    client.createIssue("Titre", "Corps", List.of());

    client.comment(1, "Une personne sans session a signalé cette erreur : #2");

    Request request = fake.requests().getLast();
    assertEquals("POST", request.method());
    assertEquals("/repos/pedalons/feedback-test/issues/1/comments", request.path());
    assertEquals(
        List.of("Une personne sans session a signalé cette erreur : #2"), fake.issue(1).comments);
  }

  @Test
  void status_readsAnOpenThenAClosedIssue_andReopenPatchesTheState() {
    client.createIssue("Titre", "Corps", List.of());
    assertEquals(new IssueStatus(false, null), client.status(1));

    Instant closedAt = Instant.parse("2026-12-14T10:15:30Z");
    fake.close(1, closedAt);
    assertEquals(new IssueStatus(true, closedAt), client.status(1));

    client.reopen(1);
    Request patch = fake.requests().getLast();
    assertEquals("PATCH", patch.method());
    assertEquals("/repos/pedalons/feedback-test/issues/1", patch.path());
    assertEquals("open", patch.json().path("state").asString());
    assertFalse(fake.issue(1).closed);
  }

  /** Whatever the REST client's exception mapper does with it, a failure is a GitHubException. */
  @Test
  void aFailedCall_isAGitHubException_withoutTheToken() {
    for (int status : List.of(401, 404, 422, 502)) {
      fake.failNext(status, 1);
      GitHubException e =
          assertThrows(
              GitHubException.class, () -> client.createIssue("Titre", "Corps", List.of()));
      assertTrue(e.getMessage().contains(String.valueOf(status)), e.getMessage());
      assertFalse(e.getMessage().contains(FakeGitHub.TOKEN), e.getMessage());
      assertEquals(status, e.getStatus());
      assertEquals(status == 422, e.isContentRefused());
    }
    assertThrows(GitHubException.class, () -> client.status(99));
  }

  @Test
  void anUnreachableGitHub_isAGitHubException() {
    fake.close();
    GitHubException e =
        assertThrows(GitHubException.class, () -> client.createIssue("Titre", "Corps", List.of()));
    assertNull(e.getStatus());
    assertFalse(e.isContentRefused());
  }

  /** Unconverted, it would be a NullPointerException, which stops the worker's whole pass. */
  @Test
  void aSuccessWithoutAnIssueNumber_isAGitHubException() {
    fake.failNext(200, 1);
    GitHubException e =
        assertThrows(GitHubException.class, () -> client.createIssue("Titre", "Corps", List.of()));
    assertFalse(e.isContentRefused());
  }

  @Test
  void withoutATokenOrARepository_itIsNotConfigured_andNothingIsCalled() {
    List<GitHubIssueClient> unconfigured =
        List.of(
            unconfigured(Optional.empty(), Optional.of(FakeGitHub.REPOSITORY)),
            unconfigured(Optional.of(" "), Optional.of(FakeGitHub.REPOSITORY)),
            unconfigured(Optional.of(FakeGitHub.TOKEN), Optional.empty()),
            unconfigured(Optional.of(FakeGitHub.TOKEN), Optional.of("no-slash")));
    for (GitHubIssueClient c : unconfigured) {
      assertFalse(c.isConfigured());
      assertThrows(GitHubException.class, () -> c.createIssue("Titre", "Corps", List.of()));
    }
    assertTrue(fake.requests().isEmpty(), fake.requests().toString());
  }

  private GitHubIssueClient unconfigured(Optional<String> token, Optional<String> repository) {
    GitHubIssueClient c = new GitHubIssueClient();
    c.token = token;
    c.repository = repository;
    c.objectMapper = ExternalJsonMapper.TREES;
    c.github = client.github;
    c.init();
    return c;
  }
}
