package fr.pedalons.service.route;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;

import fr.pedalons.domain.route.ClimbData;
import fr.pedalons.domain.route.GpxTrack.TrackPoint;
import fr.pedalons.domain.route.NamedFeaturesDocument.Feature;
import fr.pedalons.dto.routes.response.ClimbDto;
import fr.pedalons.dto.routes.response.TrackDto;
import fr.pedalons.enums.ClimbKind;
import fr.pedalons.enums.ClimbNameSource;
import fr.pedalons.enums.WaypointType;
import fr.pedalons.infrastructure.gpx.WaypointFormats;
import fr.pedalons.service.route.ClimbNaming.ClimbName;
import fr.pedalons.service.route.ClimbNaming.NamedPoint;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

/**
 * A climb is named after the waypoint the route's author put at its top (docs/LEDGER_*.md API-10),
 * else after the OSM pass, saddle or peak stored for the track (docs/LEDGER_*.md API-281), else
 * after the town or village it ends in (docs/LEDGER_*.md API-282), and nothing else.
 */
class ClimbNamingTest {

  /** A straight track heading north, one point every 100 m (about 0.0009° of latitude). */
  private static final double STEP_DEG = 100 / 111_195.0;

  private static List<TrackPoint> track(int points) {
    List<TrackPoint> track = new ArrayList<>();
    for (int i = 0; i < points; i++) {
      track.add(new TrackPoint(45.0 + i * STEP_DEG, 6.0, 100 + i * 5.0, i * 100.0));
    }
    return track;
  }

  private static ClimbData climb(double startDist, double endDist) {
    double length = endDist - startDist;
    // The track rises 5 m per 100 m: the elevation of the track at a distance
    return new ClimbData(
        startDist,
        100 + startDist * 0.05,
        endDist,
        100 + endDist * 0.05,
        length,
        length * 0.05,
        length * 0.05,
        0,
        5,
        5,
        List.of());
  }

  private static NamedPoint near(TrackPoint p, double metersEast, String name) {
    return new NamedPoint(
        name, p.lat(), p.lng() + metersEast / (111_195.0 * Math.cos(Math.toRadians(p.lat()))));
  }

  @Test
  void aWaypointAtTheSummit_namesTheClimb() {
    List<TrackPoint> track = track(50);
    ClimbData climb = climb(1000, 3000);

    assertEquals(
        "Col du Test",
        ClimbNaming.nameOf(climb, track, List.of(near(track.get(30), 120, "  Col du Test  "))));
  }

  @Test
  void theClosestWaypointToTheSummitWins() {
    List<TrackPoint> track = track(50);

    assertEquals(
        "Col",
        ClimbNaming.nameOf(
            climb(1000, 3000),
            track,
            List.of(near(track.get(30), 250, "Café"), near(track.get(30), 20, "Col"))));
  }

  @Test
  void aWaypointFartherThanTheThreshold_namesNothing() {
    List<TrackPoint> track = track(50);

    assertNull(
        ClimbNaming.nameOf(
            climb(1000, 3000), track, List.of(near(track.get(30), 400, "Hameau d'en bas"))));
    // Nor does a waypoint at the foot of the climb.
    assertNull(
        ClimbNaming.nameOf(climb(1000, 3000), track, List.of(near(track.get(10), 0, "Départ"))));
  }

  @Test
  void aBlankWaypointName_namesNothing() {
    List<TrackPoint> track = track(50);

    assertNull(ClimbNaming.nameOf(climb(1000, 3000), track, List.of(near(track.get(30), 0, "  "))));
  }

  @Test
  void trackDto_namesEachClimbOnItsOwn_andLeavesTheOthersNull() {
    List<TrackPoint> track = track(80);
    TrackDto dto =
        TrackDto.of(
            track,
            List.of(climb(500, 2000), climb(4000, 6000)),
            List.of(near(track.get(60), 50, "Côte de la Fin")));

    List<String> names = dto.climbs().stream().map(ClimbDto::name).toList();
    assertNull(names.get(0));
    assertEquals("Côte de la Fin", names.get(1));
  }

