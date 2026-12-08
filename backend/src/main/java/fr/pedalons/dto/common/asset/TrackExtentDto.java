package fr.pedalons.dto.common.asset;

import fr.pedalons.domain.asset.TrackExtent;
import fr.pedalons.dto.validation.ValidateSchema;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(
    description =
        "The part of a square map thumbnail its tracks take, margin included, as fractions of its"
            + " side, centred in the picture. To show every track whole in a box of W x H, draw the"
            + " picture at side min(W / width, H / height), centred, and clip it: up to a box of"
            + " 3.5:1 the map covers it entirely.")
@ValidateSchema
public record TrackExtentDto(
    @Schema(description = "Fraction of the side, in ]0, 1]", required = true) double width,
    @Schema(description = "Fraction of the side, in ]0, 1]", required = true) double height) {

  public static @Nullable TrackExtentDto fromNullable(@Nullable TrackExtent extent) {
    return extent == null ? null : new TrackExtentDto(extent.width(), extent.height());
  }
}
