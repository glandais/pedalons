package fr.pedalons.enums;

/**
 * Cycling climb categorization, from the length in meters times the average gradient in percent. A
 * climb scoring under 8000 has no category.
 */
public enum ClimbCategory {
  /** Hors Catégorie (Beyond Category), the most difficult climbs: score of 80000 or more. */
  HC,

  /** Category 1, very difficult climbs: score from 64000. */
  CAT1,

  /** Category 2, difficult climbs: score from 32000. */
  CAT2,

  /** Category 3, moderate climbs: score from 16000. */
  CAT3,

  /** Category 4, easy climbs: score from 8000. */
  CAT4
}
