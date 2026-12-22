package fr.pedalons.enums;

/**
 * Where a feedback or an error signature stands with its GitHub issue. The row is stored first and
 * published by {@code FeedbackGithubWorker}: a report must never be lost because GitHub is slow,
 * down, or not configured.
 */
public enum GithubSyncStatus {
  /** Not published yet — including when no GitHub token is configured, or while GitHub is down. */
  PENDING,
  CREATED,
  /**
   * Given up: GitHub refused the content (422) {@code FeedbackGithubWorker#MAX_REFUSALS} times. No
   * other failure leads here (docs/LEDGER_*.md ISSUE-13). The row stays, for the operator.
   */
  FAILED
}
