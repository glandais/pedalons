import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/pdl/elevation/elevation_samples.dart';
import 'package:pedalons/core/theme/map_colors.generated.dart';
import 'package:pedalons/features/changes/change_signals.dart';
import 'package:pedalons/features/routes/data/route_repository.dart';
import 'package:pedalons/features/routes/domain/shown_route.dart';
import 'package:pedalons/features/routes/domain/track_key.dart';
import 'package:pedalons/features/routes/providers/route_elevation_provider.dart';
import 'package:pedalons/features/trips/domain/trip_climbs.dart';
import 'package:pedalons/features/trips/providers/trip_detail_provider.dart';
import 'package:pedalons/features/trips/providers/trip_elevation_provider.dart';
import 'package:pedalons/features/trips/providers/trip_route_geometry_provider.dart';
import 'package:pedalons/features/trips/providers/trip_tracks_provider.dart';

import '../routes/route_fixtures.dart';
import 'trip_fixtures.dart';

/// `MOB-261`, lot 1 — la géométrie d'une étape se lit par [TripRouteKey], dans
/// les tracés de son voyage : **toutes** les étapes y sont, sans plafond.
///
/// Ce qui se vérifie : un slug du voyage ne coûte aucun appel de plus, même la
/// 13e étape ; le canal de changements relit une géométrie ; un échec se
/// reprend par « Réessayer » ; et `shownRouteProvider` ne fait jamais de
/// `getRouteDetail`.
class _Repository implements RouteRepository {
  /// Les slugs **absents** de la réponse, comme le lot le fait pour un slug
  /// inconnu ou illisible. Modifiable, pour qu'un « Réessayer » réussisse.
  final Set<String> failFor = <String>{};

  /// Un élément par appel `getRoutesBulk`, avec les slugs demandés.
  final List<List<String>> bulkCalls = <List<String>>[];

  int detailCalls = 0;

  @override
  Future<RoutesBulkResponse> getRoutesBulk(
    String teamSlug,
    List<String> slugs, {
    bool geometry = true,
  }) async {
    bulkCalls.add(slugs);
    final List<int> indexes = <int>[
      for (final String slug in slugs) int.parse(slug.split('-').last),
    ];
    return RoutesBulkResponse(
      routes: <RouteDetailDto>[
        for (final String slug in slugs)
          if (!failFor.contains(slug)) _route(slug),
      ],
      // Une emprise par appel, qui s'étend avec l'indice des étapes : celle de la
      // dernière étape élargit le cadrage.
      extent: indexes.isEmpty
          ? null
          : BoundsDto(
              minLon: 6,
              minLat: 45,
              maxLon: 6 + indexes.reduce((int a, int b) => a > b ? a : b) / 10,
              maxLat: 46,
            ),
    );
  }

  @override
  Future<RouteDetailDto> getRouteDetail(String teamSlug, String slug) {
    detailCalls++;
    throw StateError('getRouteDetail inattendu pour $slug');
  }

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      throw UnimplementedError('${invocation.memberName} inattendu');
}

/// Un parcours de quatre sommets montant de 100 à 130 m, avec une montée.
RouteDetailDto _route(String slug) => fixtureRouteDetail(
  slug: slug,
  name: slug,
  tracks: <TrackDto>[
    TrackDto(
      line: GeoJsonLineString(
        type: GeoJsonLineStringTypeType.lineString,
        coordinates: <List<double>>[
          for (int i = 0; i < 4; i++)
            <double>[6.0 + i * 0.01, 45.0, 100 + i * 10, 3000.0 * i],
        ],
      ),
      climbs: const <ClimbDto>[
        ClimbDto(
          startDistance: 0,
          endDistance: 9000,
          elevationGain: 30,
          averageGradient: 3,
          maxGradient: 4,
          parts: <ClimbPartDto>[],
        ),
      ],
    ),
  ],
);

