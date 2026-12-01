import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/features/auth/data/auth_repository.dart';
import 'package:pedalons/features/auth/data/secure_storage.dart';
import 'package:pedalons/features/auth/domain/auth_state.dart';
import 'package:pedalons/features/auth/providers/auth_provider.dart';
import 'package:pedalons/features/changes/change_stream_provider.dart';
import 'package:pedalons/features/changes/sse_parser.dart';
import 'package:pedalons/features/rides/data/ride_repository.dart';
import 'package:pedalons/features/rides/providers/ride_detail_provider.dart';
import 'package:pedalons/features/rides/providers/ride_weather_provider.dart';

import '../rides/ride_fixtures.dart';

/// Le cycle de vie du canal de changements (ledger `MOB-210`), sur un flux
/// simulé : un événement invalide, la fin du flux rouvre, `paused` ferme,
/// `resumed` rouvre et invalide, la déconnexion ferme.
class _NoAuth implements AuthRepository {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _NoStorage implements SecureTokenStorage {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Auth extends AuthNotifier {
  _Auth(Ref ref, {required bool signedIn})
    : super(_NoAuth(), _NoStorage(), ref) {
    if (signedIn) {
      state = const AuthState(
        isInitialized: true,
        accessToken: 'token',
        user: UserDto(
          plannerQuota: PlannerQuotaDto(used: 0, resetsOn: '2026-12-01'),
          id: 'u1',
          email: 'moi@example.org',
          displayName: 'Membre 1',
          contactableByMembers: true,
          emailVerified: true,
        ),
      );
    }
  }

  void signOut() => state = const AuthState(isInitialized: true);
}

class _CountingRides implements RideRepository {
  int detailCalls = 0;

  @override
  Future<RideDto> getRide(String teamSlug, String rideSlug) async {
    detailCalls++;
    return fixtureRide();
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  const RideKey key = RideKey(teamSlug: 'n-peloton', rideSlug: 'np-665');

  late List<StreamController<SseEvent>> streams;
  late _CountingRides rides;
  late ProviderContainer container;
  late _Auth auth;

  Future<void> settle() async {
    for (int i = 0; i < 5; i++) {
      await Future<void>.delayed(Duration.zero);
    }
  }

  Future<void> boot({bool signedIn = true}) async {
    streams = <StreamController<SseEvent>>[];
    rides = _CountingRides();
    container = ProviderContainer(
      overrides: [
        authProvider.overrideWith(
          (Ref ref) => auth = _Auth(ref, signedIn: signedIn),
        ),
        rideRepositoryProvider.overrideWithValue(rides),
        changeBatchWindowProvider.overrideWithValue(Duration.zero),
        changeStreamOpenerProvider.overrideWithValue((CancelToken _) async {
          final StreamController<SseEvent> c = StreamController<SseEvent>();
          streams.add(c);
          return c.stream;
        }),
      ],
    );
    addTearDown(container.dispose);
    // Un écran garde le détail de la sortie ouvert.
    container.listen(rideDetailProvider(key), (_, _) {}, fireImmediately: true);
    await settle();
    container.read(changeStreamProvider);
    await settle();
  }

  test(
    'connectée et au premier plan : ouvre, sans relire à la première connexion',
    () async {
      await boot();
      expect(streams, hasLength(1));
      expect(rides.detailCalls, 1, reason: 'rien n\'a pu être manqué');
    },
  );

  test('une reconnexion après une coupure relit', () async {
    await boot();
    await streams.single.close();
    await Future<void>.delayed(const Duration(milliseconds: 1200));
    expect(streams, hasLength(2));
    expect(rides.detailCalls, 2);
  });

  test('pas de personne connectée : rien ne s\'ouvre', () async {
    await boot(signedIn: false);
    expect(streams, isEmpty);
  });

  test('un change invalide le détail nommé', () async {
    await boot();
    final int before = rides.detailCalls;
    streams.single.add(
      const SseEvent(
        event: 'change',
        data: '{"type":"RIDE","team":"n-peloton","slug":"np-665","id":"1","natures":["EDITED"]}',
      ),
    );
    await settle();
    expect(rides.detailCalls, before + 1);
  });

  test('un change d\'une autre sortie ne relit pas celle-ci', () async {
    await boot();
    final int before = rides.detailCalls;
    streams.single.add(
      const SseEvent(
        event: 'change',
        data: '{"type":"RIDE","team":"n-peloton","slug":"np-1","id":"1","natures":["WEATHER"]}',
      ),
    );
    await settle();
    expect(rides.detailCalls, before);
  });

  test('un resync relit tout', () async {
    await boot();
    final int before = rides.detailCalls;
    streams.single.add(const SseEvent(event: 'resync', data: '{}'));
    await settle();
    expect(rides.detailCalls, before + 1);
  });

  test('paused ferme, resumed rouvre et invalide', () async {
    await boot();
    final WidgetsBinding binding = WidgetsBinding.instance;
    final int before = rides.detailCalls;

    binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
    binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
    binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
    await settle();
    expect(streams.single.hasListener, isFalse);
    expect(container.read(changeStreamProvider).running, isFalse);

    binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
    binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
    binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await settle();
    expect(streams, hasLength(2));
    expect(streams.last.hasListener, isTrue);
    expect(rides.detailCalls, before + 1);
  });

  test('la déconnexion de la personne ferme le flux', () async {
    await boot();
    auth.signOut();
    await settle();
    expect(streams.single.hasListener, isFalse);
    expect(container.read(changeStreamProvider).running, isFalse);
  });

  test('la fin du flux rouvre (après un délai)', () async {
    await boot();
    await streams.single.close();
    await Future<void>.delayed(const Duration(milliseconds: 1200));
    expect(streams, hasLength(2));
  });

  test('l\'événement WEATHER ne touche que la météo', () async {
    await boot();
    container.listen(
      rideWeatherProvider(key),
      (_, _) {},
      fireImmediately: true,
    );
    final int before = rides.detailCalls;
    streams.single.add(
      const SseEvent(
        event: 'change',
        data: '{"type":"RIDE","team":"n-peloton","slug":"np-665","id":"1","natures":["WEATHER"]}',
      ),
    );
    await settle();
    expect(rides.detailCalls, before);
  });

  test(
    'un parcours dont le tracé change relit le détail d\'une sortie affichée',
    () async {
      await boot();
      final int before = rides.detailCalls;
      streams.single.add(
        const SseEvent(
          event: 'change',
          data: '{"type":"ROUTE","team":"n-peloton","slug":"col","id":"9","natures":["TRACK"]}',
        ),
      );
      await settle();
      expect(rides.detailCalls, before + 1);
    },
  );
}
