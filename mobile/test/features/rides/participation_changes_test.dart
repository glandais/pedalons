import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/api/pedalons_api_client.dart';
import 'package:pedalons/features/calendar/providers/calendar_month_provider.dart';
import 'package:pedalons/features/feed/providers/publication_feed_provider.dart';
import 'package:pedalons/features/home/providers/next_ride_leave_controller.dart';
import 'package:pedalons/features/home/providers/next_ride_provider.dart';
import 'package:pedalons/features/home/providers/week_events_provider.dart';
import 'package:pedalons/features/rides/data/ride_repository.dart';
import 'package:pedalons/features/rides/providers/participation_changes.dart';
import 'package:pedalons/features/rides/providers/ride_detail_provider.dart';
import 'package:pedalons/features/rides/providers/ride_registration_controller.dart';
import 'package:pedalons/features/trips/data/trip_repository.dart';
import 'package:pedalons/features/trips/providers/trip_detail_provider.dart';
import 'package:pedalons/features/trips/providers/trip_participation_controller.dart';

import '../../support/content_permissions.dart';
import '../trips/trip_fixtures.dart';
import 'ride_fixtures.dart';

/// Une inscription faite dans l'app doit atteindre **toutes** les vues qui
/// dérivent de mes participations — pas seulement le détail de la sortie.
///
/// C'est la régression que traque `next_ride_card_test` côté Patrol : la carte
/// « Ma prochaine sortie » gardait sa première valeur.

/// Le « serveur » : l'état d'inscription, partagé par tous les faux clients.
class _Server {
  RideDto ride = fixtureRide();
  TripDto trip = fixtureTrip();

  bool get rideRegistered => ride.registeredGroupId != null;
}

class _FakeRideRepository implements RideRepository {
  _FakeRideRepository(this._server);
  final _Server _server;

  /// Retient la réponse de `joinGroup` jusqu'à ce que le test la libère.
  Completer<void>? gate;

  /// `switchGroup` aboutit au lieu d'échouer.
  bool allowSwitch = false;

  /// L'erreur que `joinGroup` rend au lieu d'inscrire.
  Object? joinError;

  /// `getRide` appelés : « Ma prochaine sortie » n'en fait aucun
  /// (`docs/LEDGER_*.md API-4`).
  int getRideCalls = 0;

  @override
  Future<RideWeatherDto> getRideWeather(
    String teamSlug,
    String rideSlug,
  ) async => fixtureWeather();

  @override
  Future<RideDto> getRide(String teamSlug, String rideSlug) async {
    getRideCalls++;
    return _server.ride;
  }

  @override
  Future<RideParticipationDto> joinGroup(
    String teamSlug,
    String rideSlug,
    String groupId,
  ) async {
    if (gate != null) await gate!.future;
    if (joinError != null) throw joinError!;
    _server.ride = _twoGroups(registeredIn: groupId);
    return const RideParticipationDto(id: 'p1', userId: 'u0');
  }

  @override
  Future<void> leaveGroup(
    String teamSlug,
    String rideSlug,
    String groupId,
  ) async {
    _server.ride = _twoGroups();
  }

