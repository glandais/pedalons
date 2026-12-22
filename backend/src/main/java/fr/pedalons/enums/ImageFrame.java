package fr.pedalons.enums;

import java.util.Locale;

/**
 * The framing an image is asked for, on top of its size (the {@code frame} query parameter of the
 * image downloads). Omitted, the picture is served as stored.
 */
public enum ImageFrame {

  /** The link-preview card (1200 × 630), cut around the tracks of a map thumbnail. */
  CARD;

  /** Accepts {@code card} as readily as {@code CARD}; JAX-RS prefers it to {@code valueOf}. */
  public static ImageFrame fromString(String value) {
    return valueOf(value.trim().toUpperCase(Locale.ROOT));
  }
}