  @Test
  void summitTypedWaypoint_winsOverACloserUntypedOne() {
    List<TrackPoint> track = track(50);
    ClimbData climb = climb(1000, 3000);
    NamedPoint closerCafe = near(track.get(30), 10, "Café");
    NamedPoint typedSummit =
        new NamedPoint(
            "Col du Test",
            near(track.get(30), 200, "x").lat(),
            near(track.get(30), 200, "x").lng(),
            WaypointType.SUMMIT);

    assertEquals("Col du Test", ClimbNaming.nameOf(climb, track, List.of(closerCafe, typedSummit)));
    // Without a summit within reach, any named point still does
    assertEquals("Café", ClimbNaming.nameOf(climb, track, List.of(closerCafe)));
  }

  // ---------------------------------------------------------------- OSM candidates (API-281)

  /** The track at index 30 is the summit of {@code climb(1000, 3000)}, 250 m high. */
  private static final double TOP_ELE = 250;

  private static Feature feature(
      String type, String name, TrackPoint at, double metersEast, Double eleDem, boolean onRoute) {
    NamedPoint p = near(at, metersEast, name);
    return new Feature(
        type,
        name,
        null,
        null,
        eleDem,
        "mapterhorn",
        "node",
        name.hashCode(),
        null,
        p.lat(),
        p.lng(),
        0,
        metersEast,
        false,
        onRoute);
  }

  private static Feature feature(
      String type, String name, TrackPoint at, double metersEast, Double eleDem) {
    return feature(type, name, at, metersEast, eleDem, false);
  }

  private static Feature withEle(Feature f, Double ele, Double eleDem) {
    return new Feature(
        f.type(),
        f.name(),
        f.nameFr(),
        ele,
        eleDem,
        f.eleDemOrigin(),
        f.osmType(),
        f.osmId(),
        f.wikidata(),
        f.lat(),
        f.lon(),
        f.d(),
        f.offset(),
        f.onWay(),
        f.onRoute());
  }

  private static Feature withNameFr(Feature f, String nameFr) {
    return new Feature(
        f.type(),
        f.name(),
        nameFr,
        f.ele(),
        f.eleDem(),
        f.eleDemOrigin(),
        f.osmType(),
        f.osmId(),
        f.wikidata(),
        f.lat(),
        f.lon(),
        f.d(),
        f.offset(),
        f.onWay(),
        f.onRoute());
  }

  private static ClimbName osm(List<TrackPoint> track, List<NamedPoint> waypoints, Feature... fs) {
    return ClimbNaming.nameOf(climb(1000, 3000), track, waypoints, List.of(fs));
  }

  @Test
  void summitWaypoint_beatsAnOsmPassAtTheTop() {
    List<TrackPoint> track = track(50);
    NamedPoint summit =
        new NamedPoint(
            "Mon col",
            near(track.get(30), 100, "x").lat(),
            near(track.get(30), 100, "x").lng(),
            WaypointType.SUMMIT);

    ClimbName name =
        osm(track, List.of(summit), feature("pass", "Col du Galibier", track.get(30), 0, TOP_ELE));

    assertEquals(new ClimbName("Mon col", ClimbNameSource.WAYPOINT), name);
  }

  @Test
  void anyWaypoint_beatsAnOsmPass() {
    List<TrackPoint> track = track(50);

    ClimbName name =
        osm(
            track,
            List.of(near(track.get(30), 200, "Ravito")),
            feature("pass", "Col du Galibier", track.get(30), 0, TOP_ELE));

    assertEquals(new ClimbName("Ravito", ClimbNameSource.WAYPOINT), name);
  }

  // ------------------------------------------------ a waypoint that is not a place (API-335)

