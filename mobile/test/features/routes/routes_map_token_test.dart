import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:maplibre_platform_interface/maplibre_platform_interface.dart'
    show MapLibreMapState, MapLibrePlatform;
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/config/config_provider.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/routes/data/tile_token_repository.dart';
import 'package:pedalons/features/routes/domain/route_filters.dart';
import 'package:pedalons/features/routes/presentation/widgets/routes_map_view.dart';
import 'package:pedalons/features/routes/providers/route_list_provider.dart';

import '../../support/localization.dart';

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

class _FakeTilesClient implements TilesClient {
  int calls = 0;
  int expiresIn = 900;

  @override
  Future<TileTokenDto> mint() async => TileTokenDto(
    token: 'token-${++calls}',
    expiresAt: '',
    expiresIn: expiresIn,
  );

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// Le jeton des tuiles sur un écran resté ouvert (docs/LEDGER_*.md MOB-5).
void main() {
  setUpAll(loadTestTranslations);

  final MapLibrePlatform platform = MapLibrePlatform.instance;
  setUp(() => MapLibrePlatform.instance = _FakePlatform());
  tearDown(() => MapLibrePlatform.instance = platform);

  late _FakeTilesClient client;

  PdlMap map(WidgetTester tester) => tester.widget(find.byType(PdlMap));

  Future<void> open(WidgetTester tester) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          appConfigProvider.overrideWith(
            (Ref ref) => Completer<ConfigDto>().future,
          ),
          unitSystemProvider.overrideWithValue(UnitSystem.metric),
          tileTokenRepositoryProvider.overrideWithValue(
            TileTokenRepository(client),
          ),
          routeBoundsProvider.overrideWith((Ref ref, RouteFilters f) => null),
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
          home: Scaffold(
            body: RoutesMapView(
              filters: const RouteFilters(),
              onChanged: (_) {},
            ),
          ),
        ),
      ),
    );
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
  }

  Future<void> move(WidgetTester tester) async {
    map(tester).onCameraIdle!(
      const PdlMapBox(minLon: 1, minLat: 48, maxLon: 2, maxLat: 49),
    );
    await tester.pump();
    await tester.pump();
  }

  testWidgets('jeton périmé : le premier mouvement en redemande un', (
    WidgetTester tester,
  ) async {
    client = _FakeTilesClient()..expiresIn = 0;
    await open(tester);
    expect(map(tester).massTileUrl, contains('token-1'));

    client.expiresIn = 900;
    await move(tester);
    expect(map(tester).massTileUrl, contains('token-2'));
  });

  testWidgets('jeton frais : bouger la carte ne redemande rien', (
    WidgetTester tester,
  ) async {
    client = _FakeTilesClient();
    await open(tester);
    await move(tester);
    await move(tester);
    expect(client.calls, 1);
    expect(map(tester).massTileUrl, contains('token-1'));
  });
}
