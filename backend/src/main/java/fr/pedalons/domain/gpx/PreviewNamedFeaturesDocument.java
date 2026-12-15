package fr.pedalons.domain.gpx;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import fr.pedalons.domain.route.NamedFeaturesDocument;
import java.io.Serializable;
import java.util.ArrayList;
import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * The named passes, saddles and peaks of a GPX-tool preview, as stored in its {@code named_features}
 * JSONB column (docs/LEDGER_*.md API-281): one document per track, null where a track has none. Not
 * part of the contract.
 *
 * <p>Only read back while {@code trackRevision} is the {@code files_revision} of the preview and the
 * number of tracks is the one of the preview: the previous release of a rolling deploy rewrites a
 * preview's track without touching the column (it does not know it). A preview saved before the
 * column existed has none and is named at its next save or HD catch-up; there is no backfill.
 *
 * @param trackRevision the {@code files_revision} of the tracks the documents describe
 */
// Read by JsonbMapper, a plain Jackson ObjectMapper that fails on unknown properties (see
// TrackSurfaceDocument).
@JsonIgnoreProperties(ignoreUnknown = true)
public record PreviewNamedFeaturesDocument(
    long trackRevision, List<@Nullable NamedFeaturesDocument> tracks) implements Serializable {

  public PreviewNamedFeaturesDocument withTrackRevision(long revision) {
    return new PreviewNamedFeaturesDocument(revision, tracks);
  }

  /**
   * The document for the tracks of revision {@code revision}, given the documents of the tracks in
   * order; null when no track has one (the service gave none: nothing to store).
   */
  public static @Nullable PreviewNamedFeaturesDocument of(
      long revision, List<@Nullable NamedFeaturesDocument> tracks) {
    if (tracks.stream().allMatch(d -> d == null)) {
      return null;
    }
    return new PreviewNamedFeaturesDocument(revision, new ArrayList<>(tracks));
  }
}
