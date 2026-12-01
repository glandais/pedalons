import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/features/rides/data/ride_repository.dart';
import 'package:pedalons/features/rides/providers/ride_detail_provider.dart';
import 'package:pedalons/features/rides/providers/ride_weather_provider.dart';
import 'package:pedalons/features/rides/providers/weather_rearrival.dart';
import 'package:pedalons/features/trips/data/trip_repository.dart';
import 'package:pedalons/features/trips/providers/trip_detail_provider.dart';
import 'package:pedalons/features/trips/providers/trip_weather_provider.dart';

import 'ride_fixtures.dart';

/// docs/LEDGER_*.md MOB-208 : la météo d'une sortie ou d'un voyage se relit
/// seule toutes les 15 s tant qu'elle est `UNAVAILABLE`, 12 fois au plus
/// (3 min), puis s'arrête ; aucun autre statut ne relit.
class _Rides implements RideRepository {
  _Rides(this.next);

  RideWeatherDto Function(int call) next;
  int calls = 0;

  /// Si posée, la lecture attend ce `Completer` avant de répondre.
  Completer<void>? gate;

  @override
  Future<RideWeatherDto> getRideWeather(
    String teamSlug,
    String rideSlug,
  ) async {
    final int n = ++calls;
    await gate?.future;
    return next(n);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Trips implements TripRepository {
  _Trips(this.next);

  TripWeatherDto Function(int call) next;
  int calls = 0;

  @override
  Future<TripWeatherDto> getTripWeather(
    String teamSlug,
    String tripSlug,
  ) async => next(++calls);

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

const WeatherAttributionDto _credit = WeatherAttributionDto(
  name: 'Open-Meteo.com',
  url: 'https://open-meteo.com/',
);

TripWeatherDto _trip(String status, {String legStatus = 'OK'}) =>
    TripWeatherDto(
      status: status,
      attribution: _credit,
      stages: <TripStageWeatherDto>[
        TripStageWeatherDto(
          departure: DepartureWeatherDto(status: status),
          stageId: 's1',
          leg: fixtureLeg(groupId: null, status: legStatus),
        ),
      ],
    );

const RideKey _ride = RideKey(teamSlug: 't', rideSlug: 'r');
const TripKey _tripKey = TripKey(teamSlug: 't', tripSlug: 'v');

void main() {
  Future<void> elapse(WidgetTester tester, Duration d) async {
    for (int s = 0; s < d.inSeconds; s++) {
      await tester.pump(const Duration(seconds: 1));
    }
  }

  ProviderContainer rideContainer(_Rides repo) {
    final ProviderContainer c = ProviderContainer(
      overrides: [rideRepositoryProvider.overrideWithValue(repo)],
    );
    addTearDown(c.dispose);
    c.listen(rideWeatherProvider(_ride), (_, _) {});
    return c;
  }

  testWidgets('sortie : relit toutes les 15 s tant que UNAVAILABLE, puis '
      's\'arrête quand elle arrive', (WidgetTester tester) async {
    final _Rides repo = _Rides(
      (int n) => fixtureWeather(status: n < 4 ? 'UNAVAILABLE' : 'OK'),
    );
    rideContainer(repo);
    await tester.pump();
    expect(repo.calls, 1);
    await elapse(tester, const Duration(seconds: 14));
    expect(repo.calls, 1);
    await elapse(tester, const Duration(seconds: 2));
    expect(repo.calls, 2);
    await elapse(tester, const Duration(seconds: 30));
    expect(repo.calls, 4);
    await elapse(tester, const Duration(minutes: 2));
    expect(repo.calls, 4);
  });

  testWidgets('sortie : renonce après 3 min', (WidgetTester tester) async {
    final _Rides repo = _Rides((_) => fixtureWeather(status: 'UNAVAILABLE'));
    rideContainer(repo);
    await tester.pump();
    await elapse(tester, const Duration(minutes: 10));
    expect(repo.calls, 1 + kWeatherRereadMax);
    expect(kWeatherRereadMax, 12);
  });

  // docs/LEDGER_*.md MOB-209 : la fenêtre de 3 min repart.
  testWidgets('sortie : une météo arrivée remet la fenêtre à zéro', (
    WidgetTester tester,
  ) async {
    String status = 'UNAVAILABLE';
    final _Rides repo = _Rides((_) => fixtureWeather(status: status));
    final ProviderContainer c = rideContainer(repo);
    await tester.pump();
    await elapse(tester, const Duration(minutes: 2, seconds: 50));
    expect(repo.calls, 12);
    status = 'OK';
    await elapse(tester, const Duration(seconds: 15));
    expect(repo.calls, 13);
    // De nouveau en attente (un tirer-pour-rafraîchir après un changement de
    // parcours) : 12 relectures de plus, pas une.
    status = 'UNAVAILABLE';
    c.invalidate(rideWeatherProvider(_ride));
    await tester.pump();
    await elapse(tester, const Duration(minutes: 10));
    expect(repo.calls, 14 + kWeatherRereadMax);
  });

  testWidgets('sortie : invalider la fenêtre, comme notifyRideChanged, '
      'rouvre les relectures épuisées', (WidgetTester tester) async {
    final _Rides repo = _Rides((_) => fixtureWeather(status: 'UNAVAILABLE'));
    final ProviderContainer c = rideContainer(repo);
    await tester.pump();
    await elapse(tester, const Duration(minutes: 10));
    expect(repo.calls, 1 + kWeatherRereadMax);
    c.invalidate(rideWeatherProvider(_ride));
    c.invalidate(weatherRereadWindowProvider(rideWeatherWindowKey(_ride)));
    await tester.pump();
    await elapse(tester, const Duration(minutes: 10));
    expect(repo.calls, 2 + 2 * kWeatherRereadMax);
  });

  test(
    'un départ UNAVAILABLE sous un statut STALE relit, hors horizon non',
    () {
      expect(
        weatherStillArriving('STALE', <String>['OK', 'UNAVAILABLE']),
        isTrue,
      );
      expect(
        weatherStillArriving('OUT_OF_RANGE', <String>['UNAVAILABLE']),
        isFalse,
      );
      expect(weatherStillArriving('STALE', <String>['OK', 'STALE']), isFalse);
    },
  );

  testWidgets('sortie : un groupe UNAVAILABLE relit, un statut global '
      'hors horizon non', (WidgetTester tester) async {
    final _Rides repo = _Rides(
      (int n) => fixtureWeather(
        status: 'OK',
        legs: <WeatherLegDto>[fixtureLeg(status: n < 2 ? 'UNAVAILABLE' : 'OK')],
      ),
    );
    rideContainer(repo);
    await tester.pump();
    await elapse(tester, const Duration(minutes: 1));
    expect(repo.calls, 2);
  });

  for (final String status in <String>[
    'OK',
    'STALE',
    'OUT_OF_RANGE',
    'NOT_YET_AVAILABLE',
    'NO_LOCATION',
  ]) {
    testWidgets('sortie : ne relit pas sur $status', (
      WidgetTester tester,
    ) async {
      final _Rides repo = _Rides((_) => fixtureWeather(status: status));
      rideContainer(repo);
      await tester.pump();
      await elapse(tester, const Duration(minutes: 1));
      expect(repo.calls, 1);
    });
  }

  testWidgets('sortie : un statut hors horizon ignore le statut d\'un '
      'groupe', (WidgetTester tester) async {
    final _Rides repo = _Rides(
      (_) => fixtureWeather(
        status: 'OUT_OF_RANGE',
        legs: <WeatherLegDto>[fixtureLeg(status: 'UNAVAILABLE')],
      ),
    );
    rideContainer(repo);
    await tester.pump();
    await elapse(tester, const Duration(minutes: 1));
    expect(repo.calls, 1);
  });

  testWidgets('sortie : le minuteur s\'arrête avec l\'écran', (
    WidgetTester tester,
  ) async {
    final _Rides repo = _Rides((_) => fixtureWeather(status: 'UNAVAILABLE'));
    final ProviderContainer c = ProviderContainer(
      overrides: [rideRepositoryProvider.overrideWithValue(repo)],
    );
    final ProviderSubscription<AsyncValue<RideWeatherDto>> sub = c.listen(
      rideWeatherProvider(_ride),
      (_, _) {},
    );
    await tester.pump();
    sub.close();
    await elapse(tester, const Duration(minutes: 1));
    expect(repo.calls, 1);
    c.dispose();
  });

  testWidgets('sortie : une réponse UNAVAILABLE qui arrive après la fin de '
      'l\'écran n\'arme aucun minuteur', (WidgetTester tester) async {
    final _Rides repo = _Rides((_) => fixtureWeather(status: 'UNAVAILABLE'))
      ..gate = Completer<void>();
    final ProviderContainer c = ProviderContainer(
      overrides: [rideRepositoryProvider.overrideWithValue(repo)],
    );
    final ProviderSubscription<AsyncValue<RideWeatherDto>> sub = c.listen(
      rideWeatherProvider(_ride),
      (_, _) {},
    );
    await tester.pump();
    expect(repo.calls, 1);
    sub.close();
    await tester.pump();
    repo.gate!.complete();
    await tester.pump();
    await elapse(tester, const Duration(minutes: 1));
    expect(repo.calls, 1);
    expect(tester.takeException(), isNull);
    c.dispose();
  });

  testWidgets('sortie : une réponse UNAVAILABLE d\'une lecture remplacée '
      'par « Réessayer » n\'arme pas de minuteur', (WidgetTester tester) async {
    final _Rides repo = _Rides((_) => fixtureWeather(status: 'UNAVAILABLE'))
      ..gate = Completer<void>();
    final ProviderContainer c = ProviderContainer(
      overrides: [rideRepositoryProvider.overrideWithValue(repo)],
    );
    addTearDown(c.dispose);
    c.listen(rideWeatherProvider(_ride), (_, _) {});
    await tester.pump();
    c.invalidate(rideWeatherProvider(_ride));
    await tester.pump(const Duration(seconds: 1));
    expect(repo.calls, 2);
    repo.gate!.complete();
    await tester.pump();
    await elapse(tester, const Duration(seconds: 16));
    // Une seule relecture programmée (celle de la lecture vivante).
    expect(repo.calls, 3);
    expect(tester.takeException(), isNull);
  });

  testWidgets('voyage : relit tant qu\'une étape ou le voyage est '
      'UNAVAILABLE, puis s\'arrête', (WidgetTester tester) async {
    final _Trips repo = _Trips(
      (int n) => n < 3 ? _trip('UNAVAILABLE') : _trip('OK'),
    );
    final ProviderContainer c = ProviderContainer(
      overrides: [tripRepositoryProvider.overrideWithValue(repo)],
    );
    addTearDown(c.dispose);
    c.listen(tripWeatherProvider(_tripKey), (_, _) {});
    await tester.pump();
    await elapse(tester, const Duration(minutes: 2));
    expect(repo.calls, 3);

    final _Trips legs = _Trips(
      (int n) => _trip('OK', legStatus: n < 2 ? 'UNAVAILABLE' : 'OK'),
    );
    final ProviderContainer c2 = ProviderContainer(
      overrides: [tripRepositoryProvider.overrideWithValue(legs)],
    );
    addTearDown(c2.dispose);
    c2.listen(tripWeatherProvider(_tripKey), (_, _) {});
    await tester.pump();
    await elapse(tester, const Duration(minutes: 1));
    expect(legs.calls, 2);
  });

  for (final String status in <String>[
    'OK',
    'STALE',
    'OUT_OF_RANGE',
    'NOT_YET_AVAILABLE',
    'NO_LOCATION',
  ]) {
    testWidgets('voyage : ne relit pas sur $status', (
      WidgetTester tester,
    ) async {
      final _Trips repo = _Trips((_) => _trip(status));
      final ProviderContainer c = ProviderContainer(
        overrides: [tripRepositoryProvider.overrideWithValue(repo)],
      );
      addTearDown(c.dispose);
      c.listen(tripWeatherProvider(_tripKey), (_, _) {});
      await tester.pump();
      await elapse(tester, const Duration(minutes: 1));
      expect(repo.calls, 1);
    });
  }

  testWidgets('voyage : renonce après 3 min', (WidgetTester tester) async {
    final _Trips repo = _Trips((_) => _trip('UNAVAILABLE'));
    final ProviderContainer c = ProviderContainer(
      overrides: [tripRepositoryProvider.overrideWithValue(repo)],
    );
    addTearDown(c.dispose);
    c.listen(tripWeatherProvider(_tripKey), (_, _) {});
    await tester.pump();
    await elapse(tester, const Duration(minutes: 10));
    expect(repo.calls, 1 + kWeatherRereadMax);
  });
}
