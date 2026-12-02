package fr.pedalons.service.ride;

import static org.junit.jupiter.api.Assertions.assertEquals;

import fr.pedalons.service.ride.RideDisplayFigures.Figures;
import fr.pedalons.service.ride.RideDisplayFigures.GroupRoute;
import fr.pedalons.service.ride.RideDisplayFigures.RouteFigures;
import java.util.List;
import org.junit.jupiter.api.Test;

/** The rule of docs/LEDGER_*.md API-178, without a database. A ride has no route of its own. */
class RideDisplayFiguresTest {

  private static final RouteFigures FIFTY = new RouteFigures(2L, 50000f, 500f);
  private static final RouteFigures NINETY = new RouteFigures(3L, 90000f, 1500f);

  private static Figures figures(RouteFigures route) {
    return new Figures(route.distance(), route.elevationGain());
  }

  @Test
  void registered_getsTheirGroupsOwnRoute() {
    List<GroupRoute> groups = List.of(new GroupRoute(10L, FIFTY), new GroupRoute(11L, NINETY));
    assertEquals(figures(NINETY), RideDisplayFigures.resolve(groups, 11L));
  }

  /** No route of the ride to fall back on: a group without one rides nothing. */
  @Test
  void registered_inAGroupWithoutRoute_getsNothing() {
    List<GroupRoute> groups = List.of(new GroupRoute(10L, NINETY), new GroupRoute(11L, null));
    assertEquals(Figures.NONE, RideDisplayFigures.resolve(groups, 11L));
  }

  @Test
  void registered_withNoRouteAnywhere_getsNothing() {
    List<GroupRoute> groups = List.of(new GroupRoute(10L, null));
    assertEquals(Figures.NONE, RideDisplayFigures.resolve(groups, 10L));
  }

  @Test
  void notRegistered_groupsWithoutRoute_getsNothing() {
    List<GroupRoute> groups = List.of(new GroupRoute(10L, null), new GroupRoute(11L, null));
    assertEquals(Figures.NONE, RideDisplayFigures.resolve(groups, null));
  }

  @Test
  void notRegistered_noGroup_getsNothing() {
    assertEquals(Figures.NONE, RideDisplayFigures.resolve(List.of(), null));
  }

  @Test
  void registered_inAGroupOfNoGroupAtAll_getsNothing() {
    assertEquals(Figures.NONE, RideDisplayFigures.resolve(List.of(), 10L));
  }

  @Test
  void notRegistered_everyGroupOnTheSameRoute_getsIt() {
    List<GroupRoute> groups = List.of(new GroupRoute(10L, FIFTY), new GroupRoute(11L, FIFTY));
    assertEquals(figures(FIFTY), RideDisplayFigures.resolve(groups, null));
  }

  @Test
  void notRegistered_groupsOnDifferentRoutes_getsNothing() {
    List<GroupRoute> groups = List.of(new GroupRoute(10L, FIFTY), new GroupRoute(11L, NINETY));
    assertEquals(Figures.NONE, RideDisplayFigures.resolve(groups, null));
  }

  @Test
  void notRegistered_oneGroupRidingNothing_getsNothing() {
    List<GroupRoute> groups = List.of(new GroupRoute(10L, FIFTY), new GroupRoute(11L, null));
    assertEquals(Figures.NONE, RideDisplayFigures.resolve(groups, null));
  }

  /** A registration in a group the list does not hold falls back on the not-registered rule. */
  @Test
  void registeredGroupUnknown_fallsBackOnTheSharedRoute() {
    List<GroupRoute> groups = List.of(new GroupRoute(10L, FIFTY), new GroupRoute(11L, FIFTY));
    assertEquals(figures(FIFTY), RideDisplayFigures.resolve(groups, 99L));
  }
}
