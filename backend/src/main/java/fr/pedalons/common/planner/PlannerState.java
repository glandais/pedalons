package fr.pedalons.common.planner;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import fr.pedalons.dto.router.request.RouterProfile;
import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.service.route.GpxLimits;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import java.io.Serializable;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

/**
 * Editing state of the route planner (docs/LEDGER_*.md WEB-100, C4a): the pieces of the track and
 * the junctions between them. A track of {@code n} pieces has {@code n + 1} junctions, so continuity
 * holds by construction. The server derives the saved track from it.
 */
@Schema(description = "Editing state of the route planner")
@ValidateSchema
@JsonIgnoreProperties(ignoreUnknown = true)
public record PlannerState(
    @Schema(required = true) int version,
    @Schema(required = true) RouterProfile profile,
    @Schema(required = true) @Size(max = GpxLimits.MAX_PLANNER_SOURCES)
        List<@Valid PlannerSource> sources,
    @Schema(required = true) @Size(max = GpxLimits.MAX_PLANNER_PIECES + 1)
        List<@Valid PlannerJunction> junctions,
    @Schema(required = true) @Size(max = GpxLimits.MAX_PLANNER_PIECES)
        List<@Valid PlannerPiece> pieces)
    implements Serializable {

  /**
   * Whether the user drew any of it: one routed or straight piece (docs/LEDGER_*.md API-127; a hop
   * of no length between two sources is none, WEB-350), or a
   * piece of a proposal of the route generator, which counts as a drawing (docs/LEDGER_*.md WEB-179,
   * owner's decision §10.3 of the generator's plan).
   */
  public boolean drawn() {
    for (int k = 0; k < pieces.size(); k++) {
      PlannerPiece piece = pieces.get(k);
      if (piece.mode() == PlannerPieceMode.IMPORTED) {
        if (generatedSource(piece.source())) {
          return true;
        }
      } else if (!isHop(k)) {
        return true;
      }
    }
    return false;
  }

  /**
   * A routed piece of no length and no climb between two junctions at one place: the join of two
   * sources at the turning point of an out-and-back of an import (docs/LEDGER_*.md WEB-350). It is
   * no drawing.
   */
  private boolean isHop(int k) {
    PlannerPiece piece = pieces.get(k);
    if (piece.mode() != PlannerPieceMode.ROUTED
        || (piece.line() != null && !piece.line().isEmpty())
        || (piece.ascend() != null && piece.ascend() > 0)
        || k + 1 >= junctions.size()) {
      return false;
    }
    PlannerJunction a = junctions.get(k);
    PlannerJunction b = junctions.get(k + 1);
    return Math.abs(a.lng() - b.lng()) <= HOP_EPSILON && Math.abs(a.lat() - b.lat()) <= HOP_EPSILON;
  }

  /** Degrees (about 10 cm): the resolution of a saved junction. */
  private static final double HOP_EPSILON = 1e-6;

  private boolean generatedSource(@Nullable Integer index) {
    return index != null
        && index >= 0
        && index < sources.size()
        && Boolean.TRUE.equals(sources.get(index).generated());
  }
}
