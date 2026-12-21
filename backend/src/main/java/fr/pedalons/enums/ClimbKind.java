package fr.pedalons.enums;

/**
 * The kind of a climb whose French name the backend built from a place (docs/LEDGER_*.md WEB-367):
 * what « Côte de X » and « Montée de X » say, so that a client words it in its own language.
 */
public enum ClimbKind {
  /** « Côte de X »: a climb of under 300 m of gain to a town or a village. */
  COTE,

  /** « Montée de X »: a longer one, or any climb to a peak known by its article (« Montée du X »). */
  MONTEE
}
