import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/theme/map_colors.generated.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/routes/domain/shown_route.dart';
import 'package:pedalons/features/routes/domain/track_key.dart';
import 'package:pedalons/features/routes/presentation/widgets/route_climb_overlay.dart';
import 'package:pedalons/features/routes/providers/route_climb_layer_provider.dart';

import '../../support/localization.dart';
import 'route_fixtures.dart';

/// Ce que la couche « Cols et montées » pose sur une carte, hors de toute
/// carte (ledger `MOB-266`) : rien tant que la case est décochée, sauf la
/// montée dont la feuille est ouverte.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);

  const RouteKey key = RouteKey(teamSlug: 't', routeSlug: 'r');

  ClimbDto climb(int s, int e, {String? category, String? name}) => ClimbDto(
    startDistance: s,
    endDistance: e,
    elevationGain: 60,
    averageGradient: 6,
    maxGradient: 8,
    category: category,
    name: name,
    parts: const <ClimbPartDto>[],
  );

  final ShownRoute route = fixtureRouteDetail(
    tracks: <TrackDto>[
      TrackDto(
        line: GeoJsonLineString(
          type: GeoJsonLineStringTypeType.lineString,
          coordinates: <List<double>>[
            for (int i = 0; i <= 30; i++)
              <double>[
                5 + i * 0.001,
                45 + i * 0.0005,
                300 + i * 3.0,
                i * 100.0,
              ],
          ],
        ),
        climbs: <ClimbDto>[
          climb(500, 1500, category: 'CAT3', name: 'Col du Test'),
          climb(2000, 2800),
        ],
      ),
    ],
  ).shown;

  Future<RouteClimbOverlay> read(
    WidgetTester tester, {
    bool layer = false,
    int? open,
    TrackKey? trackKey = key,
    int? localOpen,
  }) async {
    late RouteClimbOverlay overlay;
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          routeClimbLayerProvider(key).overrideWith((Ref ref) => layer),
          routeOpenClimbProvider(key).overrideWith((Ref ref) => open),
        ],
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: Consumer(
            builder: (BuildContext context, WidgetRef ref, _) {
              overlay = watchRouteClimbOverlay(
                context,
                ref,
                route: route,
                trackKey: trackKey,
                palette: MapPalette.light,
                localOpen: localOpen,
              );
              return const SizedBox.shrink();
            },
          ),
        ),
      ),
    );
    return overlay;
  }

  testWidgets('couche décochée, sans montée ouverte : rien à dessiner', (
    WidgetTester tester,
  ) async {
    final RouteClimbOverlay o = await read(tester);
    expect(o.refs, hasLength(2));
    expect(o.tracks, isEmpty);
    expect(o.markers, isEmpty);
    expect(o.layerOn, isFalse);
    expect(o.open, isNull);
  });

  testWidgets('couche cochée : un liseré et une pastille par montée', (
    WidgetTester tester,
  ) async {
    final RouteClimbOverlay o = await read(tester, layer: true);
    expect(o.layerOn, isTrue);
    expect(o.tracks.map((PdlMapTrack t) => t.id), <String>[
      'climb-1',
      'climb-2',
    ]);
    expect(
      o.tracks.every((PdlMapTrack t) => t.stroke == PdlTrackStroke.climb),
      isTrue,
    );
    expect(o.markers.map((PdlMapMarker m) => m.id), <String>[
      'climb:1',
      'climb:2',
    ]);
  });

  testWidgets('sans catégorie, la pastille porte le numéro (API-338)', (
    WidgetTester tester,
  ) async {
    final RouteClimbOverlay o = await read(tester, layer: true);
    final PdlBadge badge =
        (o.markers.last.child as FittedBox).child! as PdlBadge;
    expect(badge.label, '2');
  });

  testWidgets('la montée ouverte est seule dessinée, en climbSelected', (
    WidgetTester tester,
  ) async {
    final RouteClimbOverlay o = await read(tester, open: 2);
    expect(o.open, 2);
    expect(o.tracks, hasLength(1));
    expect(o.tracks.single.id, 'climb-2');
    expect(o.tracks.single.stroke, PdlTrackStroke.climbSelected);
    expect(o.tracks.single.color, MapPalette.light.climbSelected);
    expect(o.markers.single.id, 'climb:2');
  });

  testWidgets('sans clé de parcours, la couche n\'existe pas ; seule la montée '
      'locale se dessine', (WidgetTester tester) async {
    final RouteClimbOverlay none = await read(tester, trackKey: null);
    expect(none.tracks, isEmpty);
    final RouteClimbOverlay local = await read(
      tester,
      trackKey: null,
      localOpen: 1,
    );
    expect(local.tracks.single.id, 'climb-1');
  });

  testWidgets('la case de légende ne se propose qu\'avec des montées', (
    WidgetTester tester,
  ) async {
    late WidgetRef captured;
    await tester.pumpWidget(
      ProviderScope(
        child: Consumer(
          builder: (BuildContext context, WidgetRef ref, _) {
            captured = ref;
            return const SizedBox.shrink();
          },
        ),
      ),
    );
    expect(RouteClimbOverlay.none.legendOption(captured, key), isNull);
  });

  test('markerNumber et trackNumber lisent leurs seules ids', () {
    expect(RouteClimbOverlay.markerNumber('climb:3'), 3);
    expect(RouteClimbOverlay.markerNumber('climb-3'), isNull);
    expect(RouteClimbOverlay.markerNumber('weather:3'), isNull);
    expect(RouteClimbOverlay.trackNumber('climb-12'), 12);
    expect(RouteClimbOverlay.trackNumber('climb:12'), isNull);
    expect(RouteClimbOverlay.trackNumber('r1'), isNull);
    expect(RouteClimbOverlay.markerNumber('climb:x'), isNull);
  });
}
