package fr.pedalons.service.weather;

import java.time.Instant;
import org.jspecify.annotations.Nullable;

/** A point's weather decided without reading the cache (docs/LEDGER_*.md API-232). */
public record PointWeather(DepartureWeather departure, @Nullable Instant availableFrom) {}
