package fr.pedalons.service.change;

/**
 * What happened to the content in a {@link ContentChange}; the observers pick the natures they care
 * about (docs/LEDGER_*.md API-242).
 */
public enum ChangeNature {
  /** Saved for the first time. */
  CREATED,
  /** Fields edited, the track (for a route) untouched. */
  EDITED,
  /** Status changed alone, or by the scheduled publication. */
  STATUS,
  /** A route got a new track, or its track was rewritten with another geometry. */
  TRACK,
  /** The HD elevation write of a route or a preview landed. */
  ELEVATION_HD,
  /** Soft-deleted, by its team or by the moderation. */
  DELETED,
  /** Soft-deleted before, live again. */
  RESTORED,
  /** Weather cells for the content arrived (client signal only, docs/LEDGER_*.md API-243). */
  WEATHER,
  /** The thumbnail was drawn (client signal only, docs/LEDGER_*.md API-243). */
  THUMBNAIL,
  /**
   * A text written after a ride changed, nothing else of the ride (client signal only,
   * docs/LEDGER_*.md API-347). Never {@code EDITED}: that one drops the ride's weather needs.
   */
  STORY
}
