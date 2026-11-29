package fr.pedalons.dto.weather.response;

import org.jspecify.annotations.Nullable;

/**
 * What {@code getDepartureWeather} answers: the body, and the validator the resource puts in {@code
 * ETag}.
 *
 * @param etag a digest of the body; null when the body must not be cached at all ({@code
 *     UNAVAILABLE}: the client is to read again)
 */
public record PointWeatherAnswer(PointWeatherDto body, @Nullable String etag) {}
