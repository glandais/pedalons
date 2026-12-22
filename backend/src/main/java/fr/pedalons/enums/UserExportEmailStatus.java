package fr.pedalons.enums;

/**
 * Where the "export ready" email of a {@link UserExportStatus#READY} export stands. Derived on read,
 * never stored (docs/LEDGER_*.md WEB-399).
 */
public enum UserExportEmailStatus {
  /** Not sent yet; a send is in progress or a retry is due. */
  PENDING,
  /** Handed to the mail relay. */
  SENT,
  /** Given up: no other attempt will be made. */
  ABANDONED
}