  private static NamedPoint typed(TrackPoint p, double metersEast, String name, WaypointType type) {
    NamedPoint at = near(p, metersEast, name);
    return new NamedPoint(name, at.lat(), at.lng(), type);
  }

  @ParameterizedTest
  @EnumSource(
      value = WaypointType.class,
      names = {"WATER", "SUPPLY", "TOILETS", "DANGER", "BIKE_SHOP", "REGROUP", "SPLIT"})
  void aWaypointThatIsNotAPlace_namesNothing_andLeavesTheOsmPass(WaypointType type) {
    List<TrackPoint> track = track(50);
    List<NamedPoint> waypoints =
        List.of(typed(track.get(30), 50, WaypointFormats.label(type), type));

    assertNull(osm(track, waypoints));
    assertEquals(
        new ClimbName("Col du Galibier", ClimbNameSource.OSM),
        osm(track, waypoints, feature("pass", "Col du Galibier", track.get(30), 0, TOP_ELE)));
  }

  @ParameterizedTest
  @EnumSource(
      value = WaypointType.class,
      names = {"SUMMIT", "INFO", "CAFE", "VIEWPOINT", "REAL_START"})
  void aWaypointOfAnyOtherType_stillNamesTheClimb(WaypointType type) {
    List<TrackPoint> track = track(50);

    assertEquals(
        new ClimbName("Le Lieu", ClimbNameSource.WAYPOINT),
        osm(
            track,
            List.of(typed(track.get(30), 50, "Le Lieu", type)),
            feature("pass", "Col du Galibier", track.get(30), 0, TOP_ELE)));
  }

  /** An imported GPX rarely types its points: its passes are plain waypoints. */
  @Test
  void anImportedPassWithoutAType_namesTheClimb_withAndWithoutOsm() {
    List<TrackPoint> track = track(50);
    WaypointType untyped = WaypointFormats.fromGpx(null, null);
    List<NamedPoint> waypoints =
        List.of(typed(track.get(30), 50, "Col de la Croix de Fer", untyped));
    ClimbName expected = new ClimbName("Col de la Croix de Fer", ClimbNameSource.WAYPOINT);

    assertEquals(expected, osm(track, waypoints));
    assertEquals(
        expected,
        osm(track, waypoints, feature("pass", "Col du Galibier", track.get(30), 0, TOP_ELE)));
  }

  @Test
  void aCloserWaterPoint_doesNotHideAnUntypedPass() {
    List<TrackPoint> track = track(50);

    assertEquals(
        new ClimbName("Col de la Croix de Fer", ClimbNameSource.WAYPOINT),
        osm(
            track,
            List.of(
                typed(track.get(30), 50, "Eau", WaypointType.WATER),
                near(track.get(30), 200, "Col de la Croix de Fer"))));
  }

  @Test
  void waypointAddedAfterImport_winsOverTheStoredDocument() {
    List<TrackPoint> track = track(50);
    List<Feature> stored = List.of(feature("pass", "Col du Galibier", track.get(30), 0, TOP_ELE));
    ClimbData climb = climb(1000, 3000);

    assertEquals(
        new ClimbName("Col du Galibier", ClimbNameSource.OSM),
        ClimbNaming.nameOf(climb, track, List.of(), stored));
    // The same stored objects, a waypoint added since: the source changes, nothing is recomputed
    assertEquals(
        new ClimbName("Sommet", ClimbNameSource.WAYPOINT),
        ClimbNaming.nameOf(climb, track, List.of(near(track.get(30), 30, "Sommet")), stored));
  }

  @Test
  void osmPassAtTheTop_namesTheClimb_sourceOsm() {
    List<TrackPoint> track = track(50);

    ClimbName name =
        osm(track, List.of(), feature("pass", "Col du Test", track.get(30), 100, TOP_ELE));

    assertEquals(new ClimbName("Col du Test", ClimbNameSource.OSM), name);
    assertNull(osm(track, List.of()));
  }

