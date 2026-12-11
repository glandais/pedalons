package fr.pedalons.enums;

/**
 * Units a member reads distances, speeds, elevation and weather in. {@code UK} mixes them: miles,
 * mph and feet, but °C and mm (ledger {@code docs/LEDGER_NEXT.md API-103}). Clients pick each
 * quantity's unit from this preset; adding a value needs a migration widening {@code
 * users_unit_system_check}.
 */
public enum UnitSystem {
  METRIC,
  IMPERIAL,
  UK
}
