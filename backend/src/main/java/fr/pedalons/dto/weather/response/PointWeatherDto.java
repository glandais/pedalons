package fr.pedalons.dto.weather.response;

import fr.pedalons.dto.validation.ValidateSchema;
import java.time.Instant;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(description = "The weather at one point and one instant, read from the server's cache")
@ValidateSchema
public record PointWeatherDto(
    @Nullable
        @Schema(
            description =
                "For NOT_YET_AVAILABLE: when the forecast opens, seven days before the instant")
        Instant availableFrom,
    @Schema(
            description =
                "The forecast at the point at the instant. OK and STALE carry conditions;"
                    + " UNAVAILABLE: the server has asked for it, read again a few seconds later;"
                    + " NOT_YET_AVAILABLE beyond seven days; OUT_OF_RANGE for an instant already"
                    + " past.",
            required = true)
        DepartureWeatherDto departure,
    @Schema(description = "The credit the forecast's licence asks for", required = true)
        WeatherAttributionDto attribution) {}