  @Test
  void passOnRoute_at250m_names_offRouteAt250m_doesNot() {
    List<TrackPoint> track = track(50);

    assertEquals(
        "Col du Test",
        osm(track, List.of(), feature("pass", "Col du Test", track.get(30), 250, TOP_ELE, true))
            .name());
    assertNull(
        osm(track, List.of(), feature("pass", "Col du Test", track.get(30), 250, TOP_ELE, false)));
    // Not even on the route past 300 m
    assertNull(
        osm(track, List.of(), feature("pass", "Col du Test", track.get(30), 350, TOP_ELE, true)));
  }

  @Test
  void pass_beatsSaddle_beatsPeak_evenWhenFarther() {
    List<TrackPoint> track = track(50);
    Feature peak = feature("peak", "Pic Proche", track.get(30), 10, TOP_ELE);
    Feature saddle = feature("saddle", "Selle Moyenne", track.get(30), 150, TOP_ELE);
    Feature pass = feature("pass", "Col Lointain", track.get(30), 140, TOP_ELE);

    assertEquals("Col Lointain", osm(track, List.of(), peak, saddle, pass).name());
    assertEquals("Selle Moyenne", osm(track, List.of(), peak, saddle).name());
    assertEquals("Pic Proche", osm(track, List.of(), peak).name());
  }

  @Test
  void theClosestOfACategoryWins_thenTheClosestInElevation_thenTheLowestId() {
    List<TrackPoint> track = track(50);
    Feature far = feature("pass", "Loin", track.get(30), 100, TOP_ELE);
    Feature near = feature("pass", "Près", track.get(30), 20, TOP_ELE + 30);
    assertEquals("Près", osm(track, List.of(), far, near).name());

    Feature higher = feature("pass", "Plus haut", track.get(30), 50, TOP_ELE + 30);
    Feature level = feature("pass", "À niveau", track.get(30), 50, TOP_ELE);
    assertEquals("À niveau", osm(track, List.of(), higher, level).name());
    assertEquals("À niveau", osm(track, List.of(), level, higher).name());
  }

  @Test
  void elevationGapOver50m_rejects() {
    List<TrackPoint> track = track(50);

    assertNull(
        osm(track, List.of(), feature("pass", "Col trop haut", track.get(30), 0, TOP_ELE + 60)));
    assertNull(
        osm(track, List.of(), feature("saddle", "Selle basse", track.get(30), 0, TOP_ELE - 60)));
    assertEquals(
        "Col limite",
        osm(track, List.of(), feature("pass", "Col limite", track.get(30), 0, TOP_ELE - 49))
            .name());
  }

  @Test
  void eleDem_isPreferredOverOsmEle() {
    List<TrackPoint> track = track(50);
    Feature base = feature("pass", "Col du Test", track.get(30), 0, null);

    // OSM says 2000 m wrong, the DEM agrees with the road: kept
    assertEquals(
        "Col du Test", osm(track, List.of(), withEle(base, TOP_ELE + 500, TOP_ELE)).name());
    // OSM agrees, the DEM does not (the other way round): rejected
    assertNull(osm(track, List.of(), withEle(base, TOP_ELE, TOP_ELE + 200)));
    // Without the DEM, OSM's own is compared
    assertNull(osm(track, List.of(), withEle(base, TOP_ELE + 500, null)));
    assertEquals("Col du Test", osm(track, List.of(), withEle(base, TOP_ELE + 10, null)).name());
  }

  @Test
  void passWithoutElevation_isAccepted_peakWithoutElevation_isNot() {
    List<TrackPoint> track = track(50);

    assertEquals(
        "Col sans altitude",
        osm(track, List.of(), feature("pass", "Col sans altitude", track.get(30), 0, null)).name());
    assertEquals(
        "Selle sans altitude",
        osm(track, List.of(), feature("saddle", "Selle sans altitude", track.get(30), 0, null))
            .name());
    assertNull(osm(track, List.of(), feature("peak", "Pic sans altitude", track.get(30), 0, null)));
  }

