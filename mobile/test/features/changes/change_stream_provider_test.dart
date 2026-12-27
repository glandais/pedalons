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
import 'package:pedalons/features/changes/change_signals.dart';
import 'package:pedalons/features/changes/change_stream_provider.dart';
import 'package:pedalons/features/changes/sse_parser.dart';
import 'package:pedalons/features/messaging/providers/messaging_signals.dart';
import 'package:pedalons/features/notifications/data/notifications_repository.dart';
import 'package:pedalons/features/notifications/providers/notifications_provider.dart';
import 'package:pedalons/features/rides/data/ride_repository.dart';
import 'package:pedalons/features/rides/providers/ride_detail_provider.dart';
import 'package:pedalons/features/rides/providers/ride_weather_provider.dart';
import 'package:pedalons/features/teams/data/team_repository.dart';
import 'package:pedalons/features/teams/providers/team_providers.dart';

import '../rides/ride_fixtures.dart';
import '../teams/team_fixtures.dart';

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

  void switchAccount() =>
      state = state.copyWith(user: state.user!.copyWith(id: 'u2'));

  void renameAccount() =>
      state = state.copyWith(user: state.user!.copyWith(displayName: 'Léa'));

  void signIn() => state = const AuthState(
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

class _CountingTeams implements TeamRepository {
  int teamCalls = 0;
  int myTeamsCalls = 0;

  @override
  Future<TeamDetailDto> getTeam(String slug) async {
    teamCalls++;
    return fixtureTeam(slug: slug);
  }

  @override
  Future<List<TeamDetailDto>> getMyTeams() async {
    myTeamsCalls++;
    return const <TeamDetailDto>[];
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _CountingNotifications implements NotificationsRepository {
  int calls = 0;

  @override
  Future<int> unreadCount() async => ++calls;

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  const RideKey key = RideKey(teamSlug: 'n-peloton', rideSlug: 'np-665');

  late List<StreamController<SseEvent>> streams;
  late _CountingRides rides;
  late _CountingTeams teams;
  late ProviderContainer container;
  late _Auth auth;
  late DateTime clock;

  Future<void> settle() async {
    for (int i = 0; i < 5; i++) {
      await Future<void>.delayed(Duration.zero);
    }
  }

  Future<void> boot({
    bool signedIn = true,
    Duration batch = Duration.zero,
  }) async {
    streams = <StreamController<SseEvent>>[];
    rides = _CountingRides();
    teams = _CountingTeams();
    clock = DateTime(2026, 12, 9, 10);
    container = ProviderContainer(
      overrides: [
        authProvider.overrideWith(
          (Ref ref) => auth = _Auth(ref, signedIn: signedIn),
        ),
        rideRepositoryProvider.overrideWithValue(rides),
        teamRepositoryProvider.overrideWithValue(teams),
        changeBatchWindowProvider.overrideWithValue(batch),
        changeStreamClockProvider.overrideWithValue(() => clock),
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
    streams.single.addError(StateError('coupé'));
    await Future<void>.delayed(const Duration(milliseconds: 1200));
    expect(streams, hasLength(2));
    expect(rides.detailCalls, 2);
  });

  test('pas de personne connectée : rien ne s\'ouvre', () async {
    await boot(signedIn: false);
    expect(streams, isEmpty);
  });

  test('une connexion après un lancement hors session ouvre le flux, sans '
      'tout relire (MOB-240)', () async {
    await boot(signedIn: false);
    final int before = rides.detailCalls;
    auth.signIn();
    await settle();
    expect(streams, hasLength(1));
    expect(rides.detailCalls, before);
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

  // Les conversations (ledger `MSG-2`) : lesquelles, et jusqu'où.
  test(
    'les messages d\'une rafale font un seul signal, au plus loin',
    () async {
      await boot(batch: const Duration(milliseconds: 20));
      expect(container.read(changeStreamLiveProvider), isTrue);
      final int before = container.read(messageSignalProvider).n;
      for (final String data in <String>[
        '{"conversationId":"c1","rev":4}',
        '{"conversationId":"c1","rev":3}',
        '{"conversationId":"c2"}',
      ]) {
        streams.single.add(SseEvent(event: 'message', data: data));
      }
      await Future<void>.delayed(const Duration(milliseconds: 60));
      expect(container.read(messageSignalProvider).n, before + 1);
      expect(container.read(messageSignalProvider).revs, <String, int>{
        'c1': 4,
        'c2': 0,
      });
      expect(rides.detailCalls, 1, reason: 'rien d\'autre ne se relit');
    },
  );

  test('coupé puis rouvert, ou illisible : toutes les conversations se '
      'relisent', () async {
    await boot();
    streams.single.add(const SseEvent(event: 'message', data: 'pas du json'));
    await settle();
    expect(container.read(messageSignalProvider).revs, isNull);
    final int before = container.read(messageSignalProvider).n;
    streams.single.addError(StateError('coupé'));
    await settle();
    expect(container.read(changeStreamLiveProvider), isFalse);
    await Future<void>.delayed(const Duration(milliseconds: 1200));
    expect(container.read(changeStreamLiveProvider), isTrue);
    expect(container.read(messageSignalProvider).n, before + 1);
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

    // Au bout d'une minute en arrière-plan, des signaux ont pu être perdus.
    clock = clock.add(const Duration(minutes: 1));
    binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
    binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
    binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await settle();
    expect(streams, hasLength(2));
    expect(streams.last.hasListener, isTrue);
    expect(rides.detailCalls, before + 1);
  });

  // Ledger `MOB-257` : un module coupé depuis le site se voit au retour.
  test(
    'le retour au premier plan relit l\'équipe ouverte et « Mes équipes »',
    () async {
      await boot();
      container.listen(teamDetailProvider('n-peloton'), (_, _) {});
      container.listen(myTeamsProvider, (_, _) {});
      await settle();
      expect((teams.teamCalls, teams.myTeamsCalls), (1, 1));

      final WidgetsBinding binding = WidgetsBinding.instance;
      binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
      binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
      binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
      await settle();
      expect((teams.teamCalls, teams.myTeamsCalls), (1, 1));

      clock = clock.add(const Duration(minutes: 1));
      binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
      binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
      binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await settle();
      expect((teams.teamCalls, teams.myTeamsCalls), (2, 2));
    },
  );

  test('un aller-retour, même bref, en arrière-plan relit : l\'app n\'a rien entendu pendant (MOB-237)', () async {
    await boot();
    final WidgetsBinding binding = WidgetsBinding.instance;
    final int before = rides.detailCalls;
    binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
    binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
    await settle();
    clock = clock.add(const Duration(seconds: 3));
    binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
    binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await settle();
    expect(streams, hasLength(2));
    expect(rides.detailCalls, before + 1);
  });

  test('la déconnexion de la personne ferme le flux', () async {
    await boot();
    auth.signOut();
    await settle();
    expect(streams.single.hasListener, isFalse);
    expect(container.read(changeStreamProvider).running, isFalse);
  });

  // Une application demande une nouvelle connexion, avec un autre compte
  // (docs/LEDGER_*.md API-275).
  test('un autre compte sans déconnexion rouvre le flux', () async {
    await boot();
    auth.renameAccount();
    await settle();
    expect(streams, hasLength(1), reason: 'le même compte garde son flux');

    auth.switchAccount();
    await settle();
    expect(streams, hasLength(2));
    expect(streams.first.hasListener, isFalse);
    expect(streams.last.hasListener, isTrue);
  });

  test('un autre compte sans déconnexion relit la pastille', () async {
    final _CountingNotifications notifications = _CountingNotifications();
    final ProviderContainer inbox = ProviderContainer(
      overrides: [
        authProvider.overrideWith(
          (Ref ref) => auth = _Auth(ref, signedIn: true),
        ),
        notificationsRepositoryProvider.overrideWithValue(notifications),
      ],
    );
    addTearDown(inbox.dispose);
    inbox.listen(unreadNotificationCountProvider, (_, _) {});
    await settle();
    expect(inbox.read(unreadNotificationCountProvider), 1);

    auth.switchAccount();
    await settle();
    expect(inbox.read(unreadNotificationCountProvider), 2);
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

  test('une rafale relit chaque liste une fois, et seulement la sienne '
      '(MOB-236, MOB-237)', () async {
    await boot(batch: const Duration(milliseconds: 20));
    int epoch(ChangeList l) => container.read(changesEpochProvider(l));
    for (final String e in <String>[
      '{"type":"ROUTE","team":"n-peloton","slug":"col","id":"2","natures":["TRACK"]}',
      '{"type":"RIDE","team":"n-peloton","slug":"np-1","id":"1","natures":["EDITED"]}',
      '{"type":"RIDE","team":"n-peloton","slug":"np-2","id":"3","natures":["STATUS"]}',
    ]) {
      streams.single.add(SseEvent(event: 'change', data: e));
    }
    await Future<void>.delayed(const Duration(milliseconds: 60));
    await settle();
    expect(epoch(ChangeList.feed), 1);
    expect(epoch(ChangeList.routes), 1);
    expect(epoch(ChangeList.previews), 0);
    expect(container.read(routeRevisionProvider).n, 1);
    expect(container.read(routeRevisionProvider).slug, 'col');
  });
}