  @override
  Future<RideParticipationDto> switchGroup(
    String teamSlug,
    String rideSlug,
    String groupId,
  ) async {
    // Refusé par défaut : « un échec ne recharge pas les vues dérivées » compte
    // sur cet échec.
    if (!allowSwitch) throw _apiError('GROUP_FULL');
    _server.ride = _twoGroups(registeredIn: groupId);
    return const RideParticipationDto(id: 'p1', userId: 'u0');
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _FakeTripRepository implements TripRepository {
  _FakeTripRepository(this._server);
  final _Server _server;

  @override
  Future<TripDto> getTrip(String teamSlug, String tripSlug) async =>
      _server.trip;

  @override
  Future<TripParticipationDto> joinTrip(
    String teamSlug,
    String tripSlug,
  ) async {
    _server.trip = fixtureTrip(registered: true, participantCount: 4);
    return const TripParticipationDto(id: 'p1', userId: 'u0');
  }

  @override
  Future<void> leaveTrip(String teamSlug, String tripSlug) async {
    _server.trip = fixtureTrip();
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// Le seul appel dont `nextRideProvider` a besoin : la prochaine
/// participation.
class _FakeUsersClient implements UsersClient {
  _FakeUsersClient(this._server);
  final _Server _server;

  int participationCalls = 0;

  @override
  Future<PublicationListResponse> listMyParticipations({
    String? updatedSince,
    int? page = 0,
    int? size = 20,
    String? from,
    Status? status,
    String? to,
    ListViewMode? view,
  }) async {
    participationCalls++;
    return PublicationListResponse(
      publications: <PublicationDto>[
        if (_server.rideRegistered) _asListRow(_server.ride),
      ],
      total: _server.rideRegistered ? 1 : 0,
      page: 0,
      size: size ?? 20,
    );
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// Le fil : la sortie du serveur, lue au départ de l'appel.
class _FakeFeedClient implements PublicationsClient {
  _FakeFeedClient(this._server);
  final _Server _server;

  /// Retient la réponse jusqu'à ce que le test la libère.
  Completer<void>? gate;

  @override
  dynamic noSuchMethod(Invocation invocation) {
    if (invocation.memberName != #listAllPublications) {
      return super.noSuchMethod(invocation);
    }
    final PublicationListResponse page = PublicationListResponse(
      publications: <PublicationDto>[_asListRow(_server.ride)],
      total: 1,
      page: 0,
      size: 20,
    );
    return Future<PublicationListResponse>(() async {
      await gate?.future;
      return page;
    });
  }
}

const PublicationFeedKey _feedKey = (
  teamSlug: null,
  type: null,
  search: null,
  minRole: null,
  tags: null,
  when: null,
  participating: false,
  datedOnly: false,
);

RideDto _twoGroups({String? registeredIn}) => fixtureRide(
  registered: registeredIn != null,
  registeredGroupId: registeredIn,
  groups: <RideGroupDto>[
    fixtureGroup(id: 'g1', name: 'Groupe A', registered: registeredIn == 'g1'),
    fixtureGroup(
      id: 'g2',
      name: 'Groupe B',
      sortOrder: 1,
      registered: registeredIn == 'g2',
    ),
  ],
);

/// Une ligne de `listMyParticipations` : pas de `groups[]`, comme côté
/// serveur, mais le groupe rejoint en entier (`registeredGroup`).
PublicationDtoRide _asListRow(RideDto r) => PublicationDtoRide(
  updatedAt: '2026-01-01T00:00:00Z',
  version: 1,
  permissions: kNoPermissions,
  timezone: r.timezone,
  tags: r.tags,
  team: r.team,
  id: r.id,
  slug: r.slug,
  name: r.name,
  media: r.media,
  dateTime: r.dateTime,
  endDateTime: r.endDateTime,
  status: r.status,
  visibility: r.visibility,
  participantCount: r.participantCount,
  groupCount: r.groupCount,
  groups: const <RideGroupDto>[],
  groupSummaries: r.groupSummaries,
  topParticipants: const <PublicUserDto>[],
  deleted: false,
  registered: r.registered,
  registeredGroupId: r.registeredGroupId,
  registeredGroup: r.groups
      .where((RideGroupDto g) => g.id == r.registeredGroupId)
      .firstOrNull,
  full: r.full,
  finished: r.finished,
);

DioException _apiError(String code, {int status = 409}) => DioException(
  requestOptions: RequestOptions(path: '/'),
  type: DioExceptionType.badResponse,
  response: Response<Map<String, dynamic>>(
    requestOptions: RequestOptions(path: '/'),
    statusCode: status,
    data: <String, dynamic>{'code': code},
  ),
);

void main() {
  const RideKey rideKey = RideKey(teamSlug: 'n-peloton', rideSlug: 'np-665');
  const TripKey tripKey = TripKey(
    teamSlug: 'n-peloton',
    tripSlug: 'gtmc-bromance',
  );
  final CalendarMonthKey monthKey = const CalendarMonthKey(
    year: 2099,
    month: 7,
  );

  late _Server server;
  late _FakeUsersClient users;
  late _FakeRideRepository rides;
  late _FakeFeedClient feedClient;
  late ProviderContainer container;
  late int weekBuilds;
  late int calendarBuilds;

  setUp(() {
    server = _Server()..ride = _twoGroups();
    users = _FakeUsersClient(server);
    rides = _FakeRideRepository(server);
    feedClient = _FakeFeedClient(server);
    weekBuilds = 0;
    calendarBuilds = 0;
    container = ProviderContainer(
      overrides: [
        rideRepositoryProvider.overrideWithValue(rides),
        tripRepositoryProvider.overrideWithValue(_FakeTripRepository(server)),
        usersClientProvider.overrideWithValue(users),
        publicationsClientProvider.overrideWithValue(feedClient),
        accessTokenHolderProvider.overrideWith((ref) => 'token'),
        weekEventsProvider.overrideWith((Ref ref) async {
          weekBuilds++;
          return const <CalendarEventDto>[];
        }),
        calendarMonthProvider.overrideWith((
          Ref ref,
          CalendarMonthKey key,
        ) async {
          calendarBuilds++;
          return CalendarMonth.empty;
        }),
      ],
    );
    addTearDown(container.dispose);
  });

  /// Monte les vues dérivées comme le feraient l'accueil, le profil et le
  /// calendrier, restés ouverts sous l'écran de la sortie.
  Future<void> mountDerivedViews() async {
    container.listen(nextRideProvider, (_, _) {}, fireImmediately: true);
    container.listen(weekEventsProvider, (_, _) {}, fireImmediately: true);
    container.listen(
      calendarMonthProvider(monthKey),
      (_, _) {},
      fireImmediately: true,
    );
    await container.read(nextRideProvider.future);
    await container.read(weekEventsProvider.future);
    await container.read(calendarMonthProvider(monthKey).future);
  }

  Future<RideRegistrationController> openRide() async {
    container.listen(
      rideRegistrationProvider(rideKey),
      (_, _) {},
      fireImmediately: true,
    );
    await container.read(rideDetailProvider(rideKey).future);
    return container.read(rideRegistrationProvider(rideKey).notifier);
  }

  Future<TripParticipationController> openTrip() async {
    container.listen(
      tripParticipationProvider(tripKey),
      (_, _) {},
      fireImmediately: true,
    );
    await container.read(tripDetailProvider(tripKey).future);
    return container.read(tripParticipationProvider(tripKey).notifier);
  }

  test(
    'rejoindre depuis la sortie fait apparaître « Ma prochaine sortie »',
    () async {
      await mountDerivedViews();
      expect(container.read(nextRideProvider).value, isNull);

      await (await openRide()).join('g2');

      final NextRide? next = await container.read(nextRideProvider.future);
      expect(next, isNotNull);
      expect(next!.ride.slug, 'np-665');
      expect(next.group?.name, 'Groupe B');
    },
  );

  test('« Ma prochaine sortie » se dessine depuis la ligne de liste, sans '
      'getRide', () async {
    server.ride = _twoGroups(registeredIn: 'g2');
    await mountDerivedViews();

    final NextRide? next = await container.read(nextRideProvider.future);
    expect(next?.group?.name, 'Groupe B');
    expect(next?.ride.joinedGroup?.id, 'g2');
    expect(rides.getRideCalls, 0);
  });

  test(
    'quitter depuis la carte fait disparaître « Ma prochaine sortie »',
    () async {
      server.ride = _twoGroups(registeredIn: 'g1');
      await mountDerivedViews();
      expect(container.read(nextRideProvider).value?.group?.id, 'g1');

      // La carte de l'accueil quitte sans charger la sortie : la ligne de
      // liste porte le groupe (`docs/LEDGER_*.md API-4`).
      final NextRide next = (await container.read(nextRideProvider.future))!;
      container.listen(
        nextRideLeaveProvider(rideKey),
        (_, _) {},
        fireImmediately: true,
      );
      await container
          .read(nextRideLeaveProvider(rideKey).notifier)
          .leave(next.ride, next.group!);

      expect(rides.getRideCalls, 0);
      expect(await container.read(nextRideProvider.future), isNull);
    },
  );

  test('une inscription recharge « Cette semaine » et le calendrier', () async {
    await mountDerivedViews();
    final int weekBefore = weekBuilds;
    final int calendarBefore = calendarBuilds;

    await (await openRide()).join('g1');
    await container.read(weekEventsProvider.future);
    await container.read(calendarMonthProvider(monthKey).future);

    expect(weekBuilds, weekBefore + 1);
    expect(calendarBuilds, calendarBefore + 1);
  });

  test('un échec ne recharge pas les vues dérivées', () async {
    server.ride = _twoGroups(registeredIn: 'g1');
    await mountDerivedViews();
    final int calls = users.participationCalls;
    final int weekBefore = weekBuilds;

    // Exclusivité : refusée sans appel, rien n'a changé côté serveur.
    await (await openRide()).join('g2');
    await container.read(nextRideProvider.future);

    expect(weekBuilds, weekBefore);
    expect(users.participationCalls, calls);
  });

  test(
    'rejoindre un voyage met aussi à jour l\'accueil et le calendrier',
    () async {
      await mountDerivedViews();
      final int weekBefore = weekBuilds;
      final int calendarBefore = calendarBuilds;

      await (await openTrip()).join();
      await container.read(weekEventsProvider.future);
      await container.read(calendarMonthProvider(monthKey).future);
      expect(weekBuilds, weekBefore + 1);
      expect(calendarBuilds, calendarBefore + 1);
    },
  );

  test('invalider « Ma prochaine sortie » relit la participation — le '
      'pull-to-refresh de l\'accueil n\'en fait pas plus', () async {
    await mountDerivedViews();
    expect(container.read(nextRideProvider).value, isNull);

    // Inscription faite ailleurs (le web), sans passer par l'app.
    server.ride = _twoGroups(registeredIn: 'g1');
    container.invalidate(nextRideProvider);

    expect((await container.read(nextRideProvider.future))?.group?.id, 'g1');
  });

  Map<String, bool> overrides() =>
      container.read(registrationOverridesProvider);

  test('une inscription faite dans l\'app corrige le badge des fils, sans '
      'recharger leur page', () async {
    final RideRegistrationController controller = await openRide();

    await controller.join('g1');
    expect(overrides(), <String, bool>{server.ride.id: true});

    await controller.leave('g1');
    expect(overrides(), <String, bool>{server.ride.id: false});
  });

  test('le groupe rejoint suit rejoindre, changer et quitter, pour que la '
      'carte du fil montre la bonne heure (MOB-289)', () async {
    rides.allowSwitch = true;
    final RideRegistrationController controller = await openRide();
    String? joined() =>
        container.read(joinedGroupOverridesProvider)[server.ride.id]?.id;

    await controller.join('g1');
    expect(joined(), 'g1');

    await controller.switchGroup('g2');
    expect(joined(), 'g2');

    await controller.leave('g2');
    expect(joined(), isNull);
  });

  test('une page de fil demandée après le geste l\'emporte sur le groupe '
      'rejoint ; demandée avant, non (MOB-289)', () async {
    rides.allowSwitch = true;
    final RideRegistrationController controller = await openRide();
    await controller.join('g1');
    String? joined() =>
        container.read(joinedGroupOverridesProvider)[server.ride.id]?.id;
    container.listen(publicationFeedProvider(_feedKey), (_, _) {});
    final PublicationFeedNotifier feed = container.read(
      publicationFeedProvider(_feedKey).notifier,
    );
    await pumpEventQueue();
    expect(joined(), 'g1');

    // Passé dans l'autre groupe depuis le site, puis le fil est relu.
    server.ride = _twoGroups(registeredIn: 'g2');
    await feed.refresh();
    expect(joined(), 'g2');

    // La page est en route quand la personne change de groupe dans l'app.
    container.invalidate(rideDetailProvider(rideKey));
    await container.read(rideDetailProvider(rideKey).future);
    feedClient.gate = Completer<void>();
    final Future<void> reading = feed.refresh();
    await controller.switchGroup('g1');
    expect(joined(), 'g1');
    feedClient.gate!.complete();
    await reading;
    expect(joined(), 'g1');

    // Parti de la sortie depuis le site : plus de groupe à montrer.
    feedClient.gate = null;
    server.ride = _twoGroups();
    await feed.refresh();
    expect(joined(), isNull);
  });

  test('« déjà inscrit » : le serveur dément l\'app, les vues dérivées sont '
      'relues et ce qu\'on croyait savoir de la sortie est oublié', () async {
    await mountDerivedViews();
    final RideRegistrationController controller = await openRide();
    await controller.join('g1');
    await controller.leave('g1');
    expect(overrides(), isNotEmpty);
    final int weekBefore = weekBuilds;

    // Inscrit entre-temps ailleurs (le web) : l'app ne le sait pas.
    rides.joinError = _apiError('ALREADY_REGISTERED');
    await controller.join('g2');
    await container.read(weekEventsProvider.future);

    expect(weekBuilds, weekBefore + 1);
    expect(overrides(), isEmpty);
  });

  test('fermer la sortie pendant l\'inscription ne perd pas la mise à jour '
      'des autres écrans', () async {
    await mountDerivedViews();
    expect(container.read(nextRideProvider).value, isNull);

    // L'écran de la sortie : le seul à tenir le contrôleur.
    final ProviderSubscription<RideRegistrationState> screen = container.listen(
      rideRegistrationProvider(rideKey),
      (_, _) {},
      fireImmediately: true,
    );
    await container.read(rideDetailProvider(rideKey).future);
    rides.gate = Completer<void>();
    final Future<void> joining = container
        .read(rideRegistrationProvider(rideKey).notifier)
        .join('g2');

    // L'écran se ferme avant la réponse du serveur.
    screen.close();
    await Future<void>.delayed(Duration.zero);
    rides.gate!.complete();
    await joining;

    expect((await container.read(nextRideProvider.future))?.group?.id, 'g2');
    expect(overrides()[server.ride.id], isTrue);
  });
}
