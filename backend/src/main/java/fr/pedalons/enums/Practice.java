package fr.pedalons.enums;

/**
 * What a ride group rides — road, gravel, mountain bike (docs/LEDGER_*.md API-232). Distinct from
 * RouteGeneratorType on purpose: a group does not depend on the generator; a client maps one to the
 * other.
 */
public enum Practice {
  ROAD,
  GRAVEL,
  MTB
}
