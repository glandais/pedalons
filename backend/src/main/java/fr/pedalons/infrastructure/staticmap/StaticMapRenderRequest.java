package fr.pedalons.infrastructure.staticmap;

import java.util.List;

/**
 * Body of {@code POST /v1/render} ({@link StaticMapClient} says where its contract is). Points are {@code
 * [lon, lat]}; {@code tone} is {@code light} or {@code dark}, {@code palette} {@code track} or
 * {@code multiTrack}, {@code format} {@code png} or {@code webp}.
 */
public record StaticMapRenderRequest(
    String tone,
    String palette,
    int width,
    int height,
    double scale,
    double margin,
    double maxRatio,
    double widen,
    String format,
    List<List<double[]>> tracks) {}
