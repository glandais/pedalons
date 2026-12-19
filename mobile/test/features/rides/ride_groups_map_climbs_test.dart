import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/config/config_provider.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pdl_icons.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/rides/presentation/widgets/ride_groups_map.dart';
import 'package:pedalons/features/rides/providers/ride_detail_provider.dart';
import 'package:pedalons/features/rides/providers/ride_group_selection_provider.dart';
import 'package:pedalons/keys.dart';

import '../../support/content_permissions.dart';
import '../../support/localization.dart';
import 'ride_fixtures.dart';

/// La couche « Cols et montées » sur la carte d'une sortie (ledger
/// `MOB-266`) : sur la vue d'un groupe et sur l'unique parcours d'une sortie
/// solo, jamais sur « Tous » d'une sortie à plusieurs groupes.
void main() {
  setUpAll(loadTestTranslations);
  setUp(() => RideGroupsMap.debugSkipNativeMap = true);
  tearDown(() => RideGroupsMap.debugSkipNativeMap = false);

  const RideKey key = RideKey(teamSlug: 'n-peloton', rideSlug: 'np-665');
  final RideGroupDto chill = fixtureGroup(
    id: 'chill',
    name: 'Chill',
    routeSlug: 'principal',
  );
  final RideGroupDto sportif = fixtureGroup(
    id: 'sportif',
    name: 'Sportif',
    sortOrder: 1,
    routeSlug: 'long',
  );
  final RideDto two = fixtureRide(groups: <RideGroupDto>[chill, sportif]);
  final RideDto solo = fixtureRide(groups: <RideGroupDto>[chill]);

  RouteDetailDto route(String slug) => RouteDetailDto(
    permissions: kNoPermissions,
    elevationState: 'HD',
    tags: const [],
    id: 'r-$slug',
    slug: slug,
    team: two.team,
    name: slug,
    media: two.media,
    distance: 10000,
    elevationGain: 0,
    elevationLoss: 0,
    surfaceType: 'ROAD',
    visibility: 'PUBLIC',
    createdBy: const PublicUserDto(id: 'u9', displayName: 'Créatrice'),
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    tracks: <TrackDto>[
      TrackDto(
        line: GeoJsonLineString(
          type: GeoJsonLineStringTypeType.lineString,
          coordinates: <List<double>>[
            for (int i = 0; i <= 10; i++)
              <double>[5, 45 + i * 0.009, 300, i * 1000.0],
          ],
        ),
        climbs: const <ClimbDto>[
          ClimbDto(
            startDistance: 1000,
            endDistance: 3000,
            elevationGain: 80,
            averageGradient: 4,
            maxGradient: 7,
            parts: <ClimbPartDto>[],
            name: 'Col du Test',
          ),
          ClimbDto(
            startDistance: 5000,
            endDistance: 7000,
            elevationGain: 90,
            averageGradient: 5,
            maxGradient: 8,
            parts: <ClimbPartDto>[],
          ),
        ],
      ),
    ],
    waypoints: const <WaypointDto>[],
    deleted: false,
  );

  Future<void> pump(
    WidgetTester tester,
    RideDto ride, {
    RideGroupDto? focus,
  }) async {
    await tester.binding.setSurfaceSize(const Size(400, 900));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final ProviderContainer container = ProviderContainer(
      overrides: [
        appConfigProvider.overrideWith(
          (Ref ref) => Completer<ConfigDto>().future,
        ),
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
        rideRouteGeometriesProvider.overrideWith(
          (Ref ref, RideKey k) => RideRouteGeometriesController(ref, k),
        ),
        rideRouteGeometryProvider.overrideWith(
          (Ref ref, RouteRef r) =>
              AsyncValue<RouteDetailDto>.data(route(r.routeSlug)),
        ),
        unitSystemProvider.overrideWithValue(UnitSystem.metric),
      ],
    );
    addTearDown(container.dispose);
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: Scaffold(
            body: ListView(
              children: <Widget>[
                RideGroupsMap(rideKey: key, ride: ride, focusGroup: focus),
              ],
            ),
          ),
        ),
      ),
    );
    await tester.pump();
  }

  PdlMap map(WidgetTester tester) => tester
      .widget<RideGroupsMapProbe>(find.byType(RideGroupsMapProbe).last)
      .map;

  List<String> ids(WidgetTester tester) => <String>[
    for (final PdlMapTrack t in map(tester).tracks) t.id,
  ];

  Future<void> fullscreenLegend(WidgetTester tester) async {
    await tester.tap(find.byIcon(PdlIcons.fullscreen));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(PdlMapLegend.buttonKey));
    await tester.pumpAndSettle();
  }

  testWidgets('vue d\'un groupe : la case est dans la légende du plein écran, '
      'cochée elle dessine les liserés avant le tracé du groupe', (
    WidgetTester tester,
  ) async {
    await pump(tester, two, focus: chill);
    // Encastrée, couche décochée : rien.
    expect(map(tester).markers, isEmpty);
    expect(ids(tester), <String>['long', 'principal']);

    await fullscreenLegend(tester);
    expect(find.byKey(keys.routeDetail.climbLayerToggle), findsOneWidget);
    expect(find.textContaining('Cols et montées (2)'), findsOneWidget);

    await tester.tap(find.byKey(keys.routeDetail.climbLayerToggle));
    await tester.pumpAndSettle();
    expect(ids(tester), <String>['long', 'climb-1', 'climb-2', 'principal']);
    expect(map(tester).markers.map((PdlMapMarker m) => m.id), <String>[
      'climb:1',
      'climb:2',
    ]);
    expect(map(tester).onHighlightTapped, isNotNull);
  });

  testWidgets('une pastille ouvre le détail en plein écran, le plein écran '
      'seulement', (WidgetTester tester) async {
    await pump(tester, two, focus: chill);
    await fullscreenLegend(tester);
    await tester.tap(find.byKey(keys.routeDetail.climbLayerToggle));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(PdlMapLegend.buttonKey));
    await tester.pumpAndSettle();

    map(tester).onMarkerTapped!('climb:2');
    await tester.pumpAndSettle();
    expect(find.byKey(keys.routeDetail.climbDetailSheet), findsOneWidget);
    // La montée ouverte reste dessinée, en climbSelected.
    expect(
      map(tester).tracks
          .firstWhere((PdlMapTrack t) => t.id == 'climb-2')
          .stroke,
      PdlTrackStroke.climbSelected,
    );
  });

  testWidgets('sortie solo : l\'unique parcours a la case', (
    WidgetTester tester,
  ) async {
    await pump(tester, solo);
    await fullscreenLegend(tester);
    expect(find.byKey(keys.routeDetail.climbLayerToggle), findsOneWidget);
  });

  testWidgets('« Tous » d\'une sortie à plusieurs groupes : pas de case', (
    WidgetTester tester,
  ) async {
    await pump(tester, two);
    await fullscreenLegend(tester);
    expect(find.byKey(keys.routeDetail.climbLayerToggle), findsNothing);
    expect(ids(tester), isNot(contains('climb-1')));
  });

  testWidgets('encastrée, une pastille ouvre le plein écran', (
    WidgetTester tester,
  ) async {
    await pump(tester, solo);
    await fullscreenLegend(tester);
    await tester.tap(find.byKey(keys.routeDetail.climbLayerToggle));
    await tester.pumpAndSettle();
    // Revenir à la vignette : la case reste cochée (état de la fiche).
    await tester.tap(find.byKey(PdlMapLegend.buttonKey));
    await tester.pumpAndSettle();
    await tester.tap(find.byIcon(PdlIcons.close));
    await tester.pumpAndSettle();

    final PdlMap embedded = map(tester);
    expect(embedded.markers, hasLength(2));
    expect(embedded.onHighlightTapped, isNull);
    embedded.onMarkerTapped!('climb:1');
    await tester.pumpAndSettle();
    expect(find.byIcon(PdlIcons.close), findsOneWidget);
    expect(find.byKey(keys.routeDetail.climbDetailSheet), findsNothing);
  });
}