  @Test
  void peakLowerThanTheTopBy30m_isRejected_higherBy40m_namesTheClimbAsIs() {
    List<TrackPoint> track = track(50);

    assertNull(osm(track, List.of(), feature("peak", "Mont Bas", track.get(30), 0, TOP_ELE - 30)));
    assertEquals(
        "Mont Haut",
        osm(track, List.of(), feature("peak", "Mont Haut", track.get(30), 0, TOP_ELE + 40)).name());
    assertNull(
        osm(track, List.of(), feature("peak", "Mont Trop Haut", track.get(30), 0, TOP_ELE + 60)));
  }

  @Test
  void nameFr_isPreferred() {
    List<TrackPoint> track = track(50);
    Feature f =
        withNameFr(feature("pass", "Furkapass", track.get(30), 0, TOP_ELE), "Col de la Furka");

    assertEquals("Col de la Furka", osm(track, List.of(), f).name());
    assertEquals(
        "Furkapass",
        osm(track, List.of(), withNameFr(f, "  ")).name(),
        "a blank name:fr falls back on the name");
  }

  @Test
  void hamletsResortsAndUnknownTypes_neverNameAClimb() {
    List<TrackPoint> track = track(50);
    for (String type : List.of("winter_sports", "hamlet", "locality", "glacier", "")) {
      assertNull(
          osm(track, List.of(), feature(type, "Le Lieu", track.get(30), 0, TOP_ELE, true)), type);
    }
  }

  // ------------------------------------------- a pass ahead on the road (API-281, 2026-12-19)

  /** A track that climbs to its point 30 (250 m) and runs flat from there on. */
  private static List<TrackPoint> trackFlatAfterTheTop() {
    List<TrackPoint> track = new ArrayList<>();
    for (int i = 0; i < 50; i++) {
      track.add(new TrackPoint(45.0 + i * STEP_DEG, 6.0, 100 + Math.min(i, 30) * 5.0, i * 100.0));
    }
    return track;
  }

  @Test
  void passOnRoute_600mAheadOfTheTop_atItsElevation_namesTheClimb() {
    List<TrackPoint> track = trackFlatAfterTheTop();

    assertEquals(
        new ClimbName("Col d'Aspin", ClimbNameSource.OSM),
        osm(
            track,
            List.of(),
            feature("pass", "Col d'Aspin", track.get(36), 10, TOP_ELE + 5, true)));
    // Up to a kilometre, no farther
    assertNotNull(osm(track, List.of(), feature("pass", "Col", track.get(39), 10, TOP_ELE, true)));
    assertNull(osm(track, List.of(), feature("pass", "Col", track.get(41), 10, TOP_ELE, true)));
  }

  @Test
  void passAhead_needsTheRoute_theElevationOfTheTop_andADemElevation() {
    List<TrackPoint> track = trackFlatAfterTheTop();

    assertNull(
        osm(track, List.of(), feature("pass", "Col", track.get(36), 10, TOP_ELE, false)),
        "not on a way of the route");
    assertNull(
        osm(track, List.of(), feature("pass", "Col", track.get(36), 10, TOP_ELE + 20, true)),
        "20 m off the top: the road still climbs, or went down");
    assertNull(
        osm(
            track,
            List.of(),
            withEle(feature("pass", "Col", track.get(36), 10, null, true), TOP_ELE, null)),
        "OSM's ele alone is not enough this far");
  }

  @Test
  void passBehindTheTop_isThePreviousClimbs_notThisOnes() {
    List<TrackPoint> track = trackFlatAfterTheTop();

    // 600 m before the top along the track, even at the elevation of the top
    assertNull(osm(track, List.of(), feature("pass", "Col", track.get(24), 10, TOP_ELE, true)));
  }

