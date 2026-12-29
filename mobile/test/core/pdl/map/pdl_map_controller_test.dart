import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:maplibre/maplibre.dart';
import 'package:maplibre_platform_interface/maplibre_platform_interface.dart'
    show StyleBackend;
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/core/pdl/map/pdl_contours.dart';
import 'package:pedalons/core/pdl/map/pdl_map_image.dart';
import 'package:pedalons/core/pdl/map/pdl_map_controller.dart';
import 'package:pedalons/core/pdl/map/pdl_mass_layer.dart';
import 'package:pedalons/core/pdl/map/pdl_route_arrow.dart';
import 'package:pedalons/core/theme/map_colors.generated.dart';
import 'package:pedalons/core/pdl/map/pdl_waypoint_mark.dart';

/// La carte native vue des collections : chaque commande rend la main, comme
/// la vraie, ce qui laisse deux poses s'entrelacer.
class _AsyncBackend implements StyleBackend {
  Future<void> _tick() => Future<void>.delayed(Duration.zero);

  @override
  Future<void> addLayer(Map<String, Object?> json, {String? belowLayerId}) =>
      _tick();

  @override
  Future<void> removeLayer(String id) => _tick();

  @override
  Future<void> moveLayer(String id, {String? belowLayerId}) => _tick();

  @override
  void setLayerProperty(
    String layerId,
    String name,
    Object? value, {
    required bool layout,
  }) {}

  @override
  void setFilter(String layerId, Object? filter) {}

  @override
  void setZoomRange(String layerId, double minZoom, double maxZoom) {}

  @override
  Future<void> addSource(Source source) => _tick();

  @override
  Future<void> removeSource(String id) => _tick();

  @override
  Future<void> setGeoJsonData(String id, GeoJsonData data) => _tick();

  @override
  Future<void> setGeoJsonUrl(String id, String url) => _tick();

  @override
  Future<void> setImageCoordinates(String id, LngLatQuad coordinates) =>
      _tick();

  @override
  Future<void> setTiles(
    String id,
    List<String> tiles,
    Map<String, Object?> specification,
  ) => _tick();

  @override
  Future<void> setTileJsonUrl(
    String id,
    String url,
    Map<String, Object?> specification,
  ) => _tick();

  @override
  void setFeatureState(FeatureRef feature, Map<String, Object?> state) {}

  @override
  void removeFeatureState(
    String sourceId, {
    String? sourceLayer,
    Object? id,
    String? key,
  }) {}

  @override
  void setGlobalStateProperty(String name, Object? value) {}

  @override
  void setRootProperty(String name, Map<String, Object?>? json) {}

  @override
  Future<void> setImageSourceImage(ImageSource source) => _tick();

  @override
  Future<void> invalidateSourceTiles(String id, SourceTileSelection tiles) =>
      _tick();

  @override
  void setTransition(StyleTransition transition) {}
}

/// Un style sur les **vraies** collections de `maplibre` : elles appliquent
/// les règles qui comptent ici — une source ou une couche dont l'identifiant
/// est pris lève, une source encore employée par une couche ne se retire pas.
class _StrictStyle extends Fake implements StyleController {
  _StrictStyle() {
    reset();
  }

  late StyleSources _sources;
  late StyleLayers _layers;
  final Map<String, Uint8List> images = <String, Uint8List>{};
  int imageCalls = 0;

  /// Un style neuf, comme après un changement de fond de carte.
  void reset() {
    final _AsyncBackend backend = _AsyncBackend();
    _sources = StyleSources(backend, layers: () => _layers);
    _layers = StyleLayers(backend, sources: _sources);
    images.clear();
  }

  @override
  StyleSources get sources => _sources;

  @override
  StyleLayers get layers => _layers;

  /// Sème la pile d'un fond de carte déjà chargé (JSON de style).
  void seed(List<Map<String, Object?>> layers) => _layers.load(layers);

  List<String> get layerIds => <String>[
    for (final StyleLayer layer in _layers) layer.id,
  ];

  Set<String> get sourceIds => <String>{
    for (final Source source in _sources) source.id,
  };

  String? sourceOf(String layerId) => switch (_layers[layerId]) {
    final StyleLayerWithSource layer => layer.sourceId,
    _ => null,
  };

  String geoJson(String sourceId) =>
      (_sources[sourceId]! as GeoJsonSourceData).data.toText();

  @override
  Future<void> addImage(
    String id,
    Uint8List bytes, {
    double pixelRatio = 1,
    StyleImageOptions options = const StyleImageOptions(),
  }) async {
    await Future<void>.delayed(Duration.zero);
    imageCalls++;
    images[id] = bytes;
  }
}

PdlMapTrack _track(String id) => PdlMapTrack(
  id: id,
  color: const Color(0xFF000000),
  lines: const <List<List<double>>>[
    <List<double>>[
      <double>[2.0, 48.0],
      <double>[2.1, 48.1],
    ],
  ],
);

const PdlWaypointMark _mark = PdlWaypointMark(
  glyph: IconData(0xe318, fontFamily: 'MaterialIcons'),
  disc: Color(0xFFFD7E14),
  onDisc: Color(0xFFFFFFFF),
);

PdlMapWaypoint _waypoint(
  String key, {
  String icon = 'SUPPLY',
  String? label = 'Café du Port',
  double lon = 2.05,
  double lat = 48.05,
}) => PdlMapWaypoint(
  key: key,
  lon: lon,
  lat: lat,
  iconId: icon,
  mark: _mark,
  label: label,
  priority: 6,
);

/// Une carte qui note où on la mène.
class _CameraMap extends Fake implements MapController {
  final List<CameraUpdate> moves = <CameraUpdate>[];

  @override
  CameraPosition getCamera() => const CameraPosition(
    center: Geographic(lon: 0, lat: 45),
    zoom: 10,
    bearing: 0,
    pitch: 0,
  );

