import 'package:pedalons/core/theme/map_colors.generated.dart';
import 'package:pedalons/core/theme/map_palette.dart';

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/config/config_provider.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pdl_icons.dart';
import 'package:pedalons/core/theme/pdl_tokens.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/rides/presentation/widgets/ride_groups_map.dart';
import 'package:pedalons/features/rides/presentation/widgets/weather_map_layer.dart';
import 'package:pedalons/features/rides/providers/ride_detail_provider.dart';
import 'package:pedalons/features/rides/providers/ride_group_selection_provider.dart';
import 'package:pedalons/features/routes/domain/route_wind.dart';
import 'package:pedalons/features/routes/domain/shown_route.dart';
import 'package:pedalons/features/routes/domain/trace_legend.dart';
import 'package:pedalons/features/routes/domain/track_surfaces.dart';
import 'package:pedalons/features/routes/presentation/widgets/route_color_mode_switch.dart';
import 'package:pedalons/keys.dart';

import '../../support/content_permissions.dart';
import '../../support/localization.dart';
import 'ride_fixtures.dart';

/// La carte du détail d'une **sortie solo** en mode « Météo » (ledger
/// `MOB-94`) : `RideGroupsMap` sans `focusGroup`, avec le leg du groupe
/// unique. Le vent colore le parcours de ce groupe, et lui seul ; les
/// pastilles n'apparaissent qu'en plein écran ; une sortie à plusieurs
/// groupes n'a de mode sur sa carte que pour le groupe où la personne est
/// inscrite (ledger `MOB-152`). Avec deux parcours (deux groupes), la carte
/// garde la couleur de ses couches hors Météo, comme au site (ledger
/// `MOB-105`).
void main() {
  setUpAll(loadTestTranslations);
  setUp(() => RideGroupsMap.debugSkipNativeMap = true);
  tearDown(() => RideGroupsMap.debugSkipNativeMap = false);

  const RideKey key = RideKey(teamSlug: 'n-peloton', rideSlug: 'np-665');

  RouteDetailDto route(String slug) => RouteDetailDto(
    permissions: kNoPermissions,
    elevationState: 'HD',
    tags: const [],
    id: 'r-$slug',
    slug: slug,
    team: fixtureRide().team,
    name: slug,
    media: fixtureRide().media,
    distance: 30000,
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
            for (int i = 0; i <= 30; i++)
              <double>[5, 45 + i * 0.009, 300, i * 1000.0],
          ],
        ),
        climbs: const <ClimbDto>[],
      ),
    ],
    waypoints: const <WaypointDto>[],
    deleted: false,
  );

  Future<ProviderContainer> pump(
    WidgetTester tester, {
    required RideDto ride,
    WeatherLegDto? leg,
    RouteColorBy mode = RouteColorBy.wind,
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
        rideRouteGeometryProvider.overrideWith(
          (Ref ref, RouteRef r) =>
              AsyncValue<RouteDetailDto>.data(route(r.routeSlug)),
        ),
        // Pas de lot à charger : l'emprise reste celle de la graine.
        rideRouteGeometriesProvider.overrideWith(
          (Ref ref, RideKey k) => RideRouteGeometriesController(ref, k),
        ),
        unitSystemProvider.overrideWithValue(UnitSystem.metric),
        rideMapColorModeProvider.overrideWith((Ref ref, RideKey k) => mode),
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
                RideGroupsMap(
                  rideKey: key,
                  ride: ride,
                  weatherLeg: leg,
                  weatherAttribution: const WeatherAttributionDto(
                    name: 'Open-Meteo.com',
                    url: 'https://open-meteo.com/',
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
    await tester.pump();
    return container;
  }

  PdlMap map(WidgetTester tester) => tester
      .widget<RideGroupsMapProbe>(find.byType(RideGroupsMapProbe).last)
      .map;

  PdlMapTrack track(WidgetTester tester, String slug) =>
      map(tester).tracks.singleWhere((PdlMapTrack t) => t.id == slug);

  final RideDto solo = fixtureRide(
    groups: <RideGroupDto>[fixtureGroup(routeSlug: 'court')],
  );

  // Deux groupes sur deux parcours, la personne inscrite dans le second : une
  // couche par parcours, le vent sur celui de son groupe.
  final RideDto duo = fixtureRide(
    registered: true,
    registeredGroupId: 'g2',
    groups: <RideGroupDto>[
      fixtureGroup(id: 'g1', routeSlug: 'court'),
      fixtureGroup(id: 'g2', routeSlug: 'long', sortOrder: 1, registered: true),
    ],
  );

  testWidgets('sortie solo, mode « Météo » : le parcours du groupe coloré, '
      'les pastilles encastrées', (WidgetTester tester) async {
    await pump(tester, ride: solo, leg: fixtureWindLeg());

    final List<Color> colors = track(tester, 'court').segmentColors!;
    expect(
      colors.sublist(0, 15),
      everyElement(MapPalette.light.wind(RelativeWind.head)),
    );
    expect(
      colors.sublist(15),
      everyElement(MapPalette.light.wind(RelativeWind.tail)),
    );
    // Ledger `MOB-107` : les pastilles encastrées, un toucher ouvre le plein
    // écran.
    final PdlMap embedded = map(tester);
    // Les quatre points du leg à vent franc.
    expect(embedded.markers, hasLength(4));
    embedded.onMarkerTapped!('weather.checkpoint.0');
    await tester.pumpAndSettle();
    expect(find.byKey(keys.rideGroup.weatherMapSheet), findsNothing);
    expect(find.byIcon(PdlIcons.close), findsOneWidget);
  });

  testWidgets('deux parcours, mode « Météo » : les pastilles du parcours du '
      'groupe sur la carte encastrée', (WidgetTester tester) async {
    await pump(
      tester,
      ride: duo,
      leg: fixtureLeg(groupId: 'g2'),
    );

    expect(map(tester).markers.map((PdlMapMarker m) => m.id), <String>[
      'weather.checkpoint.0',
      'weather.checkpoint.1',
    ]);
  });

  testWidgets('sortie solo, plein écran : les pastilles et leur feuille', (
    WidgetTester tester,
  ) async {
    // Une zone loin de celle de n'importe quel poste de test : l'heure ne
    // peut venir que de `ride.timezone`.
    await pump(
      tester,
      ride: solo.copyWith(timezone: 'Asia/Tokyo'),
      leg: fixtureLeg(),
    );
    await tester.tap(find.byIcon(PdlIcons.fullscreen));
    await tester.pumpAndSettle();

    final PdlMap full = map(tester);
    expect(full.markers.map((PdlMapMarker m) => m.id), <String>[
      'weather.checkpoint.0',
      'weather.checkpoint.1',
    ]);
    full.onMarkerTapped!('weather.checkpoint.1');
    await tester.pumpAndSettle();
    expect(find.byKey(keys.rideGroup.weatherMapSheet), findsOneWidget);
    // L'heure se lit dans la zone de la sortie : 20:05 UTC à Tokyo, 05:05.
    expect(find.text('Passage vers 05:05'), findsOneWidget);
  });

  testWidgets('sortie solo, mode Pente : la pente comme un parcours, plein '
      'écran nu', (WidgetTester tester) async {
    await pump(tester, ride: solo, leg: fixtureLeg(), mode: RouteColorBy.grade);
    // Plus la couleur unie du groupe (ledger `MOB-105`) : un tracé plat,
    // la teinte de 0 %.
    expect(
      track(tester, 'court').segmentColors,
      everyElement(MapPalette.light.slopeColor(0)),
    );

    await tester.tap(find.byIcon(PdlIcons.fullscreen));
    await tester.pumpAndSettle();
    expect(map(tester).markers, isEmpty);
  });

  for (final RouteColorBy mode in <RouteColorBy>[
    RouteColorBy.grade,
    RouteColorBy.surface,
  ]) {
    testWidgets('deux parcours, mode ${mode.name} : chaque couche à sa '
        'couleur, comme au site', (WidgetTester tester) async {
      await pump(
        tester,
        ride: duo,
        leg: fixtureLeg(groupId: 'g2'),
        mode: mode,
      );
      expect(track(tester, 'long').segmentColors, isNull);
      expect(track(tester, 'court').segmentColors, isNull);
    });
  }

  Future<void> openFullscreen(WidgetTester tester) async {
    await tester.tap(find.byIcon(PdlIcons.fullscreen));
    await tester.pumpAndSettle();
  }

  Future<void> openDrawer(WidgetTester tester) async {
    await tester.tap(find.byKey(keys.routeDetail.profileDrawerHandle));
    await tester.pumpAndSettle();
  }

  PdlElevationProfile drawerProfile(WidgetTester tester) => tester
      .widget<PdlElevationProfile>(find.byKey(keys.routeDetail.drawerProfile));

  testWidgets('deux parcours, plein écran : « Parcours | Météo » dans le '
      'tiroir, replié, sur l\'état de la carte encastrée (MOB-224)', (
    WidgetTester tester,
  ) async {
    final ProviderContainer container = await pump(
      tester,
      ride: duo,
      leg: fixtureLeg(groupId: 'g2'),
    );
    await openFullscreen(tester);

    expect(find.byKey(keys.routeDetail.profileDrawer), findsOneWidget);
    expect(find.byKey(keys.routeDetail.drawerProfile), findsNothing);
    final Finder toggle = find.byKey(keys.routeDetail.fullscreenColorBy);
    expect(
      find.descendant(of: toggle, matching: find.text('Parcours')),
      findsOneWidget,
    );
    expect(
      find.descendant(of: toggle, matching: find.text('Pente')),
      findsNothing,
    );
    await tester.tap(
      find.descendant(
        of: toggle,
        matching: find.byKey(keys.routeDetail.colorByMode('grade')),
      ),
    );
    await tester.pumpAndSettle();
    expect(container.read(rideMapColorModeProvider(key)), RouteColorBy.grade);
    // La feuille des couches n'a plus rien de la Météo.
    expect(
      tester.widget<PdlMapHero>(find.byType(PdlMapHero).last).switches,
      isEmpty,
    );
  });

  testWidgets('deux parcours, le tiroir : le profil du parcours en évidence, à '
      'la pente, la bande du vent sur celui de mon groupe seulement', (
    WidgetTester tester,
  ) async {
    final ProviderContainer container = await pump(
      tester,
      ride: duo,
      leg: fixtureWindLeg(groupId: 'g2'),
    );
    await openFullscreen(tester);
    await openDrawer(tester);

    expect(
      drawerProfile(tester).barColors,
      everyElement(MapPalette.light.slopeColor(0)),
    );
    expect(drawerProfile(tester).bandColors, isNotNull);

    container.read(selectedRideGroupProvider(key).notifier).state = 'g1';
    await tester.pumpAndSettle();
    expect(map(tester).selectedTrackId, 'court');
    expect(drawerProfile(tester).bandColors, isNull);

    // « Météo » choisi ramène sur le parcours de mon groupe.
    final Finder toggle = find.byKey(keys.routeDetail.fullscreenColorBy);
    for (final String mode in <String>['grade', 'wind']) {
      await tester.tap(
        find.descendant(
          of: toggle,
          matching: find.byKey(keys.routeDetail.colorByMode(mode)),
        ),
      );
      await tester.pumpAndSettle();
    }
    expect(map(tester).selectedTrackId, 'long');
    expect(drawerProfile(tester).bandColors, isNotNull);
  });

  testWidgets('deux parcours : la légende nomme les parcours, une case '
      'chacun, hors Météo', (WidgetTester tester) async {
    await pump(tester, ride: duo, leg: null, mode: RouteColorBy.grade);
    await openFullscreen(tester);
    expect(find.byKey(keys.routeDetail.traceList), findsNothing);
    await tester.tap(find.byKey(PdlMapLegend.buttonKey));
    await tester.pumpAndSettle();

    expect(find.byType(Checkbox), findsNWidgets(2));
    expect(find.byKey(keys.routeDetail.traceLegend), findsNothing);
    final Finder row = find.byKey(keys.routeDetail.traceListItem('long'));
    expect(
      tester.getSize(row).height,
      greaterThanOrEqualTo(PdlMetrics.tapTarget),
    );
    expect(
      tester
          .widget<PdlColorTrack>(
            find.descendant(of: row, matching: find.byType(PdlColorTrack)),
          )
          .color,
      track(tester, 'long').color,
    );
    expect(
      find.descendant(of: row, matching: find.textContaining('30')),
      findsOneWidget,
    );

    // Décoché, le parcours de mon groupe quitte la carte : la sélection passe
    // au premier encore dessiné, le panneau reste ouvert.
    expect(map(tester).selectedTrackId, 'long');
    await tester.tap(row);
    await tester.pumpAndSettle();
    expect(map(tester).tracks.map((PdlMapTrack t) => t.id), <String>['court']);
    expect(map(tester).selectedTrackId, 'court');
    await tester.tap(row);
    await tester.pumpAndSettle();
    expect(map(tester).tracks, hasLength(2));
    expect(map(tester).selectedTrackId, 'long');
  });

  testWidgets('un seul parcours, plein écran : l\'interrupteur, sur l\'état '
      'de la carte encastrée', (WidgetTester tester) async {
    final ProviderContainer container = await pump(
      tester,
      ride: solo,
      leg: fixtureLeg(),
    );
    await tester.tap(find.byIcon(PdlIcons.fullscreen));
    await tester.pumpAndSettle();

    final Finder toggle = find.byKey(keys.routeDetail.fullscreenColorBy);
    expect(toggle, findsOneWidget);
    expect(tester.widget<RideMapColorSwitch>(toggle).value, RouteColorBy.wind);
    await tester.tap(
      find.descendant(
        of: toggle,
        matching: find.byKey(keys.routeDetail.colorByMode('grade')),
      ),
    );
    await tester.pumpAndSettle();
    expect(container.read(rideMapColorModeProvider(key)), RouteColorBy.grade);
    expect(map(tester).markers, isEmpty);
  });

  testWidgets('Difficulté : le plein écran la reprend, et un choix fait là '
      'revient sur la carte encastrée (ledger `WEB-247`)', (
    WidgetTester tester,
  ) async {
    final ProviderContainer container = await pump(
      tester,
      ride: solo,
      leg: fixtureWindLeg(),
      mode: RouteColorBy.difficulty,
    );
    await tester.tap(find.byIcon(PdlIcons.fullscreen));
    await tester.pumpAndSettle();

    final Finder toggle = find.byKey(keys.routeDetail.fullscreenColorBy);
    expect(
      tester.widget<RideMapColorSwitch>(toggle).value,
      RouteColorBy.difficulty,
    );

    await tester.tap(
      find.descendant(
        of: toggle,
        matching: find.byKey(keys.routeDetail.colorByMode('wind')),
      ),
    );
    await tester.pumpAndSettle();
    expect(container.read(rideMapColorModeProvider(key)), RouteColorBy.wind);

    await tester.tap(find.byIcon(PdlIcons.close));
    await tester.pumpAndSettle();
    expect(
      track(tester, 'court').segmentColors!.sublist(0, 15),
      everyElement(MapPalette.light.wind(RelativeWind.head)),
    );
  });

  testWidgets('deux parcours, Difficulté : le parcours de mon groupe à sa '
      'pente équivalente, l\'autre au bleu neutre (ledger `WEB-247`)', (
    WidgetTester tester,
  ) async {
    await pump(
      tester,
      ride: duo,
      leg: fixtureWindLeg(groupId: 'g2'),
      mode: RouteColorBy.difficulty,
    );

    final PdlMapTrack long = track(tester, 'long');
    expect(
      long.segmentColors,
      weatherTrackColors(
        route('long').shown,
        fixtureWindLeg(groupId: 'g2'),
        palette: MapPalette.light,
        coloring: WindColoring.difficulty,
      ),
    );
    expect(long.dashed, isFalse);
    expect(track(tester, 'court').segmentColors, isNull);
    expect(track(tester, 'court').color, MapPalette.light.slopeNeutral);
    // Les pastilles, pas les bornes, comme en Météo.
    expect(map(tester).markers, hasLength(4));
    expect(map(tester).kmMarkers, isEmpty);

    // Le plein écran : « Parcours | Météo | Difficulté », sur Difficulté.
    await openFullscreen(tester);
    final Finder toggle = find.byKey(keys.routeDetail.fullscreenColorBy);
    for (final String label in <String>['Parcours', 'Météo', 'Difficulté']) {
      expect(
        find.descendant(of: toggle, matching: find.text(label)),
        findsOneWidget,
        reason: label,
      );
    }
    expect(
      tester
          .widget<RouteColorModeSwitch>(
            find.descendant(
              of: toggle,
              matching: find.byType(RouteColorModeSwitch),
            ),
          )
          .value,
      RouteColorBy.difficulty,
    );

    // L'échantillon et la pastille suivent le trait : la rampe de la pente.
    await tester.tap(find.byKey(PdlMapLegend.buttonKey));
    await tester.pumpAndSettle();
    PdlColorTrack sample(String slug) => tester.widget<PdlColorTrack>(
      find.descendant(
        of: find.byKey(keys.routeDetail.traceListItem(slug)),
        matching: find.byType(PdlColorTrack),
      ),
    );
    expect(sample('long').ramp, slopeRampColors(MapPalette.light));
    expect(sample('court').ramp, isNull);
    expect(
      tester
          .widget<PdlColorTrack>(
            find.descendant(
              of: find.byKey(keys.ride.groupsMapPill),
              matching: find.byType(PdlColorTrack),
            ),
          )
          .ramp,
      slopeRampColors(MapPalette.light),
    );
  });

  testWidgets('deux parcours : choisir Difficulté la pose et sélectionne mon '
      'groupe ; « Parcours » ramène sur la pente', (WidgetTester tester) async {
    final ProviderContainer container = await pump(
      tester,
      ride: duo,
      leg: fixtureWindLeg(groupId: 'g2'),
      mode: RouteColorBy.grade,
    );
    container.read(selectedRideGroupProvider(key).notifier).state = 'g1';
    await openFullscreen(tester);
    final Finder toggle = find.byKey(keys.routeDetail.fullscreenColorBy);

    await tester.tap(
      find.descendant(
        of: toggle,
        matching: find.byKey(keys.routeDetail.colorByMode('difficulty')),
      ),
    );
    await tester.pumpAndSettle();
    expect(
      container.read(rideMapColorModeProvider(key)),
      RouteColorBy.difficulty,
    );
    expect(container.read(selectedRideGroupProvider(key)), 'g2');

    // Météo depuis Difficulté : le mode change, il ne s'éteint pas.
    await tester.tap(
      find.descendant(
        of: toggle,
        matching: find.byKey(keys.routeDetail.colorByMode('wind')),
      ),
    );
    await tester.pumpAndSettle();
    expect(container.read(rideMapColorModeProvider(key)), RouteColorBy.wind);

    await tester.tap(
      find.descendant(
        of: toggle,
        matching: find.byKey(keys.routeDetail.colorByMode('grade')),
      ),
    );
    await tester.pumpAndSettle();
    expect(container.read(rideMapColorModeProvider(key)), RouteColorBy.grade);
  });

  testWidgets(
    'deux parcours, Météo : la légende du vent sous la liste, et plus '
    'de vent quand le parcours du groupe est masqué',
    (WidgetTester tester) async {
      await pump(
        tester,
        ride: duo,
        leg: fixtureLeg(groupId: 'g2'),
      );
      await openFullscreen(tester);
      await tester.tap(find.byKey(PdlMapLegend.buttonKey));
      await tester.pumpAndSettle();
      expect(find.text('Vent sur le tracé'), findsOneWidget);
      expect(find.byKey(keys.routeDetail.legendWeatherCredit), findsOneWidget);

      // L'échantillon suit le trait : la rampe du vent, ou le bleu neutre.
      PdlColorTrack sample(String slug) => tester.widget<PdlColorTrack>(
        find.descendant(
          of: find.byKey(keys.routeDetail.traceListItem(slug)),
          matching: find.byType(PdlColorTrack),
        ),
      );
      expect(sample('long').ramp, isNotEmpty);
      expect(sample('court').ramp, isNull);
      expect(sample('court').color, MapPalette.light.slopeNeutral);
      // La pastille aussi : l'orange d'un parcours se lirait comme un vent de face.
      final Finder pill = find.byKey(keys.ride.groupsMapPill);
      expect(
        tester
            .widget<PdlColorTrack>(
              find.descendant(of: pill, matching: find.byType(PdlColorTrack)),
            )
            .ramp,
        isNotEmpty,
      );

      await tester.tap(find.byKey(keys.routeDetail.traceListItem('long')));
      await tester.pumpAndSettle();
      expect(map(tester).tracks.map((PdlMapTrack t) => t.id), <String>[
        'court',
      ]);
      expect(find.byKey(keys.routeDetail.traceLegend), findsNothing);
      expect(find.byKey(keys.routeDetail.fullscreenColorBy), findsNothing);
      // Le panneau, lui, reste : c'est par lui qu'on remet le parcours.
      expect(find.byKey(keys.routeDetail.traceList), findsOneWidget);
      expect(sample('court').color, MapPalette.light.multiTrackStroke(0).color);
    },
  );

  testWidgets('plusieurs groupes, inscrite dans l\'un (MOB-152) : le vent sur '
      'le parcours de son groupe, les autres au bleu neutre (MOB-224)', (
    WidgetTester tester,
  ) async {
    await pump(
      tester,
      ride: fixtureRide(
        registered: true,
        registeredGroupId: 'g2',
        groups: <RideGroupDto>[
          fixtureGroup(id: 'g1', routeSlug: 'court'),
          fixtureGroup(
            id: 'g2',
            routeSlug: 'long',
            sortOrder: 1,
            registered: true,
          ),
        ],
      ),
      leg: fixtureLeg(groupId: 'g2'),
    );

    expect(track(tester, 'court').segmentColors, isNull);
    expect(track(tester, 'court').color, MapPalette.light.slopeNeutral);
    expect(track(tester, 'court').dashed, isFalse);
    expect(track(tester, 'long').segmentColors, isNotNull);
    expect(map(tester).markers, hasLength(2));
  });

  testWidgets('plusieurs groupes, inscrite nulle part : une couleur par '
      'groupe, pas de mode « Météo » sur la carte de la sortie', (
    WidgetTester tester,
  ) async {
    await pump(
      tester,
      ride: fixtureRide(
        groups: <RideGroupDto>[
          fixtureGroup(id: 'g1', routeSlug: 'court'),
          fixtureGroup(id: 'g2', routeSlug: 'long', sortOrder: 1),
        ],
      ),
      leg: fixtureLeg(),
    );

    for (final PdlMapTrack t in map(tester).tracks) {
      expect(t.segmentColors, isNull);
    }
  });

  for (final String status in <String>['NOT_YET_AVAILABLE', 'OUT_OF_RANGE']) {
    testWidgets('sortie solo, $status : pas de Météo, la pente', (
      WidgetTester tester,
    ) async {
      await pump(
        tester,
        ride: solo,
        leg: fixtureLeg(status: status),
      );

      expect(
        track(tester, 'court').segmentColors,
        everyElement(MapPalette.light.slopeColor(0)),
      );
    });
  }
}
