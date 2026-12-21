package fr.pedalons.dto.router.request;

/** An option of the engine of osm-route-details that the planner screen can offer. */
public enum RouterEngineOption {
  /** The traffic cursor ({@code useRoads}). */
  USE_ROADS,
  /** The switch that makes main roads cost more ({@code avoidMainRoads}). */
  AVOID_MAIN_ROADS,
  /**
   * The engine fits a drawn line on the road graph ({@code POST /api/router/match}), which is what
   * reversing a route needs: a client that does not see it keeps the plain reversal.
   */
  MATCH
}