  @override
  Future<void> moveCamera(CameraUpdate update) async => moves.add(update);
}

void main() {
  // La caméra garde son `focus` d'un mouvement à l'autre (ledger MOB-314).
  test('un cadrage remet au milieu le focus d\'un point montré', () async {
    final _CameraMap map = _CameraMap();
    final PdlMapController controller = PdlMapController()..attachMap(map);
    addTearDown(controller.dispose);
    const Alignment above = Alignment(0, -0.5);

    await controller.revealPoint(6, 45, focus: above, animate: false);
    await controller.fitBox(
      const PdlMapBox(minLon: 6, minLat: 45, maxLon: 7, maxLat: 46),
      viewSize: const Size(400, 800),
    );

    expect(
      <Alignment?>[
        for (final CameraUpdate u in map.moves)
          (u as CameraUpdatePosition).focus,
      ],
      <Alignment?>[above, Alignment.center],
    );
  });

  group('PdlMapBox.ofTracks', () {
    test('englobe tous les tracés', () {
      final PdlMapBox? box = PdlMapBox.ofTracks(<PdlMapTrack>[
        PdlMapTrack(
          id: 'a',
          color: const Color(0xFF000000),
          lines: <List<List<double>>>[
            <List<double>>[
              <double>[2.0, 45.0],
              <double>[3.0, 46.0],
            ],
          ],
        ),
        PdlMapTrack(
          id: 'b',
          color: const Color(0xFF000000),
          lines: <List<List<double>>>[
            <List<double>>[
              <double>[1.0, 47.0],
            ],
          ],
        ),
      ]);

      expect(box, isNotNull);
      expect(box!.minLon, 1.0);
      expect(box.maxLon, 3.0);
      expect(box.minLat, 45.0);
      expect(box.maxLat, 47.0);
    });

    test('rend null quand il n\'y a aucune coordonnée', () {
      expect(PdlMapBox.ofTracks(const <PdlMapTrack>[]), isNull);
      expect(
        PdlMapBox.ofTracks(<PdlMapTrack>[
          PdlMapTrack(
            id: 'vide',
            color: const Color(0xFF000000),
            lines: const <List<List<double>>>[<List<double>>[]],
          ),
        ]),
        isNull,
      );
    });

    test('l\'aller-retour par GeoBox conserve les quatre bords', () {
      const PdlMapBox box = PdlMapBox(
        minLon: 1.5,
        minLat: 44.5,
        maxLon: 3.5,
        maxLat: 46.5,
      );
      expect(PdlMapBox.fromGeoBox(box.toGeoBox()), box);
    });
  });

  group('bornes kilométriques', () {
    test('le pas suit la longueur du parcours', () {
      expect(pdlKmMarkerIntervalKm(5), 1);
      expect(pdlKmMarkerIntervalKm(15), 2);
      expect(pdlKmMarkerIntervalKm(30), 5);
      expect(pdlKmMarkerIntervalKm(120), 10);
    });

    /// Une ligne est-ouest sur l'équateur : un degré de longitude y vaut
    /// ~111,19 km, ce qui donne des distances vérifiables à la main.
    List<List<double>> equatorLine(int points, double stepDeg) =>
        <List<double>>[
          for (int i = 0; i < points; i++) <double>[i * stepDeg, 0.0],
        ];

    test('une borne tous les kilomètres sur un parcours de 5 km', () {
      // 0,001° ≈ 111,19 m ; 50 pas ≈ 5,56 km.
      final List<PdlKmMarker> markers = computePdlKmMarkers(
        <List<List<double>>>[equatorLine(51, 0.001)],
      );
      expect(markers.length, 5);
      expect(markers.first.label, '1');
      expect(markers.last.label, '5');
      // La première borne tombe à ~1 km, soit ~0,00899°.
      expect(markers.first.lon, closeTo(0.00899, 0.0002));
      expect(markers.first.lat, closeTo(0, 1e-9));
    });

    test('la distance servie l\'emporte sur la distance calculée', () {
      // 5,56 km de géométrie, mais `RouteDetailDto.distance` annonce 30 km :
      // le pas passe donc de 1 km à 5 km. Les bornes qui tombent au-delà de la
      // géométrie sont ramenées sur son dernier point par `PolylineIndex` —
      // c'est le comportement voulu, un tracé plus court que sa distance
      // déclarée n'est pas un cas normal.
      final List<PdlKmMarker> markers = computePdlKmMarkers(
        <List<List<double>>>[equatorLine(51, 0.001)],
        totalMeters: 30000,
      );
      expect(markers.map((PdlKmMarker m) => m.label), <String>[
        '5',
        '10',
        '15',
        '20',
        '25',
      ]);
    });

    test('la 4ᵉ composante G3DM sert de cumul quand elle est utilisable', () {
      final List<PdlKmMarker> markers = computePdlKmMarkers(
        <List<List<double>>>[
          <List<double>>[
            <double>[0, 0, 100, 0],
            <double>[0.01, 0, 100, 2000],
            <double>[0.02, 0, 100, 4000],
          ],
        ],
      );
      // 4 km de cumul, pas de 1 km → 3 bornes.
      expect(markers.map((PdlKmMarker m) => m.label), <String>['1', '2', '3']);
    });

    test('le rang met les distances rondes d\'abord (MOB-119)', () {
      expect(
        <int>[100, 50, 150, 20, 10, 5, 2, 1, 7].map(pdlKmMarkerRank),
        <int>[0, 1, 1, 2, 3, 4, 5, 6, 6],
      );
    });

    test('un tracé vide ne produit aucune borne', () {
      expect(computePdlKmMarkers(const <List<List<double>>>[]), isEmpty);
    });

    test('en impérial, les bornes tombent sur les milles (MOB-175)', () {
      // 0,01° ≈ 1,112 km ; 50 pas ≈ 55,6 km ≈ 34,5 mi : pas de 5 mi.
      final List<PdlKmMarker> markers = computePdlKmMarkers(
        <List<List<double>>>[equatorLine(51, 0.01)],
        unitMeters: 1609.344,
      );
      expect(markers.map((PdlKmMarker m) => m.label), <String>[
        '5',
        '10',
        '15',
        '20',
        '25',
        '30',
      ]);
      // La première à 5 mi = 8,047 km, soit ~0,07237°.
      expect(markers.first.lon, closeTo(0.07237, 0.0005));
    });

    test('le formatage du libellé est délégué à l\'appelant', () {
      final List<PdlKmMarker> markers = computePdlKmMarkers(
        <List<List<double>>>[equatorLine(51, 0.001)],
        formatKm: (int km) => '$km km',
      );
      expect(markers.first.label, '1 km');
    });
  });

  group('PdlMapController', () {
    test('un tracé seul est implicitement sélectionné', () async {
      final PdlMapController controller = PdlMapController();
      addTearDown(controller.dispose);

      await controller.setContent(
        tracks: <PdlMapTrack>[
          PdlMapTrack(
            id: 'solo',
            color: const Color(0xFF228BE6),
            lines: const <List<List<double>>>[],
          ),
        ],
      );
      expect(controller.selectedTrackId, 'solo');
    });

    test('plusieurs tracés n\'en sélectionnent aucun d\'office', () async {
      final PdlMapController controller = PdlMapController();
      addTearDown(controller.dispose);

      await controller.setContent(
        tracks: <PdlMapTrack>[
          PdlMapTrack(
            id: 'a',
            color: const Color(0xFF000000),
            lines: const <List<List<double>>>[],
          ),
          PdlMapTrack(
            id: 'b',
            color: const Color(0xFF000000),
            lines: const <List<List<double>>>[],
          ),
        ],
      );
      expect(controller.selectedTrackId, isNull);
    });

    test('une sélection qui disparaît du jeu de tracés est oubliée', () async {
      final PdlMapController controller = PdlMapController();
      addTearDown(controller.dispose);

      final List<PdlMapTrack> two = <PdlMapTrack>[
        PdlMapTrack(
          id: 'a',
          color: const Color(0xFF000000),
          lines: const <List<List<double>>>[],
        ),
        PdlMapTrack(
          id: 'b',
          color: const Color(0xFF000000),
          lines: const <List<List<double>>>[],
        ),
      ];
      await controller.setContent(tracks: two);
      await controller.select('b');
      expect(controller.selectedTrackId, 'b');

      await controller.setContent(tracks: <PdlMapTrack>[two.first]);
      // 'b' a disparu ; 'a' reste seul, donc implicitement sélectionné.
      expect(controller.selectedTrackId, 'a');
    });

    test('changer de sélection notifie une fois', () async {
      final PdlMapController controller = PdlMapController();
      addTearDown(controller.dispose);
      int notifications = 0;
      controller.addListener(() => notifications++);

      await controller.select('x');
      expect(notifications, 1);
      // Re-sélectionner la même chose ne notifie pas.
      await controller.select('x');
      expect(notifications, 1);
    });

    test('sans carte attachée, trackIdAt ne lève pas', () async {
      final PdlMapController controller = PdlMapController();
      addTearDown(controller.dispose);
      expect(await controller.trackIdAt(const Offset(10, 10)), isNull);
      expect(controller.visibleBox, isNull);
    });

    test('sans carte attachée, massFeatureAt ne lève pas', () async {
      final PdlMapController controller = PdlMapController();
      addTearDown(controller.dispose);
      expect(await controller.massFeatureAt(const Offset(10, 10)), isNull);
    });

    test('la couche de masse est nommée sous le préfixe de l\'écran', () {
      final PdlMapController controller = PdlMapController(
        layerPrefix: 'ride-track',
      );
      addTearDown(controller.dispose);
      expect(controller.massLayerId, 'ride-track-mass');
    });

    /// **Garde-fou de performance, pas de correction.** L'URL de tuile porte le
    /// jeton, donc elle *est* la clé de cache de MapLibre : reposer la source
    /// pour une URL inchangée viderait le cache à chaque `build` de l'écran,
    /// plusieurs fois par seconde pendant une animation.
    test('reposer la même URL de masse ne change rien', () async {
      final PdlMapController controller = PdlMapController();
      addTearDown(controller.dispose);
      const String url = 'https://example.test/tiles/{z}/{x}/{y}.mvt?t=abc';

      await controller.setMassTiles(url);
      expect(controller.massTileUrl, url);

      // Sans style attaché il n'y a rien à observer côté MapLibre ; ce qu'on
      // vérifie est que l'appel est idempotent et ne lève pas.
      await controller.setMassTiles(url);
      expect(controller.massTileUrl, url);

      await controller.setMassTiles(null);
      expect(controller.massTileUrl, isNull);
    });
  });

  group('PdlMapController — pose des couches (MOB-35)', () {
    test('reposer des tracés sur un style chargé ne lève pas', () async {
      final PdlMapController controller = PdlMapController();
      addTearDown(controller.dispose);
      final _StrictStyle style = _StrictStyle();

      await controller.setContent(tracks: <PdlMapTrack>[_track('a')]);
      await controller.attachStyle(style);
      await controller.setContent(
        tracks: <PdlMapTrack>[_track('a'), _track('b')],
      );

      expect(
        style.layerIds,
        containsAll(<String>['pdl-track-a', 'pdl-track-b']),
      );
    });

    test('des mises à jour non attendues ne s\'entrelacent pas', () async {
      final PdlMapController controller = PdlMapController();
      addTearDown(controller.dispose);
      final _StrictStyle style = _StrictStyle();
      await controller.attachStyle(style);

      // Ce que fait `PdlMap._pushContent` : un `setContent` par mise à jour
      // du widget, sans attendre le précédent.
      final List<Future<void>> pending = <Future<void>>[
        controller.setContent(tracks: <PdlMapTrack>[_track('a')]),
        controller.setContent(tracks: <PdlMapTrack>[_track('a'), _track('b')]),
        controller.select('b'),
        controller.setContent(tracks: <PdlMapTrack>[_track('a'), _track('b')]),
      ];
      await Future.wait(pending);

      expect(
        style.layerIds.where(
          (String id) => id == 'pdl-track-a' || id == 'pdl-track-b',
        ),
        unorderedEquals(<String>['pdl-track-a', 'pdl-track-b']),
      );
      expect(controller.selectedTrackId, 'b');
    });
  });

  group('PdlMapController — liseré et rôles (BRAND-12)', () {
    PdlMapTrack role(
      String id,
      PdlTrackStroke stroke, {
      bool dashed = false,
      List<Color>? colors,
      List<bool>? dashedSegments,
    }) => PdlMapTrack(
      id: id,
      color: const Color(0xFF000000),
      lines: _track(id).lines,
      stroke: stroke,
      dashed: dashed,
      segmentColors: colors,
      dashedSegments: dashedSegments,
    );

    LineStyleLayer line(_StrictStyle style, String id) =>
        style.layers[id]! as LineStyleLayer;

    test('chaque tracé a sa couche de liseré, sous son trait', () async {
      final PdlMapController controller = PdlMapController();
      addTearDown(controller.dispose);
      final _StrictStyle style = _StrictStyle();
      await controller.setContent(
        tracks: <PdlMapTrack>[_track('a'), _track('b')],
      );
      await controller.attachStyle(style);

      final List<String> ids = style.layerIds;
      for (final String t in <String>['a', 'b']) {
        expect(ids, contains('pdl-track-$t-casing'));
        expect(
          ids.indexOf('pdl-track-$t-casing'),
          ids.indexOf('pdl-track-$t') - 1,
        );
      }
      expect(
        line(style, 'pdl-track-a-casing').color,
        Expression<Color>.literal(MapPalette.light.casing),
      );
      expect(ids, isNot(contains('pdl-track-a-dash')));
    });

    test('un tracé seul fait 6 dp, liseré 10 : la sélection implicite ne '
        "l'élargit pas", () async {
      final PdlMapController controller = PdlMapController();
      addTearDown(controller.dispose);
      final _StrictStyle style = _StrictStyle();
      await controller.setContent(tracks: <PdlMapTrack>[_track('a')]);
      await controller.attachStyle(style);

      expect(controller.selectedTrackId, 'a');
      expect(
        line(style, 'pdl-track-a').width,
        const Expression<num>.literal(6.0),
      );
      expect(
        line(style, 'pdl-track-a-casing').width,
        const Expression<num>.literal(10.0),
      );
    });

    test('à plusieurs tracés, la largeur suit la sélection', () async {
      final PdlMapController controller = PdlMapController();
      addTearDown(controller.dispose);
      final _StrictStyle style = _StrictStyle();
      await controller.setContent(
        tracks: <PdlMapTrack>[_track('a'), _track('b')],
      );
      await controller.attachStyle(style);

      expect(
        line(style, 'pdl-track-a').width,
        isNot(const Expression<num>.literal(6.0)),
      );
    });

    test('la portion modifiée reste au-dessus du sélectionné', () async {
      final PdlMapController controller = PdlMapController();
      addTearDown(controller.dispose);
      final _StrictStyle style = _StrictStyle();
      await controller.setContent(
        tracks: <PdlMapTrack>[
          role('original', PdlTrackStroke.muted),
          role('retouched', PdlTrackStroke.track),
          role('changed', PdlTrackStroke.changed),
        ],
      );
      await controller.select('retouched');
      await controller.attachStyle(style);

      List<String> order() => style.layerIds;
      int at(String id) => order().indexOf(id);
      expect(
        at('pdl-track-original'),
        lessThan(at('pdl-track-retouched-casing')),
      );
      expect(
        at('pdl-track-retouched'),
        lessThan(at('pdl-track-changed-casing')),
      );
      expect(at('pdl-track-changed'), lessThan(at('pdl-track-arrows-layer')));

      // Resélectionner ne passe jamais le sélectionné devant `changed`.
      await controller.select(null);
      await controller.select('retouched');
      expect(
        at('pdl-track-retouched'),
        lessThan(at('pdl-track-changed-casing')),
      );
      expect(at('pdl-track-changed'), lessThan(at('pdl-track-arrows-layer')));
      // Un seul tracé de rôle `track` : sa largeur reste celle du rôle.
      expect(
        line(style, 'pdl-track-retouched').width,
        const Expression<num>.literal(6.0),
      );
    });

    // MOB-264 : le liseré d'une montée est au fond de tout.
    test(
      'l\'ordre de dessin : les montées, puis muted, track, changed',
      () async {
        final PdlMapController controller = PdlMapController();
        addTearDown(controller.dispose);
        PdlMapTrack stroked(String id, PdlTrackStroke stroke) => PdlMapTrack(
          id: id,
          color: const Color(0xFF000000),
          stroke: stroke,
          lines: _track(id).lines,
        );
        await controller.setContent(
          tracks: <PdlMapTrack>[
            stroked('changed', PdlTrackStroke.changed),
            stroked('route', PdlTrackStroke.track),
            stroked('muted', PdlTrackStroke.muted),
            stroked('climb-2', PdlTrackStroke.climbSelected),
            stroked('climb-1', PdlTrackStroke.climb),
          ],
        );
        expect(controller.drawOrderIds, <String>[
          'climb-2',
          'climb-1',
          'muted',
          'route',
          'changed',
        ]);
        // Le liseré d'une montée garde sa largeur de rôle, sans chevrons.
        expect(MapStroke.climb.width, 16);
        expect(
          MapStroke.climbSelected.width,
          greaterThan(MapStroke.climb.width),
        );
      },
    );

    test('trackIdOfLayer lit le tracé sous un liseré ou un tireté', () async {
      final PdlMapController controller = PdlMapController();
      addTearDown(controller.dispose);
      await controller.setContent(
        tracks: <PdlMapTrack>[_track('a'), _track('mass')],
      );
      expect(controller.trackIdOfLayer('pdl-track-a-casing'), 'a');
      expect(controller.trackIdOfLayer('pdl-track-a-dash'), 'a');
      expect(controller.trackIdOfLayer('pdl-track-a'), 'a');
      expect(controller.trackIdOfLayer('pdl-track-mass-casing'), 'mass');
      expect(controller.trackIdOfLayer('pdl-track-zzz-casing'), isNull);
    });

    test('un tracé en retrait est tireté, liseré plein', () async {
      final PdlMapController controller = PdlMapController();
      addTearDown(controller.dispose);
      final _StrictStyle style = _StrictStyle();
      await controller.setContent(
        tracks: <PdlMapTrack>[role('m', PdlTrackStroke.muted)],
      );
      await controller.attachStyle(style);

      expect(style.layerIds, contains('pdl-track-m-dash'));
      expect(line(style, 'pdl-track-m-casing').dasharray, isNull);
      expect(line(style, 'pdl-track-m-dash').dasharray, isNotNull);
      final List<dynamic> features =
          (jsonDecode(style.geoJson('pdl-track-src'))
                  as Map<String, dynamic>)['features']
              as List<dynamic>;
      expect(
        (features.single as Map<String, dynamic>)['properties']['dash'],
        1,
      );
    });

    test('des tronçons tiretés fusionnent par couleur et par tireté', () async {
      final PdlMapController controller = PdlMapController();
      addTearDown(controller.dispose);
      final _StrictStyle style = _StrictStyle();
      const Color red = Color(0xFFFF0000);
      final PdlMapTrack t = PdlMapTrack(
        id: 'p',
        color: const Color(0xFF000000),
        lines: const <List<List<double>>>[
          <List<double>>[
            <double>[2.0, 48.0],
            <double>[2.1, 48.0],
            <double>[2.2, 48.0],
            <double>[2.3, 48.0],
          ],
        ],
        segmentColors: const <Color>[red, red, red],
        dashedSegments: const <bool>[false, true, true],
      );
      await controller.setContent(tracks: <PdlMapTrack>[t]);
      await controller.attachStyle(style);

      expect(style.layerIds, contains('pdl-track-p-dash'));
      // Le tireté d'un revêtement, plus serré que celui d'un tracé (WEB-403)
      expect(line(style, 'pdl-track-p-dash').dasharray!.toJson(), <Object>[
        'literal',
        <num>[MapStroke.surfaceDash.$1, MapStroke.surfaceDash.$2],
      ]);
      final List<dynamic> features =
          (jsonDecode(style.geoJson('pdl-track-src'))
                  as Map<String, dynamic>)['features']
              as List<dynamic>;
      expect(
        <Object?>[
          for (final dynamic f in features)
            (f as Map<String, dynamic>)['properties']['dash'],
        ],
        <Object?>[0, 1],
      );
    });

    test('le ton sombre pose le liseré sombre', () async {
      final PdlMapController controller = PdlMapController()
        ..setTone(MapTone.dark);
      addTearDown(controller.dispose);
      final _StrictStyle style = _StrictStyle();
      await controller.setContent(tracks: <PdlMapTrack>[_track('a')]);
      await controller.attachStyle(style);

      expect(
        line(style, 'pdl-track-a-casing').color,
        Expression<Color>.literal(MapPalette.dark.casing),
      );
    });

    test('la masse a son liseré, opaque, sous le trait', () async {
      final PdlMapController controller = PdlMapController();
      addTearDown(controller.dispose);
      final _StrictStyle style = _StrictStyle();
      await controller.setMassTiles('https://t.test/{z}/{x}/{y}.mvt');
      await controller.attachStyle(style);

      final List<String> ids = style.layerIds;
      expect(
        ids.indexOf('pdl-track-mass-casing'),
        ids.indexOf('pdl-track-mass') - 1,
      );
      expect(
        line(style, 'pdl-track-mass').opacity,
        const Expression<num>.literal(1),
      );
    });
  });

  group('PdlMapController — chaleur (API-216)', () {
    const String traces = 'https://t.test/{z}/{x}/{y}.mvt';
    const String heat = 'https://t.test/heat/{z}/{x}/{y}.mvt';
    LineStyleLayer mass(_StrictStyle style) =>
        style.layers['pdl-track-mass']! as LineStyleLayer;

    test('tuile et style changent ensemble, sous les tracés', () async {
      final PdlMapController controller = PdlMapController();
      addTearDown(controller.dispose);
      final _StrictStyle style = _StrictStyle();
      await controller.setContent(tracks: <PdlMapTrack>[_track('a')]);
      await controller.setMassTiles(traces);
      await controller.attachStyle(style);
      expect(mass(style).sourceLayerId, 'routes');

      await controller.setMassTiles(heat, style: PdlMassStyle.heat);
      expect(mass(style).sourceLayerId, 'heat');
      expect(
        (style.sources['pdl-track-mass-src']! as VectorSourceTiles).tiles,
        <String>[heat],
      );
      final List<String> ids = style.layerIds;
      expect(
        ids.indexOf('pdl-track-mass-casing'),
        ids.indexOf('pdl-track-mass') - 1,
      );
      expect(
        ids.indexOf('pdl-track-mass'),
        lessThan(ids.indexOf('pdl-track-a-casing')),
      );

      await controller.setMassTiles(traces);
      expect(controller.massStyle, PdlMassStyle.traces);
      expect(mass(style).sourceLayerId, 'routes');
    });

    test('la même tuile dans le même style ne repose rien', () async {
      final PdlMapController controller = PdlMapController();
      addTearDown(controller.dispose);
      final _StrictStyle style = _StrictStyle();
      await controller.setMassTiles(heat, style: PdlMassStyle.heat);
      await controller.attachStyle(style);
      final StyleLayer before = mass(style);
      await controller.setMassTiles(heat, style: PdlMassStyle.heat);
      expect(mass(style), same(before));
    });

    test('de plusieurs parcours superposés, le plus roulé', () {
      Map<String, Object?> route(String slug, [Object? rides]) =>
          <String, Object?>{'slug': slug, 'rides': ?rides};
      expect(
        PdlMapController.mostRidden(<Map<String, Object?>>[
          route('sans'),
          route('un', 1),
          route('douze', 12.0),
          route('trois', 3),
        ])['slug'],
        'douze',
      );
    });
  });

  group('PdlMapController — sens des tracés', () {
    test('les chevrons passent au-dessus de tous les tracés', () async {
      final PdlMapController controller = PdlMapController();
      addTearDown(controller.dispose);
      final _StrictStyle style = _StrictStyle();

      await controller.setContent(
        tracks: <PdlMapTrack>[_track('a'), _track('b')],
      );
      await controller.attachStyle(style);

      expect(style.images.keys, contains(pdlRouteArrowImageId));
      expect(style.images[pdlRouteArrowImageId], isNotEmpty);
      expect(style.sourceOf('pdl-track-arrows-layer'), 'pdl-track-arrows');
      final List<String> order = style.layerIds;
      expect(
        order.indexOf('pdl-track-arrows-layer'),
        greaterThan(order.indexOf('pdl-track-b')),
      );

      // Le tracé sélectionné repasse au premier plan : ses chevrons aussi.
      await controller.select('a');
      final List<String> raised = style.layerIds;
      expect(
        raised.indexOf('pdl-track-arrows-layer'),
        greaterThan(raised.indexOf('pdl-track-a')),
      );
    });

    test('sans tracé, ni source ni couche de chevrons', () async {
      final PdlMapController controller = PdlMapController();
      addTearDown(controller.dispose);
      final _StrictStyle style = _StrictStyle();

      await controller.attachStyle(style);

      expect(style.sourceIds, isNot(contains('pdl-track-arrows')));
      expect(style.layerIds, isNot(contains('pdl-track-arrows-layer')));
    });
  });

  group('PdlMapController — points de parcours (MOB-84)', () {
    Future<(PdlMapController, _StrictStyle)> attached(
      List<PdlMapWaypoint> waypoints,
    ) async {
      final PdlMapController controller = PdlMapController();
      addTearDown(controller.dispose);
      final _StrictStyle style = _StrictStyle();
      await controller.setContent(
        tracks: <PdlMapTrack>[_track('a')],
        waypoints: waypoints,
      );
      await controller.attachStyle(style);
      await controller.waypointLabels;
      return (controller, style);
    }

    test(
      'une image par type distinct, une étiquette par point nommé',
      () async {
        final (PdlMapController _, _StrictStyle style) = await attached(
          <PdlMapWaypoint>[
            _waypoint('1'),
            _waypoint('2', label: 'Autre'),
            _waypoint('3', icon: 'WATER', label: null),
          ],
        );

        expect(
          style.images.keys.where((String k) => k.startsWith('pdl-waypoint:')),
          unorderedEquals(<String>[
            'pdl-waypoint:SUPPLY',
            'pdl-waypoint:WATER',
          ]),
        );
        expect(
          style.images.keys.where(
            (String k) => k.startsWith('pdl-waypoint-label:'),
          ),
          unorderedEquals(<String>[
            'pdl-waypoint-label:Café du Port',
            'pdl-waypoint-label:Autre',
          ]),
        );
      },
    );

    test(
      'la pile : chevrons, départ, halo, icônes, étiquettes, réticule',
      () async {
        final PdlMapController controller = PdlMapController();
        addTearDown(controller.dispose);
        final _StrictStyle style = _StrictStyle();
        await controller.setContent(
          tracks: <PdlMapTrack>[_track('a')],
          waypoints: <PdlMapWaypoint>[_waypoint('1')],
          start: const PdlMapPoint(lon: 2, lat: 48),
        );
        await controller.attachStyle(style);
        await controller.waypointLabels;

        final List<String> order = style.layerIds;
        final List<String> expected = <String>[
          'pdl-track-arrows-layer',
          'pdl-track-points',
          'pdl-track-waypoints-halo',
          'pdl-track-waypoints-icon',
          'pdl-track-waypoints-label',
          'pdl-track-cursor-dot',
        ];
        for (final String id in expected) {
          expect(order, contains(id), reason: id);
        }
        for (int i = 1; i < expected.length; i++) {
          expect(
            order.indexOf(expected[i]),
            greaterThan(order.indexOf(expected[i - 1])),
            reason: '${expected[i - 1]} < ${expected[i]}',
          );
        }
      },
    );

    test('la carte est prête sans attendre les noms (MOB-86)', () async {
      pdlClearMapPngCache();
      final PdlMapController controller = PdlMapController();
      addTearDown(controller.dispose);
      final _StrictStyle style = _StrictStyle();
      await controller.setContent(
        tracks: <PdlMapTrack>[_track('a')],
        waypoints: <PdlMapWaypoint>[
          for (int i = 0; i < 60; i++) _waypoint('$i', label: 'Point $i'),
        ],
      );
      await controller.attachStyle(style);

      expect(controller.isStyleReady, isTrue);
      expect(style.layerIds, contains('pdl-track-waypoints-icon'));
      expect(style.layerIds, isNot(contains('pdl-track-waypoints-label')));

      await controller.waypointLabels;
      expect(style.layerIds, contains('pdl-track-waypoints-label'));
      expect(
        style.images.keys.where(
          (String k) => k.startsWith('pdl-waypoint-label:'),
        ),
        hasLength(60),
      );
    });

    test('les étiquettes n\'apparaissent qu\'à partir du zoom 12', () async {
      final (PdlMapController _, _StrictStyle style) = await attached(
        <PdlMapWaypoint>[_waypoint('1')],
      );
      final StyleLayer label = style.layers['pdl-track-waypoints-label']!;
      expect(label.minZoom, kPdlWaypointLabelMinZoom);
      expect(label.minZoom, 12);
    });

    test('un changement de fond repose images, sources et couches', () async {
      final (PdlMapController controller, _StrictStyle style) = await attached(
        <PdlMapWaypoint>[_waypoint('1')],
      );
      final int before = style.imageCalls;

      // Ce que fait `PdlMap` quand le style change : tout est effacé, puis
      // `MapEventStyleLoaded` rattache.
      style.reset();
      controller.detachStyle();
      await controller.attachStyle(style);

      expect(style.imageCalls, greaterThan(before));
      expect(style.images.keys, contains('pdl-waypoint:SUPPLY'));
      expect(style.layerIds, contains('pdl-track-waypoints-icon'));
      expect(style.sourceIds, contains('pdl-track-waypoints'));
    });

    test('sans point, ni source ni couche', () async {
      final (PdlMapController _, _StrictStyle style) = await attached(
        const <PdlMapWaypoint>[],
      );
      expect(style.sourceIds, isNot(contains('pdl-track-waypoints')));
      expect(
        style.layerIds.where((String id) => id.contains('waypoints')),
        isEmpty,
      );
    });

    test('le GeoJSON garde un point à [0, 45] (WEB-108)', () async {
      final (PdlMapController _, _StrictStyle style) = await attached(
        <PdlMapWaypoint>[_waypoint('1', lon: 0, lat: 45)],
      );
      final Map<String, Object?> data = jsonDecode(
        style.geoJson('pdl-track-waypoints'),
      ) as Map<String, Object?>;
      final List<Object?> features = data['features']! as List<Object?>;
      expect(features, hasLength(1));
      final Map<String, Object?> feature =
          features.single! as Map<String, Object?>;
      expect(
        (feature['geometry']! as Map<String, Object?>)['coordinates'],
        <double>[0.0, 45.0],
      );
      final Map<String, Object?> props =
          feature['properties']! as Map<String, Object?>;
      expect(props['key'], '1');
      expect(props['icon'], 'pdl-waypoint:SUPPLY');
    });

    test(
      'setWaypointFocus pousse la source du halo, même pendant une pose',
      () async {
        final PdlMapController controller = PdlMapController();
        addTearDown(controller.dispose);
        final _StrictStyle style = _StrictStyle();
        await controller.setContent(
          tracks: <PdlMapTrack>[_track('a')],
          waypoints: <PdlMapWaypoint>[_waypoint('1')],
        );
        final Future<void> attaching = controller.attachStyle(style);
        final Future<void> focus = controller.setWaypointFocus('1');
        await Future.wait(<Future<void>>[attaching, focus]);

        final Map<String, Object?> data = jsonDecode(
          style.geoJson('pdl-track-waypoint-focus'),
        ) as Map<String, Object?>;
        expect(data['features']! as List<Object?>, hasLength(1));

        await controller.setWaypointFocus(null);
        final Map<String, Object?> cleared = jsonDecode(
          style.geoJson('pdl-track-waypoint-focus'),
        ) as Map<String, Object?>;
        expect(cleared['features']! as List<Object?>, isEmpty);
      },
    );

    test('un contenu encore en pose quand l’écran se ferme ne prévient plus personne', () async {
      final PdlMapController controller = PdlMapController();
      final _StrictStyle style = _StrictStyle();
      await controller.attachStyle(style);
      final Future<void> content = controller.setContent(
        tracks: <PdlMapTrack>[_track('a')],
      );
      controller.dispose();
      // Sans la garde, notifyListeners lèverait « used after being disposed ».
      await content;
    });

    test('sans carte attachée, waypointKeyAt rend null', () async {
      final PdlMapController controller = PdlMapController();
      addTearDown(controller.dispose);
      expect(await controller.waypointKeyAt(const Offset(10, 10)), isNull);
    });
  });

  group('PdlMapController — ombrage (BRAND-12)', () {
    PdlHillshade shade({String? below}) => PdlHillshade(
      url: 'https://dem.test/tiles.json',
      encoding: PdlDemEncoding.terrarium,
      shadowColor: const Color(0xFF111111),
      highlightColor: const Color(0xFF222222),
      belowLayerId: below,
    );

    Map<String, Object?> layer(String id, String type) => <String, Object?>{
      'id': id,
      'type': type,
    };

    List<Map<String, Object?>> cycling({bool slot = true}) =>
        <Map<String, Object?>>[
          layer('bg', 'background'),
          layer('water', 'fill'),
          if (slot) layer('slot-below-streets', 'background'),
          layer('road', 'line'),
          layer('label', 'symbol'),
        ];

    test("sous l'ancre servie, et le tracé reste au-dessus des noms", () async {
      final PdlMapController controller = PdlMapController();
      addTearDown(controller.dispose);
      final _StrictStyle style = _StrictStyle()..seed(cycling());
      await controller.setHillshade(shade(below: 'slot-below-streets'));
      await controller.setContent(tracks: <PdlMapTrack>[_track('a')]);
      await controller.attachStyle(style);

      final List<String> ids = style.layerIds;
      expect(
        ids.indexOf('pdl-track-hillshade-layer'),
        ids.indexOf('slot-below-streets') - 1,
      );
      expect(ids.indexOf('pdl-track-a'), greaterThan(ids.indexOf('label')));
    });

    test(
      "ancre absente du style : sous la première couche non-aplat",
      () async {
        final PdlMapController controller = PdlMapController();
        addTearDown(controller.dispose);
        final _StrictStyle style = _StrictStyle()..seed(cycling(slot: false));
        await controller.setHillshade(shade(below: 'slot-below-streets'));
        await controller.attachStyle(style);

        final List<String> ids = style.layerIds;
        expect(
          ids.indexOf('pdl-track-hillshade-layer'),
          ids.indexOf('road') - 1,
        );
      },
    );

    test("fond raster : au-dessus du raster, sous tous les tracés", () async {
      final PdlMapController controller = PdlMapController();
      addTearDown(controller.dispose);
      final _StrictStyle style = _StrictStyle()
        ..seed(<Map<String, Object?>>[layer('raster', 'raster')]);
      await controller.setHillshade(shade());
      await controller.setContent(
        tracks: <PdlMapTrack>[_track('a'), _track('b')],
      );
      await controller.attachStyle(style);

      final List<String> ids = style.layerIds;
      final int h = ids.indexOf('pdl-track-hillshade-layer');
      expect(h, greaterThan(ids.indexOf('raster')));
      expect(h, lessThan(ids.indexOf('pdl-track-a')));
      expect(h, lessThan(ids.indexOf('pdl-track-b')));
    });

    test("changer seulement l'ancre repose la pile", () {
      expect(shade(below: 'a'), isNot(shade(below: 'b')));
      expect(shade(below: 'a'), shade(below: 'a'));
      expect(shade(below: 'a').hashCode, shade(below: 'a').hashCode);
    });
  });

  group('PdlMapController — courbes de niveau (MOB-252)', () {
    PdlContours contours({Color line = const Color(0xFF111111)}) => PdlContours(
      tileUrl: 'https://tiles.test/{z}/{x}/{y}',
      minZoom: 4,
      maxZoom: 13,
      attribution: 'crédit',
      lineColor: line,
      textColor: const Color(0xFF222222),
      haloColor: const Color(0xFF333333),
      unitSymbol: 'm',
    );
    const String lineId = 'pdl-track-contours-line';
    const String labelId = 'pdl-track-contours-label';

    List<Map<String, Object?>> vector({Object? font}) => <Map<String, Object?>>[
      <String, Object?>{'id': 'bg', 'type': 'background'},
      <String, Object?>{'id': 'road', 'type': 'line', 'source': 'b'},
      // Sans police nommée : ce n'est pas elle qu'on emprunte.
      <String, Object?>{'id': 'shield', 'type': 'symbol', 'source': 'b'},
      <String, Object?>{
        'id': 'label',
        'type': 'symbol',
        'source': 'b',
        'layout': <String, Object?>{'text-font': ?font},
      },
    ];

    Future<(PdlMapController, _StrictStyle)> drawn(
      List<Map<String, Object?>> layers,
    ) async {
      final PdlMapController controller = PdlMapController();
      addTearDown(controller.dispose);
      final _StrictStyle style = _StrictStyle()..seed(layers);
      await controller.setContours(contours());
      await controller.setContent(tracks: <PdlMapTrack>[_track('a')]);
      await controller.attachStyle(style);
      return (controller, style);
    }

    test('sous les noms du fond et sous les tracés, même reposées', () async {
      final (PdlMapController controller, _StrictStyle style) = await drawn(
        vector(font: <String>['Noto Sans Regular']),
      );
      void check() {
        final List<String> ids = style.layerIds;
        final int road = ids.indexOf('road');
        expect(ids.sublist(road + 1, road + 4), <String>[
          lineId,
          labelId,
          'shield',
        ]);
        expect(ids.indexOf('pdl-track-a'), greaterThan(ids.indexOf('label')));
      }

      check();
      await controller.setContours(contours(line: const Color(0xFF999999)));
      check();
    });

    test("les altitudes empruntent la police d'un nom du fond", () async {
      final (_, _StrictStyle style) = await drawn(
        vector(font: <String>['Noto Sans Regular']),
      );
      final SymbolStyleLayer label = style.layers[labelId]! as SymbolStyleLayer;
      expect(
        (label.toJson()['layout']! as Map<Object?, Object?>)['text-font'],
        <String>['Noto Sans Regular'],
      );
    });

    test('un fond sans police nommée garde le trait seul', () async {
      final (_, _StrictStyle style) = await drawn(vector());
      expect(style.layerIds, contains(lineId));
      expect(style.layerIds, isNot(contains(labelId)));
    });

    test('fond raster : au-dessus du raster, sous les tracés, reposées '
        'comprises', () async {
      final (PdlMapController controller, _StrictStyle style) = await drawn(
        <Map<String, Object?>>[
          <String, Object?>{'id': 'raster', 'type': 'raster', 'source': 'b'},
        ],
      );
      await controller.setContours(contours(line: const Color(0xFF999999)));
      final List<String> ids = style.layerIds;
      expect(ids.indexOf(lineId), 1);
      expect(ids.indexOf('pdl-track-a'), greaterThan(1));
      expect(ids, isNot(contains(labelId)));
    });

    test('éteintes, elles emportent leur source', () async {
      final (PdlMapController controller, _StrictStyle style) = await drawn(
        vector(font: <String>['Noto Sans Regular']),
      );
      expect(style.sourceIds, contains('pdl-track-contours'));
      await controller.setContours(null);
      expect(style.layerIds, isNot(contains(lineId)));
      expect(style.layerIds, isNot(contains(labelId)));
      expect(style.sourceIds, isNot(contains('pdl-track-contours')));
    });
  });
}
