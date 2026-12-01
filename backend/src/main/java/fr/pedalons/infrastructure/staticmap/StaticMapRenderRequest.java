package fr.pedalons.infrastructure.staticmap;

import java.util.List;

/**
 * Body of {@code POST /v1/render} (static-map/CLAUDE.md, « HTTP contract »). Points are {@code
 * [lon, lat]}; {@code tone} is {@code light} or {@code dark}, {@code palette} {@code track} or
 * {@code multiTrack}.
 */
public record StaticMapRenderRequest(
    String tone,
    String palette,
    int width,
    int height,
    double scale,
    double margin,
    List<List<double[]>> tracks) {}