  @Test
  void passAhead_ranksAfterASaddleOrAPeakAtTheTop_andBeforeAVillage() {
    List<TrackPoint> track = trackFlatAfterTheTop();
    Feature ahead = feature("pass", "Col devant", track.get(36), 10, TOP_ELE, true);

    assertEquals(
        "Mont du Haut",
        osm(track, List.of(), ahead, feature("peak", "Mont du Haut", track.get(30), 50, TOP_ELE))
            .name());
    assertEquals(
        "Col devant",
        osm(track, List.of(), feature("village", "Bourg", track.get(30), 50, TOP_ELE), ahead)
            .name());
  }

  // ------------------------------------------------- the town or village at the top (API-282)

  @Test
  void villageAtTheTop_namesAShortClimb_cote() {
    List<TrackPoint> track = track(50);

    for (String type : List.of("village", "town")) {
      assertEquals(
          new ClimbName("Côte de Domme", ClimbNameSource.OSM, "Domme", ClimbKind.COTE),
          osm(track, List.of(), feature(type, "Domme", track.get(30), 140, TOP_ELE - 6)),
          type);
    }
  }

  @Test
  void villageAtTheTop_namesALongClimb_montee() {
    List<TrackPoint> track = track(100);
    // 7 km at 5 %: 350 m of gain, top at point 80 (500 m)
    ClimbData climb = climb(1000, 8000);

    assertEquals(
        "Montée de Cauterets",
        ClimbNaming.nameOf(
                climb,
                track,
                List.of(),
                List.of(feature("village", "Cauterets", track.get(80), 80, 494.0)))
            .name());
  }

  @Test
  void village_fartherThan300m_orOffTheElevationOfTheTop_namesNothing() {
    List<TrackPoint> track = track(50);

    assertNull(osm(track, List.of(), feature("village", "Loin", track.get(30), 350, TOP_ELE)));
    // Rocamadour: the village 80 m under the top of the hill (the risk API-10 ruled out)
    assertNull(
        osm(track, List.of(), feature("village", "Rocamadour", track.get(30), 99, TOP_ELE - 80)));
    assertNull(osm(track, List.of(), feature("village", "Haut", track.get(30), 99, TOP_ELE + 40)));
    // The DEM's elevation or nothing: OSM's ele of a place is not the road's
    assertNull(
        osm(
            track,
            List.of(),
            withEle(feature("village", "Bourg", track.get(30), 99, null), TOP_ELE, null)));
  }

  @Test
  void passSaddleOrPeak_beatsTheVillage() {
    List<TrackPoint> track = track(50);

    assertEquals(
        "Col de Mézilhac",
        osm(
                track,
                List.of(),
                feature("village", "Mézilhac", track.get(30), 20, TOP_ELE),
                feature("pass", "Col de Mézilhac", track.get(30), 140, TOP_ELE))
            .name());
  }

  @Test
  void placeClimbName_elidesAndContracts_orGivesUp() {
    ClimbData cote = climb(1000, 3000);

    assertEquals("Côte d'Aullène", ClimbNaming.placeClimbName("Aullène", cote));
    assertEquals("Côte d'Urcy", ClimbNaming.placeClimbName("Urcy", cote));
    assertEquals("Côte d'Yzeron", ClimbNaming.placeClimbName("Yzeron", cote));
    assertEquals("Côte de Yenne", ClimbNaming.placeClimbName("Yenne", cote));
    assertEquals("Côte d'Hyères", ClimbNaming.placeClimbName("Hyères", cote));
    assertEquals("Côte de Houlgate", ClimbNaming.placeClimbName("Houlgate", cote));
    assertEquals("Côte du Quillio", ClimbNaming.placeClimbName("Le Quillio", cote));
    assertEquals("Côte des Estables", ClimbNaming.placeClimbName("Les Estables", cote));
    assertEquals("Côte de La Salvetat", ClimbNaming.placeClimbName("La Salvetat", cote));
    assertEquals("Côte de L'Alpe d'Huez", ClimbNaming.placeClimbName("L'Alpe d'Huez", cote));
    assertEquals("Côte de Lamazière-Basse", ClimbNaming.placeClimbName("Lamazière-Basse", cote));
    // Two names in one, another script: no French name to make of it
    assertNull(ClimbNaming.placeClimbName("Morsiglia / Mursiglia", cote));
    assertNull(ClimbNaming.placeClimbName("Blumau - Prato all'Isarco", cote));
    assertNull(ClimbNaming.placeClimbName("Горная Маевка", cote));
  }

