package fr.pedalons.service.moderation;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.comment.Comment;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.post.Post;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.moderation.request.ReportRequest;
import fr.pedalons.enums.ReportReason;
import fr.pedalons.enums.ReportTargetType;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.enums.Visibility;
import fr.pedalons.repository.comment.CommentRepository;
import fr.pedalons.repository.post.PostRepository;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import fr.pedalons.util.TransactionRace;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Reports of one content at the same instant (docs/LEDGER_*.md MOD-3): the second and the third
 * reporter each count without seeing the other's uncommitted report, so without the row lock of
 * {@code ContentReportRepository.lockReported} both stop at two and the content stays visible with
 * three reporters.
 */
@QuarkusTest
class ReportThresholdRaceTest extends AbstractBaseTest {

  @Inject ReportService reportService;
  @Inject PostRepository postRepository;
  @Inject CommentRepository commentRepository;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject DomainResolver domainResolver;
  @Inject TransactionRace race;

  private Domain domain;
  private Team team;
  private User author;
  private final List<User> reporters = new ArrayList<>();
  private Post post;
  private Comment comment;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    User admin = dataService.createUser("admin@example.com", "Admin");
    team = dataService.createTeam(admin, "Test Team", "test-team", Visibility.PUBLIC);
    author = dataService.createUser("author@example.com", "Author");
    dataService.addUserToTeam(author, team, TeamRole.MEMBER);
    for (int i = 0; i < 4; i++) {
      User reporter = dataService.createUser("reporter" + i + "@example.com", "Reporter " + i);
      dataService.addUserToTeam(reporter, team, TeamRole.MEMBER);
      reporters.add(reporter);
    }
    post = dataService.createPost(team, author, "Post", Instant.now());
    comment = dataService.createComment(author, post, "Comment");
  }

  @Test
  void secondAndThirdReportsAtTheSameInstant_hideThePost() throws Exception {
    alreadyReported(ReportTargetType.POST, post.getId(), 1);
    assertNull(postHiddenAt());

    raceReports(ReportTargetType.POST, post.getId(), reporters.get(1), reporters.get(2));

    assertEquals(3, dataService.reportCount());
    assertNotNull(postHiddenAt(), "three reporters, and the post is still visible");
  }

  @Test
  void secondAndThirdReportsAtTheSameInstant_hideTheComment() throws Exception {
    alreadyReported(ReportTargetType.COMMENT, comment.getId(), 1);
    assertNull(commentHiddenAt());

    raceReports(ReportTargetType.COMMENT, comment.getId(), reporters.get(1), reporters.get(2));

    assertEquals(3, dataService.reportCount());
    assertNotNull(commentHiddenAt(), "three reporters, and the comment is still visible");
  }

  /**
   * The report that waited finds the row changed by the one that hid it: the refresh reads that
   * state, where a plain {@code lock()} would fail its version check and lose the report.
   */
  @Test
  void aReportWaitingBehindTheOneThatHides_isStillFiled() throws Exception {
    alreadyReported(ReportTargetType.POST, post.getId(), 2);

    raceReports(ReportTargetType.POST, post.getId(), reporters.get(2), reporters.get(3));

    assertEquals(4, dataService.reportCount());
    assertNotNull(postHiddenAt());
  }

  private void alreadyReported(ReportTargetType type, Long targetId, int count) {
    for (User reporter : reporters.subList(0, count)) {
      dataService.createReport(team, reporter, type, targetId, author, ReportReason.SPAM);
    }
  }

  private void raceReports(ReportTargetType type, Long targetId, User first, User second)
      throws Exception {
    ReportRequest request =
        new ReportRequest(
            team.getSlug(), type, TsidUtils.toString(targetId), ReportReason.SPAM, null);
    race.run(
        domain,
        first,
        () -> reportService.report(request),
        second,
        () -> reportService.report(request));
  }

  private Instant postHiddenAt() {
    return QuarkusTransaction.requiringNew()
        .call(() -> postRepository.findById(post.getId()).getModerationHiddenAt());
  }

  private Instant commentHiddenAt() {
    return QuarkusTransaction.requiringNew()
        .call(() -> commentRepository.findById(comment.getId()).getModerationHiddenAt());
  }
}