TripDto _trip(int count) => fixtureTrip(
  stages: <TripStageDto>[
    for (int i = 1; i <= count; i++)
      fixtureStage(
        index: i,
        stageCount: count,
        route: fixtureStageRoute(slug: 'etape-$i', name: 'Étape $i'),
      ),
  ],
);

const TripKey _key = TripKey(teamSlug: 'n-peloton', tripSlug: 'gtmc-bromance');

TripRouteKey _stage(int n) => TripRouteKey(
  teamSlug: _key.teamSlug,
  tripSlug: _key.tripSlug,
  routeSlug: 'etape-$n',
);

Future<void> _settle() =>
    Future<void>.delayed(const Duration(milliseconds: 20));

void main() {
  late _Repository repo;

  /// Un conteneur dont le voyage a [count] étapes, avec [tripTracksProvider]
  /// et [tripElevationProvider] tenus en vie ; les tracés ont fini de charger.
  Future<ProviderContainer> boot(int count) async {
    repo = _Repository();
    final ProviderContainer container = ProviderContainer(
      overrides: [
        routeRepositoryProvider.overrideWithValue(repo),
        tripDetailProvider(_key).overrideWith((Ref ref) async => _trip(count)),
      ],
    );
    addTearDown(container.dispose);
    container.listen(tripTracksProvider(_key), (_, _) {});
    container.listen(tripElevationProvider(_key), (_, _) {});
    await container.read(tripDetailProvider(_key).future);
    await _settle();
    return container;
  }

  /// Écoute [provider] pour le garder en vie, et rend sa valeur courante.
  T watch<T>(ProviderContainer container, ProviderListenable<T> provider) {
    final ProviderSubscription<T> sub = container.listen(
      provider,
      (_, _) {},
      fireImmediately: true,
    );
    addTearDown(sub.close);
    return sub.read();
  }

  test('un slug du voyage se lit sans appel de plus', () async {
    final ProviderContainer container = await boot(3);
    expect(repo.bulkCalls, hasLength(1));

    final AsyncValue<RouteDetailDto> geometry = watch(
      container,
      tripRouteGeometryProvider(_stage(2)),
    );
    expect(geometry.value?.slug, 'etape-2');
    expect(
      identical(
        geometry.value,
        container.read(tripTracksProvider(_key)).geometries['etape-2'],
      ),
      isTrue,
      reason: 'le DTO du voyage, pas une copie',
    );
    await _settle();
    expect(repo.bulkCalls, hasLength(1));
  });

  test('la 13e étape se lit comme les autres, sans appel de plus', () async {
    final ProviderContainer container = await boot(14);
    expect(repo.bulkCalls.single, hasLength(14));

    final TripTracksState state = container.read(tripTracksProvider(_key));
    expect(state.total, 14);
    expect(state.isLoading, isFalse);
    expect(state.geometries, hasLength(14));
    expect(
      watch(container, tripRouteGeometryProvider(_stage(13))).value?.slug,
      'etape-13',
    );
    expect(
      tripClimbSummary(_trip(14).orderedStages, state.geometries).climbs,
      14,
    );
    expect(
      container.read(tripElevationProvider(_key)).value!.stages,
      hasLength(14),
    );
    expect(repo.bulkCalls, hasLength(1));
  });

  test('le canal de changements relit une géométrie, sur place', () async {
    final ProviderContainer container = await boot(14);
    final RouteDetailDto first = container
        .read(tripTracksProvider(_key))
        .geometries['etape-13']!;

    container.read(routeRevisionProvider.notifier).state = (
      n: 1,
      slug: 'etape-13',
    );
    await _settle();

    expect(repo.bulkCalls, hasLength(2));
    expect(repo.bulkCalls.last, <String>['etape-13']);
    final TripTracksState state = container.read(tripTracksProvider(_key));
    expect(identical(state.geometries['etape-13'], first), isFalse);
    expect(state.geometries, hasLength(14));

    container.read(routeRevisionProvider.notifier).state = (n: 2, slug: null);
    await _settle();
    expect(repo.bulkCalls, hasLength(3));
    expect(repo.bulkCalls.last, hasLength(14));
  });

  test('un échec se dit, puis « Réessayer » le reprend', () async {
    repo = _Repository()..failFor.add('etape-13');
    final ProviderContainer container = ProviderContainer(
      overrides: [
        routeRepositoryProvider.overrideWithValue(repo),
        tripDetailProvider(_key).overrideWith((Ref ref) async => _trip(14)),
      ],
    );
    addTearDown(container.dispose);
    container.listen(tripTracksProvider(_key), (_, _) {});
    await container.read(tripDetailProvider(_key).future);
    await _settle();

    final AsyncValue<RouteDetailDto> failed = watch(
      container,
      tripRouteGeometryProvider(_stage(13)),
    );
    expect(failed.hasError, isTrue);
    expect(failed.error, isA<TripRouteGeometryUnavailable>());
    expect(container.read(tripTracksProvider(_key)).failed, <String>{
      'etape-13',
    });
    expect(container.read(shownRouteProvider(_stage(13))).hasError, isTrue);

    repo.failFor.clear();
    container.read(tripTracksProvider(_key).notifier).retryFailed();
    await _settle();
    expect(repo.bulkCalls.last, <String>['etape-13']);
    final TripTracksState state = container.read(tripTracksProvider(_key));
    expect(state.failed, isEmpty);
    expect(state.geometries, hasLength(14));
    expect(
      container.read(tripRouteGeometryProvider(_stage(13))).value?.slug,
      'etape-13',
    );
  });

  testWidgets('« Réessayer » d\'un profil d\'étape passe par le voyage', (
    WidgetTester tester,
  ) async {
    repo = _Repository()..failFor.add('etape-2');
    final ProviderContainer container = ProviderContainer(
      overrides: [
        routeRepositoryProvider.overrideWithValue(repo),
        tripDetailProvider(_key).overrideWith((Ref ref) async => _trip(3)),
      ],
    );
    addTearDown(container.dispose);
    late WidgetRef widgetRef;
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: Consumer(
          builder: (BuildContext context, WidgetRef ref, Widget? child) {
            widgetRef = ref;
            ref.watch(shownRouteProvider(_stage(2)));
            return const SizedBox();
          },
        ),
      ),
    );
    await tester.pump();
    await tester.pump();
    expect(container.read(shownRouteProvider(_stage(2))).hasError, isTrue);
    expect(repo.bulkCalls, hasLength(1));

    repo.failFor.clear();
    invalidateShownRoute(widgetRef, _stage(2));
    await tester.pump();
    await tester.pump();

    expect(repo.bulkCalls.last, <String>['etape-2']);
    expect(
      container.read(shownRouteProvider(_stage(2))).value?.name,
      'etape-2',
    );
    expect(repo.detailCalls, 0);
  });

  test('shownRouteProvider(TripRouteKey) ne fait aucun getRouteDetail, '
      'profil et barres compris', () async {
    final ProviderContainer container = await boot(14);

    for (final int n in <int>[2, 13]) {
      final AsyncValue<ShownRoute> shown = watch(
        container,
        shownRouteProvider(_stage(n)),
      );
      expect(shown.value?.name, 'etape-$n');
      expect(
        identical(
          shown.value,
          container
              .read(tripTracksProvider(_key))
              .geometries['etape-$n']!
              .shown,
        ),
        isTrue,
        reason: 'le même ShownRoute que la carte du voyage',
      );
      final AsyncValue<ElevationSamples?> samples = watch(
        container,
        routeElevationSamplesProvider(_stage(n)),
      );
      expect(samples.value, isNotNull);
      expect(
        watch(
          container,
          routeGradeBarsProvider((key: _stage(n), tone: MapTone.light)),
        ).value,
        isNotNull,
      );
    }
    expect(repo.detailCalls, 0);
    expect(repo.bulkCalls, hasLength(1));
  });
}
