package fr.pedalons.dto.router.response;

import org.jspecify.annotations.Nullable;

/** What the engine points at on a fitted line. */
public enum RouteMatchFlagKind {
  /** A wrong-way stretch kept because going around it would cost far too much: to push the bike. */
  ON_FOOT("on_foot"),
  /** A wrong-way stretch kept for want of any legal way. */
  WRONG_WAY("wrong_way"),
  /** No road under the line, or pieces that cannot be joined: the stretch is the line as received. */
  OFF_NETWORK("off_network"),
  /** A legal way markedly longer or further from the line than what was drawn. */
  DETOUR("detour");

  private final String wire;

  RouteMatchFlagKind(String wire) {
    this.wire = wire;
  }

  /** The kind the engine names, or null for one this version does not know (a newer engine). */
  public static @Nullable RouteMatchFlagKind fromWire(@Nullable String kind) {
    for (RouteMatchFlagKind k : values()) {
      if (k.wire.equals(kind)) {
        return k;
      }
    }
    return null;
  }
}
