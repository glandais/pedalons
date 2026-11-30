package fr.pedalons.dto.config;

import org.eclipse.microprofile.openapi.annotations.media.Schema;

/**
 * How a client shades the relief over a basemap. Declared per basemap on the server because the
 * answer depends on what the basemap already draws: SCAN 25 and Michelin carry their own relief
 * shading, and the light of the shading veils an aerial image or a dark map (docs/LEDGER_*.md
 * BRAND-12).
 */
@Schema(
    description =
        "How a client shades the relief over a basemap: FULL draws the shadows and the light,"
            + " SHADOW the shadows only (the light would veil an aerial or a dark map), NONE"
            + " nothing (the basemap already draws its relief)")
public enum HillshadeMode {
  FULL,
  SHADOW,
  NONE
}
