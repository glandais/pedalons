package fr.pedalons.infrastructure.github;

import org.jspecify.annotations.Nullable;

/**
 * A GitHub call that failed — transport error, non-2xx answer or unusable one. The caller retries
 * later.
 */
public class GitHubException extends RuntimeException {

  private static final int UNPROCESSABLE_CONTENT = 422;

  private final @Nullable Integer status;

  /** Without a status: GitHub was not reached, or its answer could not be used. */
  public GitHubException(String message) {
    this(message, null, null);
  }

  public GitHubException(String message, @Nullable Throwable cause) {
    this(message, null, cause);
  }

  /**
   * @param status the HTTP status GitHub answered, null when there is none to go by
   */
  public GitHubException(String message, @Nullable Integer status, @Nullable Throwable cause) {
    super(message, cause);
    this.status = status;
  }

  public @Nullable Integer getStatus() {
    return status;
  }

  /**
   * Whether GitHub refused what was sent. Everything else is about the token, the repository or
   * GitHub itself, and says nothing of the row being published: a 404 is what a private repository
   * answers to a token that cannot see it, a 410 a repository whose issues are turned off
   * (docs/LEDGER_*.md ISSUE-13).
   */
  public boolean isContentRefused() {
    return status != null && status == UNPROCESSABLE_CONTENT;
  }
}