  @Test
  void villageWithAnUnusableName_leavesTheNextOne() {
    List<TrackPoint> track = track(50);

    assertEquals(
        "Côte de Zilia",
        osm(
                track,
                List.of(),
                feature("village", "Morsiglia / Mursiglia", track.get(30), 20, TOP_ELE),
                feature("village", "Zilia", track.get(30), 200, TOP_ELE))
            .name());
  }

  @Test
  void featureAtTheFootOfTheClimb_isIgnored() {
    List<TrackPoint> track = track(50);

    // A pass at the start of the climb (point 10), not at its top
    assertNull(
        osm(track, List.of(), feature("pass", "Col du bas", track.get(10), 0, TOP_ELE - 100)));
    assertNull(
        osm(track, List.of(), feature("pass", "Col du bas", track.get(10), 0, TOP_ELE, true)));
  }

  @Test
  void ventoux_passAndPeakOfTheSameName_giveOneName() {
    List<TrackPoint> track = track(50);

    ClimbName name =
        osm(
            track,
            List.of(),
            feature("peak", "Mont Ventoux", track.get(30), 40, TOP_ELE + 3),
            feature("pass", "Mont Ventoux", track.get(30), 60, TOP_ELE, true));

    assertEquals(new ClimbName("Mont Ventoux", ClimbNameSource.OSM), name);
  }

  /** WEB-367: the bare place and the kind are given only where the prefix is the backend's. */
  @Test
  void structuredName_isSetOnlyWhereTheBackendBuiltThePrefix() {
    List<TrackPoint> track = track(50);

    ClimbName peak =
        osm(track, List.of(), feature("peak", "Le Moucherotte", track.get(30), 0, TOP_ELE));
    assertEquals("Montée du Moucherotte", peak.name());
    assertEquals("Le Moucherotte", peak.place());
    assertEquals(ClimbKind.MONTEE, peak.kind());

    ClimbName village =
        osm(track, List.of(), feature("village", "Les Estables", track.get(30), 0, TOP_ELE));
    assertEquals("Côte des Estables", village.name());
    assertEquals("Les Estables", village.place());
    assertEquals(ClimbKind.COTE, village.kind());

    ClimbName pass =
        osm(track, List.of(), feature("pass", "Col du Test", track.get(30), 0, TOP_ELE));
    assertEquals("Col du Test", pass.name());
    assertNull(pass.place());
    assertNull(pass.kind());

    ClimbName relief =
        osm(track, List.of(), feature("peak", "Mont Ventoux", track.get(30), 0, TOP_ELE));
    assertNull(relief.place());
    assertNull(relief.kind());
  }

