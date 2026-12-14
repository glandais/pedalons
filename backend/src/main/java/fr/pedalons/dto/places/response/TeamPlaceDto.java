package fr.pedalons.dto.places.response;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.place.Place;
import fr.pedalons.dto.common.GeoJsonPoint;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.geolatte.geom.G2D;
import org.geolatte.geom.Point;
import org.jspecify.annotations.Nullable;

/**
 * A place as the {@code /places} endpoints return it, to organizers and admins only: {@link
 * PlaceDetailDto} plus the internal notes. {@link PlaceDetailDto} (embedded in rides, stages,
 * templates and the team, read by members and the public) must never carry the notes.
 */
public record TeamPlaceDto(
    @Schema(description = "Place ID (TSID)", examples = "0h4a8xzk8jv80", required = true) String id,
    @Schema(required = true) String name,
    @Nullable String address,
    @Nullable String link,
    @Schema(required = true) boolean startPlace,
    @Schema(required = true) boolean endPlace,
    @Schema(implementation = GeoJsonPoint.class) @Nullable Point<G2D> geometry,
    @Schema(description = "Internal notes, organizers and admins only") @Nullable String notes) {
  public static TeamPlaceDto from(Place place) {
    return new TeamPlaceDto(
        TsidUtils.toString(place.getId()),
        place.getName(),
        place.getAddress(),
        place.getLink(),
        place.isStartPlace(),
        place.isEndPlace(),
        place.getGeometry(),
        place.getNotes());
  }
}
