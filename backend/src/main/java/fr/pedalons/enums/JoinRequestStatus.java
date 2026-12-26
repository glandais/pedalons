package fr.pedalons.enums;

/**
 * Where a request to join a team stands (docs/LEDGER_*.md API-341). An accepted one is deleted, the
 * membership replaces it.
 */
public enum JoinRequestStatus {
  /** Waiting for an administrator of the team. */
  PENDING,
  /** Refused: kept until the person may ask again, without its message. */
  DECLINED,
  /**
   * Taken back by the person. Never returned by the API: kept for a day, without its message, so
   * that it still counts against the daily limit on requests.
   */
  WITHDRAWN
}