  @Test
  void peakWithoutReliefTerm_takesItsArticle_orIsNotUsed() {
    List<TrackPoint> track = track(50);

    assertEquals(
        "Montée du Moucherotte",
        osm(track, List.of(), feature("peak", "Le Moucherotte", track.get(30), 0, TOP_ELE)).name());
    assertEquals(
        "Montée de la Dent",
        osm(track, List.of(), feature("peak", "la  Dent", track.get(30), 0, TOP_ELE)).name());
    assertEquals(
        "Montée des Trois Évêchés",
        osm(track, List.of(), feature("peak", "Les Trois Évêchés", track.get(30), 0, TOP_ELE))
            .name());
    assertEquals(
        "Montée de l'Échelle",
        osm(track, List.of(), feature("peak", "L'Échelle", track.get(30), 0, TOP_ELE)).name());
    // A bare name: no article is guessed
    assertNull(osm(track, List.of(), feature("peak", "Chamechaude", track.get(30), 0, TOP_ELE)));
    // A relief term keeps it as it is; so does a pass or a saddle, whatever they start with
    assertEquals(
        "Tête de la Maye",
        osm(track, List.of(), feature("peak", "Tête de la Maye", track.get(30), 0, TOP_ELE))
            .name());
    assertEquals(
        "Grand Colombier",
        osm(track, List.of(), feature("peak", "Grand Colombier", track.get(30), 0, TOP_ELE))
            .name());
    assertEquals(
        "Galibier",
        osm(track, List.of(), feature("pass", "Galibier", track.get(30), 0, TOP_ELE)).name());
    // A bare peak does not hide the next candidate
    assertEquals(
        "Selle Voisine",
        osm(
                track,
                List.of(),
                feature("saddle", "Selle Voisine", track.get(30), 100, TOP_ELE),
                feature("peak", "Chamechaude", track.get(30), 0, TOP_ELE))
            .name());
  }

  @Test
  void nameWithoutLetters_orTooLong_isIgnored() {
    List<TrackPoint> track = track(50);

    assertNull(osm(track, List.of(), feature("peak", "1534", track.get(30), 0, TOP_ELE)));
    assertNull(
        osm(
            track,
            List.of(),
            feature("pass", "Col " + "x".repeat(130), track.get(30), 0, TOP_ELE)));
    // The next candidate then names it
    assertEquals(
        "Pic Voisin",
        osm(
                track,
                List.of(),
                feature("pass", "1534", track.get(30), 0, TOP_ELE),
                feature("peak", "Pic Voisin", track.get(30), 30, TOP_ELE))
            .name());
    // Whitespace is collapsed
    assertEquals(
        "Col du Test",
        osm(track, List.of(), feature("pass", " Col  du\tTest ", track.get(30), 0, TOP_ELE))
            .name());
  }

  @Test
  void trackDto_carriesNameSource() {
    List<TrackPoint> track = track(80);
    List<Feature> stored = List.of(feature("pass", "Col du Test", track.get(30), 0, TOP_ELE));
    TrackDto dto =
        TrackDto.of(
            track,
            List.of(climb(1000, 3000), climb(4000, 6000), climb(6500, 7500)),
            List.of(near(track.get(60), 50, "Côte de la Fin")),
            stored,
            fr.pedalons.service.surface.TrackSurfaceReadout.NONE);

    List<ClimbDto> climbs = dto.climbs();
    assertEquals("Col du Test", climbs.get(0).name());
    assertEquals(ClimbNameSource.OSM, climbs.get(0).nameSource());
    assertEquals("Côte de la Fin", climbs.get(1).name());
    assertEquals(ClimbNameSource.WAYPOINT, climbs.get(1).nameSource());
    assertNull(climbs.get(2).name());
    assertNull(climbs.get(2).nameSource());
    assertNotNull(climbs.get(0));
    // WEB-367: a pass, a waypoint and no name carry no structured name
    for (ClimbDto climb : climbs) {
      assertNull(climb.namePlace());
      assertNull(climb.nameKind());
    }
  }

  @Test
  void trackDto_carriesTheBarePlaceAndKindOfAPlaceClimb() {
    List<TrackPoint> track = track(50);
    List<Feature> stored = List.of(feature("village", "Les Estables", track.get(30), 0, TOP_ELE));
    TrackDto dto =
        TrackDto.of(
            track,
            List.of(climb(1000, 3000)),
            List.of(),
            stored,
            fr.pedalons.service.surface.TrackSurfaceReadout.NONE);

    ClimbDto climb = dto.climbs().getFirst();
    assertEquals("Côte des Estables", climb.name());
    assertEquals("Les Estables", climb.namePlace());
    assertEquals(ClimbKind.COTE, climb.nameKind());
  }
}
