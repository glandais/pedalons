package fr.pedalons.domain.feedback;

import fr.pedalons.enums.GithubSyncStatus;
import java.time.Instant;
import org.jspecify.annotations.Nullable;

/**
 * What {@code FeedbackGithubWorker} keeps on a row to space out its retries (docs/LEDGER_*.md
 * ISSUE-13).
 */
public interface GithubRetryable {

  GithubSyncStatus getGithubStatus();

  void setGithubStatus(GithubSyncStatus status);

  int getGithubAttempts();

  void setGithubAttempts(int attempts);

  int getGithubFailures();

  void setGithubFailures(int failures);

  @Nullable Instant getGithubRetryAt();

  void setGithubRetryAt(@Nullable Instant retryAt);

  /** Whether the row may be tried again: never failed, or its wait is over. */
  default boolean isGithubRetryDue(Instant now) {
    Instant retryAt = getGithubRetryAt();
    return retryAt == null || !retryAt.isAfter(now);
  }
}
