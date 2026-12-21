import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:maplibre/maplibre.dart';
import 'package:maplibre_platform_interface/maplibre_platform_interface.dart'
    show MapLibreMapState, MapLibrePlatform;
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/config/config_provider.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/geocoding/presentation/place_position_page.dart';

import '../../support/localization.dart';

/// La carte de la page, sans vue native.
class _FakePlatform extends MapLibrePlatform {
  @override
  MapLibreMapState createWidgetState() => _FakeMapState();
}

class _FakeMapState extends MapLibreMapState {
  @override
  Widget build(BuildContext context) => const SizedBox.expand();

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// Le contrôleur dont le centre se pose à la main.
class _FakeMap implements MapController {
  Geographic center = const Geographic(lon: 5, lat: 45);

  @override
  CameraPosition getCamera() =>
      CameraPosition(center: center, zoom: 15, bearing: 0, pitch: 0);

  @override
  dynamic noSuchMethod(Invocation invocation) => Future<void>.value();
}

/// Voir et déplacer son point sur la carte (docs/LEDGER_*.md MOB-291).
void main() {
  setUpAll(loadTestTranslations);

  final MapLibrePlatform platform = MapLibrePlatform.instance;
  setUp(() => MapLibrePlatform.instance = _FakePlatform());
  tearDown(() => MapLibrePlatform.instance = platform);

  late PlacePositionResult? result;
  late _FakeMap map;

  Future<PdlMap> open(WidgetTester tester) async {
    result = null;
    map = _FakeMap();
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          appConfigProvider.overrideWith(
            (Ref ref) => Completer<ConfigDto>().future,
          ),
          unitSystemProvider.overrideWithValue(UnitSystem.metric),
          mapStyleProvider.overrideWith(
            (Ref ref, Brightness b) => const AsyncValue<ResolvedMapStyle?>.data(
              ResolvedMapStyle(
                selectedId: 's',
                style: MapStyleDto(
                  hillshade: 'FULL',
                  id: 'plan',
                  label: 'Plan',
                  group: 'vector',
                  url: 'https://tiles.example/plan.json',
                ),
                url: 'https://tiles.example/plan.json',
              ),
            ),
          ),
        ],
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: Builder(
            builder: (BuildContext context) => TextButton(
              onPressed: () async => result = await Navigator.of(context).push(
                MaterialPageRoute<PlacePositionResult>(
                  builder: (_) => const PlacePositionPage(
                    title: 'Position',
                    placeName: 'Grenoble',
                    lat: 45,
                    lon: 5,
                    hint: 'Aide',
                    confirmLabel: 'Utiliser',
                  ),
                ),
              ),
              child: const Text('ouvrir'),
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.text('ouvrir'));
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
    final PdlMap widget = tester.widget(find.byType(PdlMap));
    widget.controller!.attachMap(map);
    return widget;
  }

  Future<void> confirm(WidgetTester tester) async {
    await tester.tap(find.text('Utiliser'));
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
  }

  testWidgets('la carte glissée : le point est son centre, sous le repère', (
    WidgetTester tester,
  ) async {
    await open(tester);
    // Confirmé sur l'élan, avant toute fin de mouvement.
    map.center = const Geographic(lon: 5.1, lat: 45.2);
    await confirm(tester);
    expect((result!.lon, result!.lat), (5.1, 45.2));
  });

  testWidgets('un toucher fixe le point, même avant que la caméra arrive', (
    WidgetTester tester,
  ) async {
    final PdlMap widget = await open(tester);
    widget.onMapTapped!(5.3, 45.4);
    await confirm(tester);
    expect((result!.lon, result!.lat), (5.3, 45.4));
  });

  testWidgets('un toucher puis un glissé : le dernier geste compte', (
    WidgetTester tester,
  ) async {
    final PdlMap widget = await open(tester);
    widget.onMapTapped!(5.3, 45.4);
    map.center = const Geographic(lon: 5.3, lat: 45.4);
    widget.onCameraIdle!(
      const PdlMapBox(minLon: 5, minLat: 45, maxLon: 6, maxLat: 46),
    );
    map.center = const Geographic(lon: 5.5, lat: 45.6);
    await confirm(tester);
    expect((result!.lon, result!.lat), (5.5, 45.6));
  });
}
