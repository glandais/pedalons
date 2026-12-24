package fr.pedalons.dto.routes.response;

import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.enums.TrackSurface;
import fr.pedalons.enums.TrackTraffic;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

/** A stretch of a track with one surface class (docs/LEDGER_*.md WEB-100, C1b). */
@Schema(
    description =
        "A stretch of a track with one surface class, in metres along the track (the M of its"
            + " line). Two neighbours may share their class and differ by their traffic")
@ValidateSchema
public record SurfaceSpanDto(
    @Schema(description = "Start, metres along the track", required = true) double from,
    @Schema(description = "End, metres along the track", required = true) double to,
    @Schema(required = true) TrackSurface surface,
    @Schema(
            description =
                "The motor traffic to expect, on a PAVED stretch only: deduced from the"
                    + " OpenStreetMap class of the road, never a count. Absent when unknown")
        @Nullable TrackTraffic traffic) {

  /** Without a traffic: not asphalt, or unknown. */
  public SurfaceSpanDto(double from, double to, TrackSurface surface) {
    this(from, to, surface, null);
  }
}
