package fr.pedalons.common;

import fr.pedalons.common.exception.BadRequestException;
import fr.pedalons.dto.error.ErrorCode;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import org.jspecify.annotations.Nullable;

/**
 * Reads an ISO-8601 instant query parameter ({@code from}, {@code to}). A malformed one is the
 * caller's error: a 400, not the 500 a bare {@link Instant#parse} gives — {@link
 * DateTimeParseException} is no {@link IllegalArgumentException} (docs/LEDGER_*.md API-91).
 */
public final class QueryInstants {

  private QueryInstants() {}

  /**
   * The contract's description of {@code ?updatedSince=}, shared by every listing that offers it
   * (docs/LEDGER_*.md API-23).
   */
  public static final String UPDATED_SINCE_PARAM_DESCRIPTION =
      "Only the items whose own content was last written at or after this instant (inclusive:"
          + " updatedAt >= updatedSince), compared with each item's updatedAt. An ISO-8601 instant"
          + " with 'Z' or an offset, e.g. 2026-12-14T10:00:00Z; encode '+' as %2B. A date alone or"
          + " a time without an offset is a 400; an empty value counts as omitted; a future instant"
          + " is no error and usually yields an empty list. Narrows the list, never widens it:"
          + " order and pagination are unchanged. Deleted items are not reported, except to whom"
          + " the list already shows them (a team administrator, with deleted: true), and an item"
          + " that leaves the caller's view is never reported: a client keeping a copy must re-read"
          + " the full list from time to time. Counters, weather, thumbnails and the caller's own"
          + " fields can change without updatedAt. For the next call, take the response's Date"
          + " header (or the largest updatedAt received) minus a few minutes: a slow write can"
          + " commit with an earlier updatedAt, and duplicates are harmless.";

  public static @Nullable Instant parse(@Nullable String value) {
    if (value == null) {
      return null;
    }
    try {
      return Instant.parse(value);
    } catch (DateTimeParseException e) {
      throw new BadRequestException(ErrorCode.BAD_REQUEST, e);
    }
  }
}
