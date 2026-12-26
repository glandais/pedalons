import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/api/pedalons_api_client.dart';
import 'package:pedalons/core/pagination/pagination.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/map_colors.generated.dart';
import 'package:pedalons/core/theme/map_palette.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/core/utils/formatters.dart';
import 'package:pedalons/core/widgets/publication_stats_line.dart';
import 'package:pedalons/features/comments/data/comment_repository.dart';
import 'package:pedalons/features/participants/data/participant_repository.dart';
import 'package:pedalons/features/participants/domain/participant_query.dart';
import 'package:pedalons/features/participants/presentation/widgets/participants_sheet.dart';
import 'package:pedalons/features/rides/data/ride_repository.dart';
import 'package:pedalons/features/rides/presentation/pages/ride_detail_page.dart';
import 'package:pedalons/features/rides/presentation/widgets/ride_group_card.dart';
import 'package:pedalons/features/rides/presentation/widgets/ride_groups_map.dart';
import 'package:pedalons/features/rides/providers/departure_weather_provider.dart';
import 'package:pedalons/features/rides/providers/ride_detail_provider.dart';
import 'package:pedalons/features/rides/providers/ride_group_selection_provider.dart';
import 'package:pedalons/features/rides/providers/ride_weather_provider.dart';
import 'package:pedalons/features/routes/data/route_repository.dart';
import 'package:pedalons/features/routes/domain/track_surfaces.dart';
import 'package:pedalons/features/routes/presentation/widgets/route_color_mode_switch.dart';
import 'package:pedalons/features/teams/data/team_repository.dart';
import 'package:pedalons/features/routes/presentation/widgets/gps_button.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/content_permissions.dart';
import '../../support/localization.dart';
import '../messaging/messaging_fixtures.dart';
import '../routes/route_fixtures.dart';
import 'ride_fixtures.dart';

/// S12-8 — l'assemblage de l'écran 12 et ses états.
///
/// L'écran est monté en entier, carte comprise : `PdlMap` se réduit à un
/// squelette tant qu'aucun style n'est résolu, ce qui est le cas sans serveur.
/// Ce qui est vérifié est le reste — les bandeaux d'état et, surtout, **ce qui
/// n'est pas rendu** quand la sortie est annulée, passée, ou que l'utilisateur
/// n'est pas membre. C'est exactement là que la v1 se trompait : elle
/// proposait « Participer » sur une sortie déjà courue.
class _StubRideRepository implements RideRepository {
  _StubRideRepository(this.ride, {this.neverCompletes = false, this.weather});

  final RideDto ride;

  /// Le bloc `permissions` que le serveur calcule pour l'appelant, posé sur
  /// la sortie servie ; nul, celui du jeu d'essai.
  ContentPermissionsDto? permissions;

  /// La météo servie ; `null` sert `OUT_OF_RANGE`, qui ne rend rien.
  RideWeatherDto? weather;

  /// L'erreur que `getRideWeather` lève au lieu de répondre.
  Object? weatherError;

  int weatherCalls = 0;

  /// Laisse la météo en vol indéfiniment, pour observer son chargement.
  bool weatherNeverCompletes = false;

  @override
  Future<RideWeatherDto> getRideWeather(String teamSlug, String rideSlug) {
    weatherCalls++;
    if (weatherNeverCompletes) return Completer<RideWeatherDto>().future;
    if (weatherError != null) {
      return Future<RideWeatherDto>.error(weatherError!);
    }
    return Future<RideWeatherDto>.value(weather ?? fixtureWeather());
  }

  /// Laisse le détail en vol indéfiniment, pour observer l'état de chargement.
  final bool neverCompletes;

  /// Ce qui a été écrit après la sortie.
  List<RideGroupStoryDto> stories = <RideGroupStoryDto>[];

  @override
  Future<RideStoriesResponse> getStories(String t, String r) async =>
      RideStoriesResponse(groups: stories);

  int rideCalls = 0;

  /// L'erreur que rend la lecture du détail ; un test la pose après la
  /// première, comme un réseau qui se coupe.
  Object? rideError;

  @override
  Future<RideDto> getRide(String teamSlug, String rideSlug) {
    rideCalls++;
    if (rideError != null) return Future<RideDto>.error(rideError!);
    if (neverCompletes) return Completer<RideDto>().future;
    return Future<RideDto>.value(
      permissions == null ? ride : ride.copyWith(permissions: permissions!),
    );
  }

  final List<String> joined = <String>[];
  final List<String> left = <String>[];

  /// L'erreur que rend l'inscription, à défaut un succès.
  Object? joinError;

  @override
  Future<RideParticipationDto> joinGroup(String t, String r, String g) async {
    joined.add(g);
    if (joinError != null) throw joinError!;
    return const RideParticipationDto(id: 'p', userId: 'u');
  }

  @override
  Future<void> leaveGroup(String t, String r, String g) async => left.add(g);

  final List<String> switched = <String>[];

  @override
  Future<RideParticipationDto> switchGroup(String t, String r, String g) async {
    switched.add(g);
    return const RideParticipationDto(id: 'p', userId: 'u');
  }

  // Les gestes d'organisateur (ledger `MOB-80`) ne sont pas exercés ici.
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// Les participants d'un groupe, pour la feuille qu'ouvrent ses visages.
class _StubParticipants implements ParticipantRepository {
  @override
  Future<PageResult<PublicUserDto>> fetchPage(
    ParticipantQuery query, {
    required int page,
    required int size,
  }) async => const PageResult<PublicUserDto>(
    items: <PublicUserDto>[PublicUserDto(id: 'u0', displayName: 'Membre 0')],
    total: 1,
  );
}

/// Le lot de tracés : vide — la carte n'a pas de style résolu ici, elle
/// reste un squelette ; ce qui est vérifié est ce qui l'entoure.
class _StubRoutes implements RouteRepository {
  _StubRoutes([this.routes = const <RouteDetailDto>[]]);

  /// Les géométries servies, par slug ; aucune par défaut.
  final List<RouteDetailDto> routes;

  @override
  Future<RoutesBulkResponse> getRoutesBulk(
    String teamSlug,
    List<String> slugs, {
    bool geometry = true,
  }) async => RoutesBulkResponse(
    routes: <RouteDetailDto>[
      for (final RouteDetailDto r in routes)
        if (slugs.contains(r.slug)) r,
    ],
  );

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// Le fil de commentaires : vide, sans appel réseau.
class _StubComments implements CommentRepository {
  @override
  Future<CommentListResponse> list(
    CommentTarget target, {
    int page = 0,
    int size = 20,
    String? parentId,
    SortDirection? sort,
  }) async => CommentListResponse(
    items: const <CommentDto>[],
    total: 0,
    itemTotal: 0,
    page: page,
    size: size,
  );

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// « Maintenant » des tests : avant le départ des groupes du jeu d'essai
/// (`fixtureGroup`, le 11 octobre 2026 à 06:00 UTC).
final DateTime _now = DateTime.utc(2026, 10, 1);

class _StubTeamRepository implements TeamRepository {
  _StubTeamRepository({
    required this.member,
    this.role,
    this.messaging = false,
  });

  final bool messaging;

  final bool member;
  final String? role;

  @override
  Future<List<TeamDetailDto>> getMyTeams() async => member
      ? <TeamDetailDto>[
          TeamDetailDto(
            permissions: kNoTeamPermissions,
            allowedContentVisibilities: kAllContentVisibilities,
            defaultContentVisibility: 'PUBLIC',
            publicContentAllowed: false,
            tier: 'FREE',
            timezone: 'Europe/Paris',
            role: role,
            id: 't1',
            slug: 'n-peloton',
            name: 'N-Peloton',
            about: const MediaDto(
              markdown: '',
              assets: AssetsDto(
                images: <AssetDto>[],
                attachments: <AssetDto>[],
              ),
            ),
            visibility: 'PUBLIC',
            enableTrips: true,
            enableAds: true,
            enablePosts: true,
            enableRides: true,
            enableRoutes: true,
            visibilityEditable: true,
            joinable: true,
            addMemberAllowed: true,
            enableMemberDirectory: false,
            enableGroupCapacity: true,
            enableGroupLeader: true,
            enableRideStories: true,
            enableRollCall: false,
            messagingEnabled: messaging,
            postsAsTeamByDefault: true,
            enableRoutePlanner: false,
            memberCount: 40,
            upcomingRideCount: 3,
            routeCount: 12,
            upcomingTripCount: 0,
            recentPostCount: 0,
            createdAt: '2024-01-01T00:00:00Z',
          ),
        ]
      : <TeamDetailDto>[];

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// `GET …/weather/departure`, noté.
class _FakeWeatherClient implements WeatherClient {
  _FakeWeatherClient(this.status);

  final String status;
  final List<({String teamSlug, String at, double lat, double lon})> calls =
      <({String teamSlug, String at, double lat, double lon})>[];

  @override
  Future<PointWeatherDto> getDepartureWeather({
    required String teamSlug,
    required String at,
    required double lat,
    required double lon,
  }) async {
    calls.add((teamSlug: teamSlug, at: at, lat: lat, lon: lon));
    return PointWeatherDto(
      departure: DepartureWeatherDto(
        status: status,
        conditions: status == 'OK' ? fixtureConditions() : null,
      ),
      attribution: const WeatherAttributionDto(
        name: 'Open-Meteo.com',
        url: 'https://open-meteo.com/',
      ),
    );
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUpAll(loadTestTranslations);

  late SharedPreferences prefs;

  setUp(() async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    prefs = await SharedPreferences.getInstance();
  });

  Widget app(
    RideDto ride, {
    required bool member,
    Brightness? brightness,
    bool loading = false,
    _StubRideRepository? repository,
    String? role,
    List<RouteDetailDto> routes = const <RouteDetailDto>[],
    DateTime? now,
    bool showAll = true,
    WeatherClient? weatherClient,
    MessagingClient? messaging,
  }) {
    return ProviderScope(
      // Pas de nouvel essai : une erreur se lit tout de suite, comme avec la
      // politique de l'app sur un 4xx (`providerRetry`).
      retry: (int _, Object _) => null,
      overrides: [
        sharedPreferencesProvider.overrideWithValue(prefs),
        rideRepositoryProvider.overrideWithValue(
          (repository ?? _StubRideRepository(ride, neverCompletes: loading))
            // Ce que le serveur répond à cet appelant (docs/LEDGER_*.md
            // MOB-137) : l'écran ne lit plus « Mes équipes ».
            ..permissions ??= permissionsFor(member: member, role: role),
        ),
        teamRepositoryProvider.overrideWithValue(
          _StubTeamRepository(
            member: member,
            role: role,
            messaging: messaging != null,
          ),
        ),
        if (messaging != null)
          messagingClientProvider.overrideWithValue(messaging),
        participantRepositoryProvider.overrideWithValue(_StubParticipants()),
        // Les tracés d'une sortie qui a un parcours : aucun appel réseau.
        routeRepositoryProvider.overrideWithValue(_StubRoutes(routes)),
        commentRepositoryProvider.overrideWithValue(_StubComments()),
        if (weatherClient != null)
          weatherClientProvider.overrideWithValue(weatherClient),
        departureWeatherRereadDelaysProvider.overrideWithValue(const <Duration>[
          Duration(milliseconds: 1),
          Duration(milliseconds: 1),
          Duration(milliseconds: 1),
        ]),
      ],
      child: MaterialApp(
        theme: PedalonsTheme.build(brightness ?? Brightness.light),
        home: RideDetailPage(
          teamSlug: ride.team.slug,
          rideSlug: ride.slug,
          // « Tous » d'abord, même inscrite : ces tests lisent la vue de la
          // sortie entière ; l'arrivée sur son groupe et la vue d'un groupe
          // sont dans `ride_detail_group_view_test.dart` (ledger `MOB-244`).
          showAll: showAll,
          now: now ?? _now,
        ),
      ),
    );
  }

  Future<void> open(
    WidgetTester tester,
    RideDto ride, {
    bool member = true,
    Brightness brightness = Brightness.light,
    _StubRideRepository? repository,
    String? role,
    List<RouteDetailDto> routes = const <RouteDetailDto>[],
    DateTime? now,
    double? height,
    WeatherClient? weatherClient,
    MessagingClient? messaging,
  }) async {
    // Une page assez haute pour que ce qui est sous le pli soit construit :
    // un `CustomScrollView` ne livre pas aux `find` ce qu'il n'affiche pas.
    if (height != null) {
      tester.view.physicalSize = Size(402 * 3, height * 3);
      tester.view.devicePixelRatio = 3;
      addTearDown(tester.view.reset);
    }
    await tester.pumpWidget(
      app(
        ride,
        member: member,
        brightness: brightness,
        repository: repository,
        role: role,
        routes: routes,
        now: now,
        weatherClient: weatherClient,
        messaging: messaging,
      ),
    );
    // Trois paliers asynchrones s'enchaînent : le chargement des traductions,
    // le détail, puis l'appartenance à l'équipe. Chacun demande un tour de
    // boucle d'événements ; `pumpAndSettle` est exclu, le scintillement des
    // squelettes ne se stabilise jamais.
    for (int i = 0; i < 4; i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }
  }

  /// La section Groupes vit sous la ligne de flottaison, et un
  /// `CustomScrollView` ne construit pas ce qu'il n'affiche pas.
  Future<void> scrollToGroups(WidgetTester tester) async {
    await tester.drag(find.byType(CustomScrollView), const Offset(0, -1200));
    await tester.pump();
    await tester.pump();
  }

  /// Une sortie à deux groupes : ses cartes, et la page de chacun (ledger
  /// `MOB-67`). Une sortie à un seul groupe n'en a pas (ledger `MOB-69`).
  RideDto twoGroups({
    String status = 'PUBLISHED',
    String dateTime = '2099-07-29T19:30:00Z',
    bool registeredInFirst = false,
  }) => fixtureRide(
    status: status,
    dateTime: dateTime,
    registered: registeredInFirst,
    registeredGroupId: registeredInFirst ? 'g1' : null,
    groups: <RideGroupDto>[
      fixtureGroup(id: 'g1', registered: registeredInFirst, startAt: dateTime),
      fixtureGroup(id: 'g2', name: 'Cool', sortOrder: 1, startAt: dateTime),
    ],
  );

  testWidgets('après la sortie : la section sous les bandeaux, au-dessus du '
      'départ (API-347)', (WidgetTester tester) async {
    final _StubRideRepository repository =
        _StubRideRepository(fixtureRide(dateTime: '2026-09-01T06:00:00Z'))
          ..stories = const <RideGroupStoryDto>[
            RideGroupStoryDto(groupId: 'g1', canEdit: true),
          ];
    await open(tester, repository.ride, repository: repository, height: 1600);

    expect(find.byKey(keys.rideStory.card('g1')), findsOneWidget);
    expect(
      tester.getTopLeft(find.byKey(keys.rideStory.section)).dy,
      lessThan(tester.getTopLeft(find.byKey(keys.ride.departureBlock)).dy),
    );
  });

  group('rafraîchissement raté (MOB-298)', () {
    DioException failure(int? status) => DioException(
      requestOptions: RequestOptions(path: '/'),
      type: status == null
          ? DioExceptionType.connectionError
          : DioExceptionType.badResponse,
      response: status == null
          ? null
          : Response<Object?>(
              requestOptions: RequestOptions(path: '/'),
              statusCode: status,
            ),
    );

    Future<_StubRideRepository> mount(WidgetTester tester, RideDto ride) async {
      final _StubRideRepository repository = _StubRideRepository(ride);
      await open(tester, ride, repository: repository);
      // La secousse de `PdlRefresh` passe par le canal de plate-forme : sans
      // réponse, le rafraîchissement l'attendrait indéfiniment.
      tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform,
        (MethodCall call) async => null,
      );
      addTearDown(
        () => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
          SystemChannels.platform,
          null,
        ),
      );
      return repository;
    }

    Future<void> settle(WidgetTester tester) async {
      for (int i = 0; i < 20; i++) {
        await tester.pump(const Duration(milliseconds: 100));
      }
    }

    Future<void> pull(WidgetTester tester, RideDto ride) async {
      await tester.fling(find.text(ride.name), const Offset(0, 400), 1000);
      await settle(tester);
    }

    for (final (String name, RideDto Function() build)
        in <(String, RideDto Function())>[
          ('solo', fixtureRide),
          ('« Tous »', twoGroups),
        ]) {
      testWidgets('geste en échec, $name : la fiche reste, le bandeau '
          'au-dessus', (WidgetTester tester) async {
        final RideDto ride = build();
        final _StubRideRepository repository = await mount(tester, ride);
        repository.rideError = failure(null);

        await pull(tester, ride);

        expect(repository.rideCalls, 2);
        expect(find.text(ride.name), findsOneWidget);
        expect(find.byKey(keys.ride.loadError), findsNothing);
        expect(find.byKey(keys.refreshFailure.banner), findsOneWidget);
        expect(
          tester.getBottomLeft(find.byKey(keys.refreshFailure.banner)).dy,
          lessThanOrEqualTo(tester.getTopLeft(find.text(ride.name)).dy),
        );
      });
    }

    for (final int status in <int>[403, 404]) {
      testWidgets('geste refusé ($status) : l\'écran d\'erreur, sans bandeau', (
        WidgetTester tester,
      ) async {
        final RideDto ride = fixtureRide();
        final _StubRideRepository repository = await mount(tester, ride);
        repository.rideError = failure(status);

        await pull(tester, ride);

        expect(find.byKey(keys.ride.loadError), findsOneWidget);
        expect(find.byKey(keys.refreshFailure.banner), findsNothing);
      });
    }

    testWidgets('relecture de fond en échec : la fiche, sans bandeau', (
      WidgetTester tester,
    ) async {
      final RideDto ride = fixtureRide();
      final _StubRideRepository repository = await mount(tester, ride);
      repository.rideError = failure(null);

      ProviderScope.containerOf(tester.element(find.byType(RideDetailPage)))
          .invalidate(
            rideDetailProvider(
              RideKey(teamSlug: ride.team.slug, rideSlug: ride.slug),
            ),
          );
      await settle(tester);

      expect(repository.rideCalls, 2);
      expect(find.text(ride.name), findsOneWidget);
      expect(find.byKey(keys.refreshFailure.banner), findsNothing);
    });

    testWidgets('« Réessayer » qui aboutit : le bandeau part', (
      WidgetTester tester,
    ) async {
      final RideDto ride = fixtureRide();
      final _StubRideRepository repository = await mount(tester, ride);
      repository.rideError = failure(500);
      await pull(tester, ride);

      repository.rideError = null;
      await tester.tap(find.byKey(keys.refreshFailure.retryButton));
      await settle(tester);

      expect(repository.rideCalls, 3);
      expect(find.byKey(keys.refreshFailure.banner), findsNothing);
      expect(find.text(ride.name), findsOneWidget);
    });
  });

  testWidgets('le squelette est structuré, pas un rond qui tourne', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(app(fixtureRide(), member: true, loading: true));
    await tester.pump();

    expect(find.byType(PdlSkeleton), findsWidgets);
    expect(find.byType(CircularProgressIndicator), findsNothing);
  });

  testWidgets('une sortie annulée porte son bandeau et aucun bouton', (
    WidgetTester tester,
  ) async {
    await open(tester, twoGroups(status: 'CANCELLED', registeredInFirst: true));

    // `PdlBanner` compose titre et message dans un seul `RichText`.
    expect(
      find.textContaining('Sortie annulée.', findRichText: true),
      findsOneWidget,
    );

    await scrollToGroups(tester);
    // Pas même « Quitter » : la sortie n'a plus lieu, s'en désinscrire n'a
    // plus de sens.
    expect(find.byType(RideGroupCard), findsWidgets);
    expect(find.text('Quitter le groupe'), findsNothing);
    expect(find.text('Rejoindre'), findsNothing);
  });

  testWidgets('une sortie passée porte « Terminée » et n\'inscrit plus', (
    WidgetTester tester,
  ) async {
    await open(tester, twoGroups(dateTime: '2020-01-01T08:00:00Z'));

    expect(find.text('TERMINÉE'), findsOneWidget);

    await scrollToGroups(tester);
    expect(find.byType(RideGroupCard), findsWidgets);
    expect(find.text('Rejoindre'), findsNothing);
  });

  testWidgets('un non-membre voit le bandeau et aucun bouton d\'inscription', (
    WidgetTester tester,
  ) async {
    await open(tester, twoGroups(), member: false);

    expect(
      find.textContaining(
        'Rejoignez cette équipe pour participer aux sorties.',
        findRichText: true,
      ),
      findsOneWidget,
    );

    await scrollToGroups(tester);
    expect(find.text('Rejoindre'), findsNothing);
  });

  /// docs/LEDGER_*.md MOB-137 : la sortie publique d'une équipe privée, lue
  /// par lien par quelqu'un qui n'en est pas membre. Le résumé embarqué dit
  /// que l'équipe ne se consulte pas (`accessible` faux) et ne porte pas de
  /// logo ; le bloc `permissions` ne donne ni inscription, ni noms, ni
  /// commentaires.
  group('équipe non consultable', () {
    RideDto linked(RideDto ride) => ride.copyWith(
      team: ride.team.copyWith(
        accessible: false,
        visibility: 'TEAM',
        logoUrl: null,
      ),
    );

    testWidgets('ni lien vers l\'équipe, ni « Voir l\'équipe »', (
      WidgetTester tester,
    ) async {
      await open(tester, linked(fixtureRide()), member: false, height: 4000);

      expect(find.byKey(keys.ride.title), findsOneWidget);
      expect(find.byKey(keys.ride.notMemberBanner), findsOneWidget);
      expect(
        find.textContaining('appartient à une équipe privée'),
        findsOneWidget,
      );
      expect(find.byKey(keys.ride.viewTeamButton), findsNothing);
      // La ligne d'équipe nomme l'équipe sans y mener, ni logo.
      final PdlTeamLine line = tester.widget<PdlTeamLine>(
        find.byKey(keys.ride.teamLine),
      );
      expect(line.label, 'N-Peloton');
      expect(line.onTap, isNull);
      expect(line.imageUrl, isNull);
      // Aucune inscription proposée.
      expect(find.byKey(keys.rideGroup.joinButton), findsNothing);
      expect(find.text('Rejoindre'), findsNothing);
    });

    testWidgets('une équipe consultable garde son lien et son bouton', (
      WidgetTester tester,
    ) async {
      await open(tester, fixtureRide(), member: false);

      expect(find.byKey(keys.ride.viewTeamButton), findsOneWidget);
      expect(
        tester.widget<PdlTeamLine>(find.byKey(keys.ride.teamLine)).onTap,
        isNotNull,
      );
    });

    testWidgets('le droit vient de la sortie, pas de « Mes équipes »', (
      WidgetTester tester,
    ) async {
      // « Mes équipes » dit membre, le serveur dit le contraire : c'est le
      // serveur qui gagne.
      final _StubRideRepository repository = _StubRideRepository(fixtureRide())
        ..permissions = kNoPermissions;
      await open(tester, fixtureRide(), repository: repository);

      expect(find.byKey(keys.ride.notMemberBanner), findsOneWidget);
      expect(find.byKey(keys.rideGroup.joinButton), findsNothing);
      expect(find.byKey(keys.rideManage.editButton), findsNothing);
    });

    testWidgets('canEdit seul ouvre le crayon, quel que soit le rôle', (
      WidgetTester tester,
    ) async {
      final _StubRideRepository repository = _StubRideRepository(fixtureRide())
        ..permissions = permissionsFor(member: true, role: 'ORGANIZER');
      await open(tester, fixtureRide(), repository: repository, role: 'MEMBER');

      expect(find.byKey(keys.rideManage.editButton), findsOneWidget);
    });
  });

  testWidgets('un membre se voit proposer « Rejoindre »', (
    WidgetTester tester,
  ) async {
    await open(tester, twoGroups());
    await scrollToGroups(tester);

    expect(find.byKey(keys.ride.groupJoinButton('g1')), findsOneWidget);
    expect(find.byKey(keys.ride.groupJoinButton('g2')), findsOneWidget);
  });

  /// Le bloc de départ, et ce qu'il contient.
  Finder inBlock(Finder matching) => find.descendant(
    of: find.byKey(keys.ride.departureBlock),
    matching: matching,
  );

  /// « Personnes inscrites » d'une sortie solo, et ce qu'elle contient.
  Finder inParticipants(Finder matching) => find.descendant(
    of: find.byKey(keys.ride.participantsSection),
    matching: matching,
  );

  /// Une sortie solo dont le départ — celui de la sortie et de son groupe —
  /// est passé depuis longtemps.
  RideDto pastSolo({bool registered = false}) => fixtureRide(
    dateTime: '2020-07-29T19:30:00Z',
    registered: registered,
    registeredGroupId: registered ? 'g1' : null,
    groups: <RideGroupDto>[
      fixtureGroup(
        registered: registered,
        startAt: '2020-07-29T19:30:00Z',
        routeSlug: 'court',
      ),
    ],
  );

  // ─────────────────────────────── sortie sans groupe (MOB-134, lot 7)

  testWidgets('une sortie sans groupe le dit dans son bloc de départ, sans '
      'bouton ni section Groupes', (WidgetTester tester) async {
    await open(tester, fixtureRide(groups: <RideGroupDto>[]), height: 4000);

    expect(
      inBlock(find.text('Sortie sans groupe, inscription impossible')),
      findsOneWidget,
    );
    expect(find.text('Aucun groupe'), findsNothing);
    expect(find.byType(RideGroupCard), findsNothing);
    expect(find.text('Groupes'), findsNothing);
    expect(find.byKey(keys.rideGroup.joinButton), findsNothing);
    expect(find.byType(PdlActionBar), findsNothing);
  });

  testWidgets('une sortie sans groupe ne dit pas « Personnes inscrites »', (
    WidgetTester tester,
  ) async {
    await open(tester, fixtureRide(groups: <RideGroupDto>[]), height: 4000);
    expect(find.text('Personnes inscrites'), findsNothing);
    expect(find.byKey(keys.ride.participantsSection), findsNothing);
  });

  testWidgets('une sortie sans groupe : Distance | Dénivelé positif, sur une '
      'ligne', (WidgetTester tester) async {
    await open(
      tester,
      fixtureRide(groups: <RideGroupDto>[])
          .copyWith(distance: 92400, elevationGain: 1240),
      height: 4000,
    );

    final Finder tiles = find.byKey(keys.ride.statTiles);
    expect(tiles, findsOneWidget);
    for (final String label in <String>['Distance', 'Dénivelé positif']) {
      expect(
        find.descendant(of: tiles, matching: find.text(label)),
        findsOneWidget,
      );
    }
    for (final String label in <String>['Durée estimée', 'Vitesse moyenne']) {
      expect(find.text(label), findsNothing);
    }
  });

  for (final Brightness brightness in Brightness.values) {
    final String mode = brightness == Brightness.light ? 'clair' : 'sombre';
    testWidgets('l\'écran se rend sans débordement — $mode', (
      WidgetTester tester,
    ) async {
      await open(tester, twoGroups(), brightness: brightness);
      expect(tester.takeException(), isNull);
      expect(find.text('N-Peloton #665'), findsWidgets);

      await scrollToGroups(tester);
      expect(tester.takeException(), isNull);
      expect(find.text('Groupes'), findsOneWidget);
    });

    testWidgets('une sortie solo se rend sans débordement — $mode', (
      WidgetTester tester,
    ) async {
      await open(tester, fixtureRide(), brightness: brightness);
      expect(tester.takeException(), isNull);

      await scrollToGroups(tester);
      expect(tester.takeException(), isNull);
      expect(find.byKey(keys.ride.participantsSection), findsOneWidget);
    });

    testWidgets('une sortie sans groupe se rend sans débordement — $mode', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        fixtureRide(groups: <RideGroupDto>[]),
        brightness: brightness,
        height: 4000,
      );
      expect(tester.takeException(), isNull);
    });
  }

  // ─────────────────────────────── le pointage au départ (API-348)

  testWidgets('une sortie solo offre le pointage quand le serveur le dit', (
    WidgetTester tester,
  ) async {
    const RollCallWindowDto window = RollCallWindowDto(
      opensAt: '2000-01-01T00:00:00Z',
      closesAt: '2100-01-01T00:00:00Z',
    );
    await open(
      tester,
      fixtureRide(
        groups: <RideGroupDto>[fixtureGroup().copyWith(rollCall: window)],
      ),
    );

    expect(find.byKey(keys.rollCall.open), findsOneWidget);
    expect(find.byKey(keys.rollCall.pending), findsNothing);
  });

  // ─────────────────────────────── l'ordre des maquettes (MOB-134, lot 7)

  group('l\'ordre des maquettes', () {
    setUp(() => RideGroupsMap.debugSkipNativeMap = true);
    tearDown(() => RideGroupsMap.debugSkipNativeMap = false);

    const MediaDto described = MediaDto(
      markdown: 'Boucle vallonnée par le Roc\'h Trévezel.',
      assets: AssetsDto(images: <AssetDto>[], attachments: <AssetDto>[]),
    );

    void expectOrder(WidgetTester tester, List<Key> order) {
      final List<double> tops = <double>[
        for (final Key k in order) tester.getTopLeft(find.byKey(k)).dy,
      ];
      for (int i = 1; i < tops.length; i++) {
        expect(
          tops[i],
          greaterThan(tops[i - 1]),
          reason: '${order[i]} doit suivre ${order[i - 1]}',
        );
      }
    }

    testWidgets('sortie-solo-mobile-cible', (WidgetTester tester) async {
      final RideDto ride = fixtureRide(
        groups: <RideGroupDto>[fixtureGroup(routeSlug: 'court')],
      ).copyWith(media: described, commentCount: 2);
      await open(
        tester,
        ride,
        height: 6000,
        repository: _StubRideRepository(
          ride,
          weather: fixtureWeather(
            status: 'OK',
            departure: fixtureConditions(),
            fetchedAt: '2099-07-29T17:00:00Z',
            legs: <WeatherLegDto>[fixtureLeg()],
          ),
        ),
      );

      expectOrder(tester, <Key>[
        keys.ride.title,
        keys.ride.departureBlock,
        keys.ride.statTiles,
        keys.ride.routeSection,
        keys.ride.descriptionSection,
        keys.ride.participantsSection,
        keys.ride.weatherBlock,
        keys.ride.commentsSection,
      ]);
      // L'inscription est dans le bloc de départ ; ni barre d'action, ni
      // carte météo au-dessus de la carte, ni section du groupe.
      expect(inBlock(find.byKey(keys.rideGroup.joinButton)), findsOneWidget);
      expect(find.byType(PdlActionBar), findsNothing);
      expect(find.byType(RideGroupCard), findsNothing);
      // « Météo le long du parcours » replié : des commentaires suivent.
      expect(find.byKey(keys.ride.weatherAlongRoute), findsOneWidget);
      expect(find.byKey(keys.ride.weatherCheckpoint(0)), findsNothing);
      expect(tester.takeException(), isNull);
    });

    testWidgets('l\'équipe a la messagerie : la discussion remplace les '
        'commentaires (MSG-2)', (WidgetTester tester) async {
      await open(
        tester,
        fixtureRide(groups: <RideGroupDto>[]).copyWith(commentCount: 0),
        height: 4000,
        messaging: FakeMessaging()
          ..ride = const RideConversationsDto(
            canOpenDiscussion: true,
            readerCount: 12,
            groups: <GroupConversationDto>[],
          ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 50));
      expect(find.byKey(keys.messages.rideDiscussion), findsOneWidget);
      expect(find.byKey(keys.ride.commentsSection), findsNothing);
    });

    testWidgets('sans parcours : pas de section Parcours', (
      WidgetTester tester,
    ) async {
      await open(tester, fixtureRide(groups: <RideGroupDto>[]), height: 4000);
      expect(find.byKey(keys.ride.routeSection), findsNothing);
      expect(find.text('Parcours'), findsNothing);
    });
  });

  // ────────────────────────── sortie à plusieurs groupes (MOB-134, lot 8)

  group('sortie à plusieurs groupes', () {
    setUp(() => RideGroupsMap.debugSkipNativeMap = true);
    tearDown(() => RideGroupsMap.debugSkipNativeMap = false);

    // Le samedi 14 novembre 2036 (la base des fuseaux s'arrête en 2037) :
    // 09:00, 09:30 et 10:00 à Paris (KIT §6).
    const String at0900 = '2036-11-14T08:00:00Z';
    const String at0930 = '2036-11-14T08:30:00Z';
    const String at1000 = '2036-11-14T09:00:00Z';

    const MediaDto described = MediaDto(
      markdown: 'Boucle vallonnée par le Roc\'h Trévezel.',
      assets: AssetsDto(images: <AssetDto>[], attachments: <AssetDto>[]),
    );

    /// A, B et C (KIT §6) : C complet, la lectrice dans [mine] ou nulle
    /// part ; [sameTime] : tous à 09:00, sinon 09:00, 09:30 et 10:00.
    RideDto threeGroups({
      String? mine = 'gB',
      bool sameTime = false,
      bool cFull = true,
    }) => fixtureRide(
      dateTime: at0900,
      registered: mine != null,
      registeredGroupId: mine,
      groups: <RideGroupDto>[
        fixtureGroup(
          id: 'gA',
          name: 'A',
          routeSlug: 'long',
          startAt: at0900,
          registered: mine == 'gA',
          countParticipants: 8,
          maxParticipants: 12,
          leader: const PublicUserDto(id: 'u1', displayName: 'Léa Martin'),
        ),
        fixtureGroup(
          id: 'gB',
          name: 'B',
          sortOrder: 1,
          routeSlug: 'court',
          startAt: sameTime ? at0900 : at0930,
          registered: mine == 'gB',
          countParticipants: 11,
          maxParticipants: 12,
        ).copyWith(estimatedDurationMinutes: 187),
        fixtureGroup(
          id: 'gC',
          name: 'C',
          sortOrder: 2,
          routeSlug: 'mini',
          startAt: sameTime ? at0900 : at1000,
          registered: mine == 'gC',
          full: cFull,
          countParticipants: cFull ? 12 : 4,
          maxParticipants: 12,
        ),
      ],
    ).copyWith(media: described, commentCount: 2, participantCount: 31);

    /// La prévision : la sortie à 09:00 ; le leg de B porte son propre départ,
    /// à son heure (`WeatherLegDto.departure`, ledger `API-169`).
    RideWeatherDto weatherFor(RideDto ride) => fixtureWeather(
      status: 'OK',
      departure: fixtureConditions(),
      fetchedAt: '2036-11-10T07:30:00Z',
      legs: <WeatherLegDto>[
        for (final RideGroupDto g in ride.groups)
          fixtureLeg(
            groupId: g.id,
            summary: fixtureLegSummary(),
            departure: DepartureWeatherDto(
              status: 'OK',
              conditions: fixtureConditions(time: g.startAt),
            ),
          ).copyWith(startTime: g.startAt),
      ],
    );

    final List<RouteDetailDto> routes = <RouteDetailDto>[
      for (final String slug in <String>['long', 'court', 'mini'])
        fixtureRouteDetail(slug: slug).copyWith(
          media: MediaDto(
            markdown: '',
            assets: AssetsDto(
              images: const <AssetDto>[],
              attachments: const <AssetDto>[],
              gpx: AssetDto(
                id: 'a-$slug',
                fileName: '$slug.gpx',
                contentType: 'application/gpx+xml',
                url: '/api/download/public/$slug.gpx',
              ),
            ),
          ),
        ),
    ];

    Future<_StubRideRepository> openRide(
      WidgetTester tester,
      RideDto ride, {
      DateTime? now,
    }) async {
      final _StubRideRepository repository = _StubRideRepository(
        ride,
        weather: weatherFor(ride),
      );
      await open(
        tester,
        ride,
        height: 9000,
        repository: repository,
        routes: routes,
        now: now,
      );
      return repository;
    }

    void expectOrder(WidgetTester tester, List<Key> order) {
      final List<double> tops = <double>[
        for (final Key k in order) tester.getTopLeft(find.byKey(k)).dy,
      ];
      for (int i = 1; i < tops.length; i++) {
        expect(
          tops[i],
          greaterThan(tops[i - 1]),
          reason: '${order[i]} doit suivre ${order[i - 1]}',
        );
      }
    }

    Finder inCard(String id, Finder matching) => find.descendant(
      of: find.byKey(keys.ride.group(id)),
      matching: matching,
    );

    Finder inKey(Key key, Finder matching) =>
        find.descendant(of: find.byKey(key), matching: matching);

    /// Ce que les deux maquettes partagent : l'ordre des sections, ce qui n'y
    /// est plus, et les cartes de groupe de la lectrice inscrite dans B.
    void expectCommonTarget(WidgetTester tester) {
      expectOrder(tester, <Key>[
        keys.ride.title,
        keys.ride.departureBlock,
        keys.ride.statTiles,
        keys.ride.routeSection,
        keys.ride.descriptionSection,
        keys.ride.groupsSection,
        keys.ride.weatherBlock,
        keys.ride.commentsSection,
      ]);
      // « Votre groupe : B » et ses quatre tuiles.
      expect(
        inKey(keys.ride.statTiles, find.text('Votre groupe : B')),
        findsOneWidget,
      );
      for (final String label in <String>[
        'Distance',
        'Dénivelé positif',
        'Durée estimée',
        'Vitesse moyenne',
      ]) {
        expect(inKey(keys.ride.statTiles, find.text(label)), findsWidgets);
      }
      // Ni inscription ni arrivée dans le bloc de départ, les lieux en liens.
      expect(
        inKey(keys.ride.departureBlock, find.byType(PdlButton)),
        findsNothing,
      );
      expect(find.textContaining('Arrivée estimée'), findsNothing);
      // « Parcours » : Pente | Revêtement, « Profil du groupe sélectionné »,
      // ni légende, ni « GPS », ni « Détails », ni « Points du parcours ».
      expect(
        inKey(
          keys.ride.routeSection,
          find.text('Profil du groupe sélectionné'),
        ),
        findsOneWidget,
      );
      expect(find.byType(PdlLegendRow), findsNothing);
      expect(find.byKey(keys.rideGroup.gps), findsNothing);
      expect(find.byKey(keys.rideRoute.details), findsNothing);
      expect(find.byKey(keys.rideRoute.waypoints), findsNothing);
      // Inscrite dans un groupe qui a une prévision : « Météo » dans
      // l'interrupteur du profil (docs/LEDGER_*.md MOB-152).
      expect(find.byKey(keys.routeDetail.colorByMode('wind')), findsOneWidget);
      // Et « Difficulté » à côté, comme au site, sur une carte à une couleur
      // par couche aussi (ledger `WEB-247`).
      expect(
        find.byKey(keys.routeDetail.colorByMode('difficulty')),
        findsOneWidget,
      );
      // Plus de carte météo au-dessus de la carte, ni de bloc méta.
      expect(find.text('Voir la liste'), findsNothing);
      // Les cartes : la mienne en tête, puis « Autres groupes », A, C.
      final double b = tester.getTopLeft(find.byKey(keys.ride.group('gB'))).dy;
      final double others = tester.getTopLeft(find.text('Autres groupes')).dy;
      final double a = tester.getTopLeft(find.byKey(keys.ride.group('gA'))).dy;
      final double c = tester.getTopLeft(find.byKey(keys.ride.group('gC'))).dy;
      expect(b, lessThan(others));
      expect(others, lessThan(a));
      expect(a, lessThan(c));
      expect(
        inKey(keys.ride.groupsSection, find.text('3\u00a0groupes')),
        findsOneWidget,
      );
      // Ma carte : « J'y vais » et « Quitter le groupe » ; ni « Rejoindre »
      // ni « Quitter » à côté du chevron, ni « GPS », monté dans l'en-tête
      // (docs/LEDGER_*.md MOB-184).
      expect(find.byKey(keys.ride.groupGoingBadge('gB')), findsOneWidget);
      expect(inCard('gB', find.byType(GpsButton)), findsNothing);
      expect(find.byKey(keys.ride.gps), findsOneWidget);
      expect(find.byKey(keys.ride.groupLeaveButton('gB')), findsOneWidget);
      for (final Key k in <Key>[
        keys.ride.groupJoinButton('gB'),
        keys.ride.groupSwitchButton('gB'),
        keys.ride.groupFullButton('gB'),
      ]) {
        expect(find.byKey(k), findsNothing);
      }
      // « Voir tout » sur la carte affichée — la mienne, sélectionnée.
      expect(inCard('gB', find.text('Voir tout')), findsOneWidget);
      // Les autres : « Changer pour Groupe A », « Complet ».
      expect(find.byKey(keys.ride.groupSwitchButton('gA')), findsOneWidget);
      expect(inCard('gA', find.text('Changer pour Groupe A')), findsOneWidget);
      expect(find.byKey(keys.ride.groupFullButton('gC')), findsOneWidget);
      expect(find.byKey(keys.ride.groupLeaveButton('gA')), findsNothing);
      expect(find.byKey(keys.ride.groupJoinButton('gA')), findsNothing);
      // La ligne de chiffres et la ligne météo de chaque carte ; le capitaine
      // de A seulement.
      for (final String id in <String>['gA', 'gB', 'gC']) {
        expect(find.byKey(keys.ride.groupWeatherLine(id)), findsOneWidget);
        expect(inCard(id, find.byType(PublicationStatsLine)), findsOneWidget);
      }
      expect(find.byKey(keys.ride.groupLeader('gA')), findsOneWidget);
      expect(find.byKey(keys.ride.groupLeader('gB')), findsNothing);
      // Sous les cartes, les personnes de toute la sortie.
      expect(
        inKey(
          keys.ride.participantsButton,
          find.text('Voir les 31 personnes inscrites'),
        ),
        findsOneWidget,
      );
      expect(
        tester.getTopLeft(find.byKey(keys.ride.participantsButton)).dy,
        greaterThan(c),
      );
      // « Météo » au départ seulement : ni vent ni frise.
      expect(find.byKey(keys.ride.weatherExposure), findsNothing);
      expect(find.byKey(keys.ride.weatherAlongRoute), findsNothing);
      expect(find.byKey(keys.ride.weatherForecastOf), findsOneWidget);
      expect(tester.takeException(), isNull);
    }

    testWidgets('sortie-groupes-meme-heure-mobile-cible', (
      WidgetTester tester,
    ) async {
      await openRide(tester, threeGroups(sameTime: true));

      expectCommonTarget(tester);
      expect(
        inKey(keys.ride.departureBlock, find.text('Départ 09:00')),
        findsOneWidget,
      );
      // Toutes les heures identiques : pas de seconde ligne, pas de bandeau.
      expect(
        find.textContaining('premier départ', findRichText: true),
        findsNothing,
      );
      for (final String id in <String>['gA', 'gB', 'gC']) {
        expect(find.byKey(keys.ride.groupDeparture(id)), findsNothing);
      }
      expect(find.byKey(keys.rideGroup.departureWeatherTitle), findsOneWidget);
      expect(find.text('Météo au départ de 09:00'), findsOneWidget);

      // « Météo » choisi : le mode partagé de la carte passe sur le vent.
      final Finder wind = find.byKey(keys.routeDetail.colorByMode('wind'));
      await tester.ensureVisible(wind);
      await tester.pump();
      await tester.tap(wind);
      await tester.pump();
      expect(
        ProviderScope.containerOf(tester.element(find.byType(RideDetailPage)))
            .read(
              rideMapColorModeProvider(
                const RideKey(teamSlug: 'n-peloton', rideSlug: 'np-665'),
              ),
            ),
        RouteColorBy.wind,
      );
    });

    testWidgets('sortie-groupes-heures-differentes-mobile-cible', (
      WidgetTester tester,
    ) async {
      await openRide(tester, threeGroups());

      expectCommonTarget(tester);
      // Mon heure en gros, puis « Groupe B · premier départ 09:00 ».
      expect(
        inKey(keys.ride.departureBlock, find.text('Départ 09:30')),
        findsOneWidget,
      );
      expect(
        inKey(
          keys.ride.departureBlock,
          find.text('Groupe B · premier départ 09:00', findRichText: true),
        ),
        findsOneWidget,
      );
      // Chaque carte porte son départ.
      for (final (String id, String time) in <(String, String)>[
        ('gA', '09:00'),
        ('gB', '09:30'),
        ('gC', '10:00'),
      ]) {
        expect(
          inKey(keys.ride.groupDeparture(id), find.text('Départ $time')),
          findsOneWidget,
        );
      }
      // La météo à l'heure de mon groupe.
      expect(find.text('Météo au départ de 09:30'), findsOneWidget);
      expect(find.text('Météo au départ de 09:00'), findsNothing);
    });

    testWidgets('inscrite nulle part : l\'heure de la sortie, ni tuiles ni '
        '« Autres groupes », « Rejoindre » sur les groupes ouverts', (
      WidgetTester tester,
    ) async {
      await openRide(tester, threeGroups(mine: null));

      expect(
        inKey(keys.ride.departureBlock, find.text('Départ 09:00')),
        findsOneWidget,
      );
      expect(
        find.textContaining('premier départ', findRichText: true),
        findsNothing,
      );
      expect(find.byKey(keys.ride.statTiles), findsNothing);
      expect(find.text('Autres groupes'), findsNothing);
      expect(find.byKey(keys.ride.groupJoinButton('gA')), findsOneWidget);
      expect(find.byKey(keys.ride.groupJoinButton('gB')), findsOneWidget);
      expect(find.byKey(keys.ride.groupFullButton('gC')), findsOneWidget);
      for (final String id in <String>['gA', 'gB', 'gC']) {
        expect(find.byKey(keys.ride.groupSwitchButton(id)), findsNothing);
        expect(find.byKey(keys.ride.groupLeaveButton(id)), findsNothing);
        expect(find.byKey(keys.ride.groupGoingBadge(id)), findsNothing);
      }
      // Inscrite nulle part : pas de « GPS », on ne saurait quel parcours
      // envoyer (docs/LEDGER_*.md MOB-184, R7).
      expect(find.byKey(keys.ride.gps), findsNothing);
      // La météo à l'heure de la sortie.
      expect(find.text('Météo au départ de 09:00'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets(
      '« Changer pour Groupe A » : un seul appel, sans confirmation ni '
      'bandeau',
      (WidgetTester tester) async {
        final _StubRideRepository repository = await openRide(
          tester,
          threeGroups(),
        );

        await tester.tap(find.byKey(keys.ride.groupSwitchButton('gA')));
        for (int i = 0; i < 4; i++) {
          await tester.pump(const Duration(milliseconds: 10));
        }

        expect(repository.switched, <String>['gA']);
        expect(repository.joined, isEmpty);
        expect(repository.left, isEmpty);
        expect(find.byType(AlertDialog), findsNothing);
        expect(find.byKey(keys.ride.registrationFailure), findsNothing);
      },
    );

    testWidgets('« Rejoindre » sur une carte : un seul appel, sans '
        'confirmation', (WidgetTester tester) async {
      final _StubRideRepository repository = await openRide(
        tester,
        threeGroups(mine: null),
      );

      await tester.tap(find.byKey(keys.ride.groupJoinButton('gB')));
      for (int i = 0; i < 4; i++) {
        await tester.pump(const Duration(milliseconds: 10));
      }

      expect(repository.joined, <String>['gB']);
      expect(repository.switched, isEmpty);
      expect(find.byType(AlertDialog), findsNothing);
    });

    testWidgets('« Quitter le groupe » en bas de ma carte, sans confirmation', (
      WidgetTester tester,
    ) async {
      final _StubRideRepository repository = await openRide(
        tester,
        threeGroups(),
      );

      final Finder link = find.byKey(keys.ride.groupLeaveButton('gB'));
      expect(inCard('gB', find.text('Quitter le groupe')), findsOneWidget);
      // Sous les visages et le compte.
      expect(
        tester.getTopLeft(link).dy,
        greaterThan(tester.getTopLeft(inCard('gB', find.text('Voir tout'))).dy),
      );
      await tester.tap(link);
      for (int i = 0; i < 4; i++) {
        await tester.pump(const Duration(milliseconds: 10));
      }
      expect(repository.left, <String>['gB']);
      expect(find.byType(AlertDialog), findsNothing);
    });

    testWidgets('un groupe plus tardif reste joignable quand le premier est '
        'parti (API-170)', (WidgetTester tester) async {
      // 09:15 : A est parti, B et C pas encore.
      await openRide(
        tester,
        threeGroups(mine: null, cFull: false),
        now: DateTime.utc(2036, 11, 14, 8, 15),
      );

      expect(find.byKey(keys.ride.underWayBadge), findsOneWidget);
      expect(find.byKey(keys.ride.groupJoinButton('gA')), findsNothing);
      expect(find.byKey(keys.ride.groupJoinButton('gB')), findsOneWidget);
      expect(find.byKey(keys.ride.groupJoinButton('gC')), findsOneWidget);
      // La météo reste : la sortie roule encore.
      expect(find.byKey(keys.ride.weatherSection), findsOneWidget);
    });

    testWidgets('inscrite ailleurs, un groupe parti n\'offre pas de changer', (
      WidgetTester tester,
    ) async {
      // 09:15 : A est parti ; inscrite dans B.
      await openRide(
        tester,
        threeGroups(cFull: false),
        now: DateTime.utc(2036, 11, 14, 8, 15),
      );

      expect(find.byKey(keys.ride.groupSwitchButton('gA')), findsNothing);
      expect(find.byKey(keys.ride.groupSwitchButton('gC')), findsOneWidget);
    });

    testWidgets('mon groupe parti : « J\'y vais » et « Quitter le groupe » '
        'restent', (WidgetTester tester) async {
      // 09:45 : B est parti, pas encore arrivé.
      await openRide(
        tester,
        threeGroups(),
        now: DateTime.utc(2036, 11, 14, 8, 45),
      );

      expect(find.byKey(keys.ride.groupGoingBadge('gB')), findsOneWidget);
      expect(find.byKey(keys.ride.groupLeaveButton('gB')), findsOneWidget);
    });

    testWidgets('« GPS » dans la barre, avant le partage, pour mon groupe, '
        'nommé dans la feuille (MOB-184)', (WidgetTester tester) async {
      await openRide(tester, threeGroups());

      final Finder gps = find.byKey(keys.ride.gps);
      expect(
        find.descendant(of: find.byType(PdlAppBar), matching: gps),
        findsOneWidget,
      );
      // Plus de ligne dans le corps : la feuille nomme le groupe.
      expect(find.byType(GpsButton), findsNothing);
      // GPS · Partager · ⋯, comme l'en-tête du site.
      expect(
        tester.getTopLeft(gps).dx,
        lessThan(tester.getTopLeft(find.byKey(keys.ride.moreButton)).dx),
      );

      await tester.tap(gps);
      for (int i = 0; i < 10; i++) {
        await tester.pump(const Duration(milliseconds: 50));
      }
      expect(find.byKey(keys.gpsSheet.sheet), findsOneWidget);
      expect(
        tester.widget<Text>(find.byKey(keys.gpsSheet.subtitle)).data,
        startsWith('Groupe B · '),
      );
    });

    testWidgets('« Voir les 31 personnes inscrites » ouvre la feuille de la '
        'sortie', (WidgetTester tester) async {
      await openRide(tester, threeGroups());

      await tester.tap(find.byKey(keys.ride.participantsButton));
      for (int i = 0; i < 10; i++) {
        await tester.pump(const Duration(milliseconds: 50));
      }
      expect(find.byType(ParticipantsSheet), findsOneWidget);
    });

    testWidgets('un non-membre : ni contrôle, ni noms, ni lien vers les '
        'personnes', (WidgetTester tester) async {
      final RideDto ride = threeGroups(mine: null);
      await open(
        tester,
        ride,
        member: false,
        height: 9000,
        repository: _StubRideRepository(ride, weather: weatherFor(ride)),
        routes: routes,
      );

      for (final String id in <String>['gA', 'gB', 'gC']) {
        expect(find.byKey(keys.ride.groupJoinButton(id)), findsNothing);
      }
      expect(find.byKey(keys.ride.participantsButton), findsNothing);
    });
  });

  // ──────────────────────────────────────── badges de phase (SYNTHESE §6.2)

  group('badges de phase', () {
    RideDto leaving() => fixtureRide(
      dateTime: '2026-10-11T06:00:00Z',
      groups: <RideGroupDto>[fixtureGroup(startAt: '2026-10-11T06:00:00Z')],
    );

    testWidgets('« En cours » entre le départ et l\'arrivée', (
      WidgetTester tester,
    ) async {
      await open(tester, leaving(), now: DateTime.utc(2026, 10, 11, 7));

      expect(find.byKey(keys.ride.underWayBadge), findsOneWidget);
      expect(find.text('EN COURS'), findsOneWidget);
      expect(find.byKey(keys.ride.finishedBadge), findsNothing);
    });

    testWidgets('inscrit dans un groupe qui part plus tard : pas « En cours » '
        'avant lui (WEB-374, MOB-289)', (WidgetTester tester) async {
      final RideDto ride = fixtureRide(
        dateTime: '2026-10-11T06:00:00Z',
        registered: true,
        registeredGroupId: 'g2',
        groups: <RideGroupDto>[
          fixtureGroup(startAt: '2026-10-11T06:00:00Z'),
          fixtureGroup(
            id: 'g2',
            name: 'Tranquille',
            sortOrder: 1,
            registered: true,
            startAt: '2026-10-11T08:00:00Z',
          ),
        ],
      );
      await open(tester, ride, now: DateTime.utc(2026, 10, 11, 7));
      expect(find.byKey(keys.ride.underWayBadge), findsNothing);
    });

    testWidgets('« Terminée » une fois arrivée, plus « En cours »', (
      WidgetTester tester,
    ) async {
      await open(tester, leaving(), now: DateTime.utc(2026, 10, 11, 10));

      expect(find.byKey(keys.ride.finishedBadge), findsOneWidget);
      expect(find.byKey(keys.ride.underWayBadge), findsNothing);
    });

    testWidgets('à venir : ni l\'un ni l\'autre', (WidgetTester tester) async {
      await open(tester, leaving());

      expect(find.byKey(keys.ride.finishedBadge), findsNothing);
      expect(find.byKey(keys.ride.underWayBadge), findsNothing);
    });
  });

  group('météo', () {
    RideWeatherDto ok({String status = 'OK'}) => fixtureWeather(
      status: status,
      departure: fixtureConditions(),
      fetchedAt: '2099-07-29T17:00:00Z',
      legs: <WeatherLegDto>[
        fixtureLeg(
          rainAlert: _rain70,
          summary: fixtureLegSummary(rainAlert: _rain70),
        ),
      ],
    );

    testWidgets('plusieurs groupes : la section Météo dit la météo au départ, '
        'et elle seule — ni vent ni frise', (WidgetTester tester) async {
      final RideDto ride = twoGroups();
      await open(
        tester,
        ride,
        height: 6000,
        repository: _StubRideRepository(ride, weather: ok()),
      );

      expect(find.byKey(keys.ride.weatherSection), findsOneWidget);
      expect(find.textContaining('Météo au départ de '), findsOneWidget);
      expect(find.textContaining('Ressenti'), findsOneWidget);
      // Ni le vent le long du parcours ni l'alerte pluie : ils vivent dans la
      // page du groupe (ledger `MOB-67`).
      expect(find.byKey(keys.ride.weatherExposure), findsNothing);
      expect(find.byKey(keys.ride.weatherAlongRoute), findsNothing);
      expect(find.textContaining('Pluie probable'), findsNothing);
      // « Prévision du … » et la source derrière ⓘ.
      expect(find.byKey(keys.ride.weatherForecastOf), findsOneWidget);
      expect(find.byKey(keys.ride.weatherSourceButton), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('une sortie sans groupe : la section Météo garde son vent et '
        'sa pluie', (WidgetTester tester) async {
      final RideDto ride = fixtureRide(groups: const <RideGroupDto>[]);
      final RideWeatherDto weather = fixtureWeather(
        status: 'OK',
        departure: fixtureConditions(),
        legs: <WeatherLegDto>[fixtureLeg(groupId: null, rainAlert: _rain70)],
      );
      await open(
        tester,
        ride,
        height: 4000,
        repository: _StubRideRepository(ride, weather: weather),
      );

      expect(find.byKey(keys.ride.weatherSection), findsOneWidget);
      expect(find.byKey(keys.ride.weatherExposure), findsOneWidget);
      expect(
        find.textContaining('Pluie probable (70 %)', findRichText: true),
        findsWidgets,
      );
      expect(tester.takeException(), isNull);
    });

    testWidgets('une sortie à un groupe déroule le leg de son groupe, frise '
        'repliée', (WidgetTester tester) async {
      final RideDto ride = fixtureRide();
      await open(
        tester,
        ride,
        height: 4000,
        repository: _StubRideRepository(ride, weather: ok()),
      );

      expect(find.byKey(keys.ride.weatherSection), findsOneWidget);
      // Un seul « Météo au départ ».
      expect(find.textContaining('Météo au départ de '), findsOneWidget);
      expect(
        find.textContaining('Pluie probable (70 %)', findRichText: true),
        findsWidgets,
      );
      expect(find.text('Exposition au vent'), findsOneWidget);
      expect(find.byKey(keys.ride.weatherExposure), findsOneWidget);
      expect(find.byKey(keys.ride.weatherCheckpoint(0)), findsNothing);

      await tester.tap(find.byKey(keys.ride.weatherAlongRoute));
      for (int i = 0; i < 4; i++) {
        await tester.pump(const Duration(milliseconds: 100));
      }
      expect(find.byKey(keys.ride.weatherCheckpoint(0)), findsOneWidget);
      expect(find.byKey(keys.ride.weatherCheckpoint(2)), findsOneWidget);
      // Ni carte de groupe, ni sa ligne météo courte.
      expect(find.byKey(keys.ride.groupWeatherLine('g1')), findsNothing);
      expect(tester.takeException(), isNull);
    });

    testWidgets('une sortie à un groupe ne prête pas le leg d\'un autre', (
      WidgetTester tester,
    ) async {
      final RideDto ride = fixtureRide();
      await open(
        tester,
        ride,
        height: 4000,
        repository: _StubRideRepository(
          ride,
          weather: fixtureWeather(
            status: 'OK',
            departure: fixtureConditions(),
            legs: <WeatherLegDto>[fixtureLeg(groupId: 'other')],
          ),
        ),
      );

      expect(find.byKey(keys.ride.weatherSection), findsOneWidget);
      expect(find.byKey(keys.ride.weatherExposure), findsNothing);
      expect(find.byKey(keys.ride.weatherAlongRoute), findsNothing);
    });

    testWidgets('la carte d\'un groupe porte sa ligne météo', (
      WidgetTester tester,
    ) async {
      final RideDto ride = twoGroups();
      await open(
        tester,
        ride,
        repository: _StubRideRepository(ride, weather: ok()),
      );
      await scrollToGroups(tester);

      expect(find.byKey(keys.ride.groupWeatherLine('g1')), findsOneWidget);
      expect(
        find.descendant(
          of: find.byKey(keys.ride.groupWeatherLine('g1')),
          matching: find.textContaining('Pluie 70\u00a0% vers'),
        ),
        findsOneWidget,
      );
    });

    testWidgets('une sortie solo : la prévision et sa source au pied de la '
        'section', (WidgetTester tester) async {
      final RideDto ride = fixtureRide();
      await open(
        tester,
        ride,
        height: 4000,
        repository: _StubRideRepository(ride, weather: ok()),
      );

      expect(find.byKey(keys.ride.weatherForecastOf), findsOneWidget);
      expect(find.byKey(keys.ride.weatherSourceButton), findsOneWidget);
    });

    group('pendant le chargement', () {
      final Finder weatherSkeleton = find.byWidgetPredicate(
        (Widget w) => w is PdlSkeleton && w.height == 96,
      );

      Future<void> openLoading(
        WidgetTester tester,
        RideDto ride, {
        double? height,
      }) => open(
        tester,
        ride,
        height: height,
        repository: _StubRideRepository(ride)..weatherNeverCompletes = true,
      );

      testWidgets('plusieurs groupes : l\'attente de la section', (
        WidgetTester tester,
      ) async {
        await openLoading(tester, twoGroups(), height: 6000);

        expect(find.byKey(keys.ride.weatherLoading), findsOneWidget);
        expect(find.byKey(keys.ride.weatherSection), findsNothing);
        expect(weatherSkeleton, findsNothing);
      });

      testWidgets('une sortie solo : l\'attente de la section', (
        WidgetTester tester,
      ) async {
        await openLoading(tester, fixtureRide(), height: 4000);

        expect(find.byKey(keys.ride.weatherLoading), findsOneWidget);
        expect(find.byKey(keys.ride.weatherSection), findsNothing);
      });
    });

    testWidgets('plusieurs groupes : STALE se signale par un bandeau', (
      WidgetTester tester,
    ) async {
      final RideDto ride = twoGroups();
      await open(
        tester,
        ride,
        height: 6000,
        repository: _StubRideRepository(ride, weather: ok(status: 'STALE')),
      );

      expect(find.byKey(keys.ride.weatherSection), findsOneWidget);
      expect(
        find.textContaining('Prévision ancienne', findRichText: true),
        findsWidgets,
      );
    });

    testWidgets('une sortie solo : STALE se signale par un bandeau', (
      WidgetTester tester,
    ) async {
      final RideDto ride = fixtureRide();
      await open(
        tester,
        ride,
        height: 4000,
        repository: _StubRideRepository(ride, weather: ok(status: 'STALE')),
      );

      expect(find.byKey(keys.ride.weatherSection), findsOneWidget);
      expect(
        find.textContaining('Prévision ancienne', findRichText: true),
        findsWidgets,
      );
    });

    testWidgets('toucher la carte d\'un groupe ouvre sa vue, sur place '
        '(MOB-244)', (WidgetTester tester) async {
      final RideDto ride = twoGroups();
      final GoRouter router = GoRouter(
        routes: <RouteBase>[
          GoRoute(
            path: '/',
            builder: (BuildContext _, GoRouterState _) =>
                RideDetailPage(teamSlug: ride.team.slug, rideSlug: ride.slug),
          ),
        ],
      );
      addTearDown(router.dispose);
      await tester.pumpWidget(
        ProviderScope(
          retry: (int _, Object _) => null,
          overrides: [
            sharedPreferencesProvider.overrideWithValue(prefs),
            rideRepositoryProvider.overrideWithValue(
              _StubRideRepository(ride, weather: ok())
                ..permissions = permissionsFor(member: true),
            ),
            teamRepositoryProvider.overrideWithValue(
              _StubTeamRepository(member: true),
            ),
            participantRepositoryProvider.overrideWithValue(
              _StubParticipants(),
            ),
          ],
          child: MaterialApp.router(
            theme: PedalonsTheme.build(Brightness.light),
            routerConfig: router,
          ),
        ),
      );
      for (int i = 0; i < 4; i++) {
        await tester.pump(const Duration(milliseconds: 10));
      }
      await tester.ensureVisible(
        find.byKey(keys.ride.group('g1'), skipOffstage: false),
      );
      await tester.pump();

      await tester.tap(find.byKey(keys.ride.group('g1')));
      for (int i = 0; i < 6; i++) {
        await tester.pump(const Duration(milliseconds: 100));
      }

      // Toujours la même page, sans navigation : la vue du groupe.
      expect(router.routerDelegate.currentConfiguration.uri.path, '/');
      expect(find.byKey(keys.rideGroup.departureBlock), findsOneWidget);
      expect(find.byKey(keys.ride.group('g1')), findsNothing);
      expect(
        tester
            .widget<PdlChip>(find.byKey(keys.rideGroup.groupChip('g1')))
            .selected,
        isTrue,
      );
      expect(tester.takeException(), isNull);
    });

    // MOB-286 : un brouillon n'a pas de météo de sortie (`OUT_OF_RANGE`) ; sa
    // page montre la prévision au départ, à qui peut le modifier.
    group('la météo au départ d\'un brouillon (MOB-286)', () {
      final RideDto draft = fixtureRide(status: 'DRAFT').copyWith(
        startPlace: const PlaceDetailDto(
          id: 'p1',
          name: 'Place Stan',
          startPlace: true,
          endPlace: false,
          geometry: GeoJsonPoint(
            type: GeoJsonPointTypeType.point,
            coordinates: <double>[6.18, 48.69],
          ),
        ),
      );

      Future<_FakeWeatherClient> openDraft(
        WidgetTester tester, {
        bool canEdit = true,
        RideDto? ride,
        String status = 'OK',
      }) async {
        final _FakeWeatherClient client = _FakeWeatherClient(status);
        final RideDto r = ride ?? draft;
        await open(
          tester,
          r,
          height: 4000,
          weatherClient: client,
          repository: _StubRideRepository(r)
            ..permissions = permissionsFor(
              member: true,
              role: canEdit ? 'ORGANIZER' : 'MEMBER',
            ),
        );
        await tester.pump();
        await tester.pump();
        return client;
      }

      testWidgets('au lieu de départ, à l\'heure de la sortie', (
        WidgetTester tester,
      ) async {
        final _FakeWeatherClient client = await openDraft(tester);

        expect(find.byKey(keys.ride.draftWeather), findsOneWidget);
        expect(find.byKey(keys.ride.draftWeatherHint), findsOneWidget);
        expect(
          find.byKey(keys.rideGroup.departureWeatherTitle),
          findsOneWidget,
        );
        expect(find.textContaining('Météo au départ'), findsWidgets);
        expect(client.calls, hasLength(1));
        expect(client.calls.single.teamSlug, 'n-peloton');
        expect(client.calls.single.lat, 48.69);
        expect(client.calls.single.lon, 6.18);
        expect(client.calls.single.at, '2099-07-29T19:30:00Z');
      });

      testWidgets(
        'sans lieu de départ : le début du parcours du premier groupe',
        (WidgetTester tester) async {
          final RideDto ride = fixtureRide(
            status: 'DRAFT',
            groups: <RideGroupDto>[fixtureGroup(routeSlug: 'col-de-la-croix')],
          );
          final _FakeWeatherClient client = _FakeWeatherClient('OK');
          await open(
            tester,
            ride,
            height: 4000,
            weatherClient: client,
            routes: <RouteDetailDto>[
              fixtureRouteDetail().copyWith(
                start: const GeoJsonPoint(
                  type: GeoJsonPointTypeType.point,
                  coordinates: <double>[5.5, 45.5],
                ),
              ),
            ],
            repository: _StubRideRepository(ride)
              ..permissions = permissionsFor(member: true, role: 'ORGANIZER'),
          );
          await tester.pump();
          await tester.pump();

          expect(client.calls, hasLength(1));
          expect(client.calls.single.lat, 45.5);
          expect(client.calls.single.lon, 5.5);
          expect(find.byKey(keys.ride.draftWeatherHint), findsOneWidget);
          expect(find.textContaining('Col de la Croix'), findsWidgets);
        },
      );

      testWidgets('sans droit de modification, rien n\'est demandé', (
        WidgetTester tester,
      ) async {
        final _FakeWeatherClient client = await openDraft(
          tester,
          canEdit: false,
        );

        expect(find.byKey(keys.ride.draftWeather), findsNothing);
        expect(client.calls, isEmpty);
      });

      testWidgets('une sortie publiée n\'a pas ce bloc', (
        WidgetTester tester,
      ) async {
        final _FakeWeatherClient client = await openDraft(
          tester,
          ride: fixtureRide(),
        );

        expect(find.byKey(keys.ride.draftWeather), findsNothing);
        expect(client.calls, isEmpty);
      });

      testWidgets('sans lieu de départ ni parcours, rien', (
        WidgetTester tester,
      ) async {
        final _FakeWeatherClient client = await openDraft(
          tester,
          ride: fixtureRide(status: 'DRAFT'),
        );

        expect(find.byKey(keys.ride.draftWeather), findsNothing);
        expect(client.calls, isEmpty);
      });

      testWidgets('UNAVAILABLE : « Réessayer » relit', (
        WidgetTester tester,
      ) async {
        final _FakeWeatherClient client = await openDraft(
          tester,
          status: 'UNAVAILABLE',
        );

        // Trois relectures espacées, puis « indisponible ».
        expect(client.calls, hasLength(4));
        expect(find.byKey(keys.ride.weatherUnavailable), findsOneWidget);
        await tester.tap(find.byKey(keys.ride.weatherRetryButton));
        await tester.pump();
        // Le geste se voit : l'attente reprend pendant les relectures.
        expect(find.byKey(keys.ride.draftWeatherPending), findsOneWidget);
        for (int i = 0; i < 6; i++) {
          await tester.pump(const Duration(milliseconds: 10));
        }
        expect(client.calls, hasLength(8));
        expect(find.byKey(keys.ride.weatherUnavailable), findsOneWidget);
      });
    });

    testWidgets('UNAVAILABLE propose de réessayer, et réessaie', (
      WidgetTester tester,
    ) async {
      final RideDto ride = fixtureRide();
      final _StubRideRepository repository = _StubRideRepository(
        ride,
        weather: fixtureWeather(status: 'UNAVAILABLE'),
      );
      await open(tester, ride, repository: repository, height: 4000);

      expect(find.byKey(keys.ride.weatherSection), findsOneWidget);
      expect(find.byKey(keys.ride.weatherUnavailable), findsOneWidget);
      final int before = repository.weatherCalls;
      await tester.tap(find.byKey(keys.ride.weatherRetryButton));
      await tester.pump();
      await tester.pump();
      expect(repository.weatherCalls, before + 1);
    });

    testWidgets('un échec de l\'appel se lit comme UNAVAILABLE', (
      WidgetTester tester,
    ) async {
      final RideDto ride = fixtureRide();
      final _StubRideRepository repository = _StubRideRepository(ride)
        ..weatherError = Exception('réseau');
      await open(tester, ride, repository: repository, height: 4000);

      expect(find.byKey(keys.ride.weatherUnavailable), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('NOT_YET_AVAILABLE donne la date d\'ouverture', (
      WidgetTester tester,
    ) async {
      final RideDto ride = fixtureRide();
      await open(
        tester,
        ride,
        height: 4000,
        repository: _StubRideRepository(
          ride,
          weather: fixtureWeather(
            status: 'NOT_YET_AVAILABLE',
            availableFrom: '2099-07-22T19:30:00Z',
          ),
        ),
      );

      expect(find.byKey(keys.ride.weatherNotYetAvailable), findsOneWidget);
      expect(
        find.textContaining(
          'Prévision disponible à partir du',
          findRichText: true,
        ),
        findsWidgets,
      );
    });

    testWidgets('NOT_YET_AVAILABLE sans date : la règle des sept jours', (
      WidgetTester tester,
    ) async {
      final RideDto ride = fixtureRide();
      await open(
        tester,
        ride,
        height: 4000,
        repository: _StubRideRepository(
          ride,
          weather: fixtureWeather(status: 'NOT_YET_AVAILABLE'),
        ),
      );

      expect(find.byKey(keys.ride.weatherNotYetAvailable), findsOneWidget);
      expect(
        find.textContaining(
          'La météo sera disponible sept jours avant le départ.',
          findRichText: true,
        ),
        findsWidgets,
      );
    });

    testWidgets('NO_LOCATION pour un membre : le titre et une ligne, pas le '
        'mot aux organisateurs', (WidgetTester tester) async {
      final RideDto ride = fixtureRide();
      await open(
        tester,
        ride,
        role: 'MEMBER',
        height: 4000,
        repository: _StubRideRepository(
          ride,
          weather: fixtureWeather(status: 'NO_LOCATION'),
        ),
      );

      expect(find.byKey(keys.ride.weatherNoLocation), findsNothing);
      expect(find.byKey(keys.ride.weatherSection), findsOneWidget);
      expect(find.byKey(keys.ride.weatherEmpty), findsOneWidget);
    });

    testWidgets('NO_LOCATION : un mot pour l\'organisateur', (
      WidgetTester tester,
    ) async {
      final RideDto ride = fixtureRide();
      await open(
        tester,
        ride,
        role: 'ORGANIZER',
        height: 4000,
        repository: _StubRideRepository(
          ride,
          weather: fixtureWeather(status: 'NO_LOCATION'),
        ),
      );

      expect(find.byKey(keys.ride.weatherNoLocation), findsOneWidget);
    });

    // La seule règle de fin : la réponse du serveur (ledger `API-183`).
    testWidgets('OUT_OF_RANGE : plus de section Météo du tout', (
      WidgetTester tester,
    ) async {
      final RideDto ride = fixtureRide();
      final _StubRideRepository repository = _StubRideRepository(
        ride,
        weather: fixtureWeather(),
      );
      await open(tester, ride, height: 4000, repository: repository);

      expect(find.byKey(keys.ride.weatherBlock), findsNothing);
      expect(find.byKey(keys.ride.weatherSection), findsNothing);
      expect(repository.weatherCalls, greaterThan(0));
      expect(tester.takeException(), isNull);
    });

    for (final String status in <String>['SOMETHING_NEW']) {
      testWidgets('$status : le titre « Météo » et une ligne d\'explication', (
        WidgetTester tester,
      ) async {
        final RideDto ride = fixtureRide();
        await open(
          tester,
          ride,
          height: 4000,
          repository: _StubRideRepository(
            ride,
            weather: fixtureWeather(status: status),
          ),
        );

        expect(find.byKey(keys.ride.weatherSection), findsOneWidget);
        expect(
          find.text('Aucune prévision n\'est à afficher pour cette sortie.'),
          findsOneWidget,
        );
        expect(find.byKey(keys.ride.weatherUnavailable), findsNothing);
        expect(tester.takeException(), isNull);
      });
    }

    // Aucune règle de date dans l'app : passé son arrivée estimée, une sortie
    // que le serveur prévoit encore garde sa météo (ledger `API-183`).
    testWidgets('une sortie passée que le serveur prévoit encore la garde', (
      WidgetTester tester,
    ) async {
      final RideDto ride = pastSolo();
      final _StubRideRepository repository = _StubRideRepository(
        ride,
        weather: ok(),
      );
      await open(tester, ride, repository: repository, height: 4000);

      expect(find.byKey(keys.ride.weatherBlock), findsOneWidget);
      expect(repository.weatherCalls, greaterThan(0));
    });

    testWidgets('une sortie en cours garde sa météo', (
      WidgetTester tester,
    ) async {
      final RideDto ride = fixtureRide(
        dateTime: '2026-10-11T06:00:00Z',
        groups: <RideGroupDto>[fixtureGroup(startAt: '2026-10-11T06:00:00Z')],
      );
      final _StubRideRepository repository = _StubRideRepository(
        ride,
        weather: ok(),
      );
      await open(
        tester,
        ride,
        repository: repository,
        height: 4000,
        now: DateTime.utc(2026, 10, 11, 7),
      );

      expect(repository.weatherCalls, 1);
      expect(find.byKey(keys.ride.weatherSection), findsOneWidget);
    });

    testWidgets('le pull-to-refresh reprend aussi la météo', (
      WidgetTester tester,
    ) async {
      final RideDto ride = fixtureRide();
      final _StubRideRepository repository = _StubRideRepository(
        ride,
        weather: ok(),
      );
      // `PdlRefresh` attend sa secousse avant de rafraîchir : sans réponse du
      // canal de la plateforme, elle n'arrive jamais.
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(
            SystemChannels.platform,
            (MethodCall _) async => null,
          );
      addTearDown(
        () => TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
            .setMockMethodCallHandler(SystemChannels.platform, null),
      );
      await open(tester, ride, repository: repository);
      final int before = repository.weatherCalls;

      // Le geste lui-même est l'affaire de `pdl_refresh_test.dart` ; ici, ce
      // qu'il déclenche.
      unawaited(
        tester
            .state<RefreshIndicatorState>(find.byType(RefreshIndicator))
            .show(),
      );
      for (int i = 0; i < 20; i++) {
        await tester.pump(const Duration(milliseconds: 100));
      }

      expect(repository.rideCalls, greaterThan(1));
      expect(repository.weatherCalls, greaterThan(before));
    });
  });

  // ─────────────────────────────────── sortie solo (ledgers MOB-69, MOB-134)

  group('sortie à un seul groupe', () {
    RideWeatherDto ok() => fixtureWeather(
      status: 'OK',
      departure: fixtureConditions(),
      fetchedAt: '2099-07-29T17:00:00Z',
      legs: <WeatherLegDto>[fixtureLeg()],
    );

    testWidgets('ni carte de groupe ni barre d\'action : le détail est la '
        'page du groupe', (WidgetTester tester) async {
      await open(tester, fixtureRide(), height: 4000);

      expect(find.byType(RideGroupCard), findsNothing);
      expect(find.text('Groupes'), findsNothing);
      expect(find.byType(PdlActionBar), findsNothing);
      expect(find.byKey(keys.ride.participantsSection), findsOneWidget);
      // « Voir toutes les personnes inscrites » est dans la section.
      expect(
        inParticipants(find.byKey(keys.rideGroup.viewAllParticipants)),
        findsOneWidget,
      );
      // Plus de « Voir la liste » de l'ancien bloc méta.
      expect(find.byKey(keys.ride.participantsButton), findsNothing);
    });

    // Une sortie solo n'a pas de page de groupe : sa pratique se lit ici
    // (ledger `MOB-199`, trouvé en recette iOS).
    testWidgets('la pratique du groupe se lit en pastille', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        fixtureRide(groups: <RideGroupDto>[fixtureGroup(practice: 'MTB')]),
        height: 4000,
      );
      expect(find.byKey(keys.ride.groupPracticeBadge('g1')), findsOneWidget);
    });

    testWidgets('sans pratique, pas de pastille', (WidgetTester tester) async {
      await open(tester, fixtureRide(), height: 4000);
      expect(find.byKey(keys.ride.groupPracticeBadge('g1')), findsNothing);
    });

    // Vu en recette Android (ledger `WEB-253`) : la carte et la page d'un groupe
    // le disaient, pas l'écran qui en tient lieu.
    testWidgets('sans parcours, elle dit « Parcours à venir »', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        fixtureRide(groups: <RideGroupDto>[fixtureGroup(routeSlug: null)]),
        height: 4000,
      );
      expect(find.byKey(keys.ride.routePending), findsOneWidget);
      expect(find.text('Parcours à venir'), findsOneWidget);
    });

    testWidgets('avec son parcours, ou terminée, elle n\'en attend pas', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        fixtureRide(groups: <RideGroupDto>[fixtureGroup(routeSlug: 'court')]),
        height: 4000,
      );
      expect(find.byKey(keys.ride.routePending), findsNothing);
      await open(tester, pastSolo(), height: 4000);
      expect(find.byKey(keys.ride.routePending), findsNothing);
    });

    testWidgets('une seule heure à l\'écran : celle du groupe', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        fixtureRide(
          dateTime: '2026-10-11T05:30:00Z',
          groups: <RideGroupDto>[fixtureGroup(startAt: '2026-10-11T06:00:00Z')],
        ),
      );

      // 06:00 UTC, à Paris en octobre : 08:00.
      expect(inBlock(find.text('Départ 08:00')), findsOneWidget);
      expect(find.text('Départ 07:30'), findsNothing);
      expect(inBlock(find.textContaining('Votre groupe')), findsNothing);
    });

    testWidgets('les tuiles du groupe, et son arrivée estimée dans le bloc', (
      WidgetTester tester,
    ) async {
      final RideDto ride = fixtureRide();
      await open(
        tester,
        ride,
        repository: _StubRideRepository(ride, weather: ok()),
      );

      final Finder tiles = find.byKey(keys.ride.statTiles);
      for (final String label in <String>[
        'Distance',
        'Dénivelé positif',
        'Vitesse moyenne',
      ]) {
        expect(
          find.descendant(of: tiles, matching: find.text(label)),
          findsOneWidget,
        );
      }
      expect(inBlock(find.textContaining('Arrivée estimée')), findsOneWidget);
    });

    testWidgets('« Rejoindre » dans le bloc de départ, sans confirmation ; '
        'les places dans « Personnes inscrites »', (WidgetTester tester) async {
      final RideDto ride = fixtureRide();
      final _StubRideRepository repository = _StubRideRepository(ride);
      await open(tester, ride, repository: repository, height: 4000);

      expect(inParticipants(find.text('3/16')), findsOneWidget);
      expect(inParticipants(find.text('13 places restantes')), findsOneWidget);

      await tester.tap(inBlock(find.byKey(keys.rideGroup.joinButton)));
      await tester.pump();
      await tester.pump();

      expect(repository.joined, <String>['g1']);
    });

    testWidgets('un refus de « Rejoindre » pose son bandeau au-dessus du bloc '
        'de départ, à l\'écran', (WidgetTester tester) async {
      final RideDto ride = fixtureRide();
      final _StubRideRepository repository = _StubRideRepository(ride)
        ..joinError = DioException(
          requestOptions: RequestOptions(path: '/'),
          type: DioExceptionType.badResponse,
          response: Response<Map<String, dynamic>>(
            requestOptions: RequestOptions(path: '/'),
            statusCode: 409,
            data: <String, dynamic>{'code': 'GROUP_FULL'},
          ),
        );
      await open(tester, ride, repository: repository);

      await tester.tap(find.byKey(keys.rideGroup.joinButton));
      for (int i = 0; i < 10; i++) {
        await tester.pump(const Duration(milliseconds: 100));
      }

      final Finder banner = find.byKey(keys.ride.registrationFailure);
      expect(banner, findsOneWidget);
      final Rect shown = tester.getRect(banner);
      final Size screen =
          tester.view.physicalSize / tester.view.devicePixelRatio;
      expect(shown.top, greaterThanOrEqualTo(0));
      expect(shown.bottom, lessThanOrEqualTo(screen.height));
      expect(
        shown.top,
        lessThan(tester.getTopLeft(find.byKey(keys.ride.departureBlock)).dy),
      );
    });

    testWidgets(
      '« Rejoindre » hors ligne : le bandeau et la fiche restent, pas '
      'd\'écran d\'erreur (MOB-293)',
      (WidgetTester tester) async {
        final RideDto ride = fixtureRide();
        final _StubRideRepository repository = _StubRideRepository(ride);
        await open(tester, ride, repository: repository);
        final DioException offline = DioException(
          requestOptions: RequestOptions(path: '/'),
          type: DioExceptionType.connectionError,
        );
        repository
          ..joinError = offline
          ..rideError = offline;

        await tester.tap(find.byKey(keys.rideGroup.joinButton));
        for (int i = 0; i < 10; i++) {
          await tester.pump(const Duration(milliseconds: 100));
        }

        expect(repository.rideCalls, 2, reason: 'la relecture a eu lieu');
        expect(find.byKey(keys.ride.registrationFailure), findsOneWidget);
        expect(find.byKey(keys.ride.departureBlock), findsOneWidget);
        expect(find.byKey(keys.rideGroup.joinButton), findsOneWidget);
        expect(find.byType(PdlEmptyState), findsNothing);
      },
    );

    testWidgets('inscrit : « J\'y vais » dans le bloc, « Quitter le groupe » '
        'au pied de « Personnes inscrites »', (WidgetTester tester) async {
      final RideDto ride = fixtureRide(
        registered: true,
        registeredGroupId: 'g1',
        groups: <RideGroupDto>[fixtureGroup(registered: true)],
      );
      final _StubRideRepository repository = _StubRideRepository(ride);
      await open(tester, ride, repository: repository, height: 4000);

      expect(find.byKey(keys.rideGroup.joinButton), findsNothing);
      expect(inBlock(find.byKey(keys.rideGroup.goingBadge)), findsOneWidget);
      final Finder leave = inParticipants(
        find.byKey(keys.rideGroup.leaveButton),
      );
      expect(leave, findsOneWidget);
      await tester.tap(leave);
      await tester.pump();
      await tester.pump();

      expect(repository.left, <String>['g1']);
    });

    testWidgets('le groupe parti, inscrit : « J\'y vais » et « Quitter le '
        'groupe » restent', (WidgetTester tester) async {
      await open(
        tester,
        fixtureRide(
          dateTime: '2026-10-11T06:00:00Z',
          registered: true,
          registeredGroupId: 'g1',
          groups: <RideGroupDto>[
            fixtureGroup(registered: true, startAt: '2026-10-11T06:00:00Z'),
          ],
        ),
        now: DateTime.utc(2026, 10, 11, 7),
        height: 4000,
      );

      expect(find.byKey(keys.rideGroup.goingBadge), findsOneWidget);
      expect(find.byKey(keys.rideGroup.leaveButton), findsOneWidget);
      expect(find.byKey(keys.rideGroup.joinButton), findsNothing);
    });

    testWidgets('le groupe parti, pas inscrit : plus de « Rejoindre »', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        fixtureRide(
          dateTime: '2026-10-11T06:00:00Z',
          groups: <RideGroupDto>[fixtureGroup(startAt: '2026-10-11T06:00:00Z')],
        ),
        now: DateTime.utc(2026, 10, 11, 7),
      );

      expect(find.byKey(keys.rideGroup.joinButton), findsNothing);
      expect(find.byKey(keys.rideGroup.goingBadge), findsNothing);
    });

    testWidgets('un groupe complet : « Complet », aucun bouton', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        fixtureRide(
          groups: <RideGroupDto>[
            fixtureGroup(full: true, countParticipants: 16),
          ],
        ),
      );

      expect(find.byKey(keys.rideGroup.fullBadge), findsOneWidget);
      expect(find.byKey(keys.rideGroup.joinButton), findsNothing);
    });

    for (final (String label, RideDto ride, bool member)
        in <(String, RideDto, bool)>[
          ('un non-membre', fixtureRide(), false),
          ('une sortie passée', pastSolo(), true),
          (
            'une sortie annulée',
            fixtureRide(
              status: 'CANCELLED',
              registered: true,
              registeredGroupId: 'g1',
              groups: <RideGroupDto>[fixtureGroup(registered: true)],
            ),
            true,
          ),
        ]) {
      testWidgets('$label : aucun bouton d\'inscription', (
        WidgetTester tester,
      ) async {
        await open(tester, ride, member: member, height: 4000);

        expect(find.byKey(keys.rideGroup.joinButton), findsNothing);
        expect(find.byKey(keys.rideGroup.leaveButton), findsNothing);
        expect(find.byKey(keys.rideGroup.goingBadge), findsNothing);
        expect(find.text('Rejoindre'), findsNothing);
        expect(tester.takeException(), isNull);
      });
    }

    testWidgets('capitaine nul : rien, jamais de repli', (
      WidgetTester tester,
    ) async {
      await open(tester, fixtureRide(), height: 4000);

      expect(find.byKey(keys.ride.participantsSection), findsOneWidget);
      expect(find.byKey(keys.rideGroup.leader), findsNothing);
      expect(find.text('CAPITAINE'), findsNothing);
    });

    testWidgets('une personne capitaine : son nom et le badge', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        fixtureRide(
          groups: <RideGroupDto>[
            fixtureGroup(
              leader: const PublicUserDto(id: 'l1', displayName: 'Léa'),
            ),
          ],
        ),
        height: 4000,
      );

      expect(inParticipants(find.byKey(keys.rideGroup.leader)), findsOneWidget);
      expect(find.text('Léa'), findsOneWidget);
      expect(find.text('CAPITAINE'), findsOneWidget);
    });

    testWidgets('les visages du groupe ouvrent la feuille du groupe', (
      WidgetTester tester,
    ) async {
      await open(tester, fixtureRide(), height: 4000);

      await tester.tap(find.byKey(keys.rideGroup.participantsAvatars));
      for (int i = 0; i < 6; i++) {
        await tester.pump(const Duration(milliseconds: 100));
      }

      expect(find.byType(ParticipantsSheet), findsOneWidget);
      expect(find.text('Membre 0'), findsWidgets);
    });

    testWidgets('un non-membre ne reçoit que le nombre : ni capitaine, ni '
        'visages, ni liste', (WidgetTester tester) async {
      await open(
        tester,
        fixtureRide(
          groups: <RideGroupDto>[
            fixtureGroup(
              leader: const PublicUserDto(id: 'l1', displayName: 'Léa'),
            ),
          ],
        ),
        member: false,
        height: 4000,
      );

      expect(inParticipants(find.text('3/16')), findsOneWidget);
      expect(find.byKey(keys.rideGroup.leader), findsNothing);
      expect(find.byKey(keys.rideGroup.participantsAvatars), findsNothing);
      expect(find.byKey(keys.rideGroup.viewAllParticipants), findsNothing);
      expect(find.text('Léa'), findsNothing);
    });
  });

  // ───────────────────────────── défilements (MOB-69, MOB-134 retouche 1)

  group('défilements', () {
    RideWeatherDto served() => fixtureWeather(
      status: 'OK',
      departure: fixtureConditions(),
      fetchedAt: '2099-07-29T17:00:00Z',
      legs: <WeatherLegDto>[fixtureLeg()],
    );

    testWidgets('toucher un point de la frise remonte jusqu\'à la carte ; le '
        'retoucher ôte le réticule sans défiler', (WidgetTester tester) async {
      final RideDto ride = fixtureRide(
        groups: <RideGroupDto>[fixtureGroup(routeSlug: 'court')],
      );
      await open(
        tester,
        ride,
        repository: _StubRideRepository(ride, weather: served()),
      );

      final Finder along = find.byKey(
        keys.ride.weatherAlongRoute,
        skipOffstage: false,
      );
      await tester.ensureVisible(along);
      await tester.pump();
      await tester.tap(along);
      for (int i = 0; i < 4; i++) {
        await tester.pump(const Duration(milliseconds: 100));
      }
      final Finder point = find.byKey(
        keys.ride.weatherCheckpoint(1),
        skipOffstage: false,
      );
      await tester.ensureVisible(point);
      await tester.pump();
      final Finder map = find.byType(RideGroupsMap, skipOffstage: false);
      // La frise à l'écran, la carte est loin au-dessus.
      expect(tester.getTopLeft(map).dy, lessThan(0));

      await tester.tap(point);
      for (int i = 0; i < 6; i++) {
        await tester.pump(const Duration(milliseconds: 100));
      }
      expect(map, findsOneWidget);
      expect(tester.widget<RideGroupsMap>(map).cursorDistance, isNotNull);
      final Size screen =
          tester.view.physicalSize / tester.view.devicePixelRatio;
      final double top = tester.getTopLeft(map).dy;
      expect(top, greaterThanOrEqualTo(0));
      expect(top, lessThan(screen.height));

      await tester.ensureVisible(point);
      await tester.pump();
      final ScrollPosition position = tester
          .state<ScrollableState>(find.byType(Scrollable).first)
          .position;
      final double offset = position.pixels;
      await tester.tap(point);
      for (int i = 0; i < 6; i++) {
        await tester.pump(const Duration(milliseconds: 100));
      }
      expect(position.pixels, offset);
      expect(find.byKey(keys.ride.weatherCheckpoint(1)), findsOneWidget);
    });
  });

  // ─────────────────── sortie solo : le mode « Météo » de la carte (MOB-94)

  group('sortie solo, mode « Météo » de la carte', () {
    final RideDto solo = fixtureRide(
      groups: <RideGroupDto>[fixtureGroup(routeSlug: 'court')],
    );
    const RideKey key = RideKey(teamSlug: 'n-peloton', rideSlug: 'np-665');

    RideWeatherDto served({String status = 'OK'}) => fixtureWeather(
      status: status,
      departure: fixtureConditions(),
      fetchedAt: '2099-07-29T17:00:00Z',
      legs: <WeatherLegDto>[fixtureLeg(status: status)],
    );

    /// Une page assez haute pour que la carte et sa puce soient construites :
    /// un `CustomScrollView` ne construit pas ce qu'il n'affiche pas, et un
    /// « rien » ne prouverait alors rien.
    void tall(WidgetTester tester) {
      tester.view.physicalSize = const Size(402 * 3, 4000 * 3);
      tester.view.devicePixelRatio = 3;
      addTearDown(tester.view.reset);
    }

    /// Le segment « Météo » de l'interrupteur unique (ledger `MOB-105`).
    Finder windSegment() => find.byKey(keys.routeDetail.colorByMode('wind'));

    ProviderContainer containerOf(WidgetTester tester) =>
        ProviderScope.containerOf(tester.element(find.byType(RideDetailPage)));

    testWidgets('une prévision : l\'interrupteur sous la carte, sur la pente '
        'par défaut', (WidgetTester tester) async {
      tall(tester);
      await open(
        tester,
        solo,
        repository: _StubRideRepository(solo, weather: served()),
      );

      final Finder toggle = find.byKey(keys.ride.mapColorBy);
      expect(toggle, findsOneWidget);
      expect(
        tester.widget<RideMapColorSwitch>(toggle).value,
        RouteColorBy.grade,
      );
      expect(
        containerOf(tester).read(rideMapColorModeProvider(key)),
        RouteColorBy.grade,
      );

      final Finder chip = windSegment();
      await tester.ensureVisible(chip);
      await tester.pump();
      await tester.tap(chip);
      await tester.pump();
      expect(
        containerOf(tester).read(rideMapColorModeProvider(key)),
        RouteColorBy.wind,
      );
      expect(
        tester.widget<RideMapColorSwitch>(toggle).value,
        RouteColorBy.wind,
      );

      // Difficulté, à côté de Météo, sur une sortie solo à un parcours
      // (ledger `WEB-247`).
      final Finder difficulty = find.byKey(
        keys.routeDetail.colorByMode('difficulty'),
      );
      expect(
        find.descendant(of: difficulty, matching: find.text('Difficulté')),
        findsOneWidget,
      );
      await tester.tap(difficulty);
      await tester.pump();
      expect(
        containerOf(tester).read(rideMapColorModeProvider(key)),
        RouteColorBy.difficulty,
      );
    });

    for (final String status in <String>[
      'NOT_YET_AVAILABLE',
      'UNAVAILABLE',
      'NO_LOCATION',
    ]) {
      testWidgets('$status : pas de « Météo »', (WidgetTester tester) async {
        tall(tester);
        await open(
          tester,
          solo,
          repository: _StubRideRepository(
            solo,
            weather: served(status: status),
          ),
        );
        expect(windSegment(), findsNothing);
      });
    }

    testWidgets('une sortie hors météo (OUT_OF_RANGE) : pas de « Météo »', (
      WidgetTester tester,
    ) async {
      tall(tester);
      final RideDto past = pastSolo();
      final _StubRideRepository repository = _StubRideRepository(
        past,
        weather: fixtureWeather(),
      );
      await open(tester, past, repository: repository);
      expect(windSegment(), findsNothing);
    });

    testWidgets('une sortie annulée : pas de « Météo »', (
      WidgetTester tester,
    ) async {
      tall(tester);
      final RideDto cancelled = fixtureRide(
        status: 'CANCELLED',
        groups: <RideGroupDto>[fixtureGroup(routeSlug: 'court')],
      );
      await open(
        tester,
        cancelled,
        repository: _StubRideRepository(cancelled, weather: served()),
      );
      expect(windSegment(), findsNothing);
    });

    testWidgets(
      'plusieurs groupes : pas de « Météo » sous la carte de la sortie',
      (WidgetTester tester) async {
        tall(tester);
        final RideDto two = fixtureRide(
          groups: <RideGroupDto>[
            fixtureGroup(id: 'g1', routeSlug: 'court'),
            fixtureGroup(id: 'g2', name: 'Cool', routeSlug: 'long'),
          ],
        );
        await open(
          tester,
          two,
          repository: _StubRideRepository(two, weather: served()),
        );
        expect(windSegment(), findsNothing);
      },
    );

    testWidgets('une prévision perdue au refetch ramène le mode sur la pente, '
        'il ne revient pas seul', (WidgetTester tester) async {
      tall(tester);
      final _StubRideRepository repository = _StubRideRepository(
        solo,
        weather: served(),
      );
      await open(tester, solo, repository: repository);
      final ProviderContainer container = containerOf(tester);
      container.read(rideMapColorModeProvider(key).notifier).state =
          RouteColorBy.wind;
      await tester.pump();

      repository.weather = served(status: 'UNAVAILABLE');
      container.invalidate(rideWeatherProvider(key));
      for (int i = 0; i < 4; i++) {
        await tester.pump(const Duration(milliseconds: 10));
      }
      expect(container.read(rideMapColorModeProvider(key)), RouteColorBy.grade);
      expect(windSegment(), findsNothing);

      // Revenue, la prévision rend « Météo », sans le choisir.
      repository.weather = served();
      container.invalidate(rideWeatherProvider(key));
      for (int i = 0; i < 4; i++) {
        await tester.pump(const Duration(milliseconds: 10));
      }
      expect(windSegment(), findsOneWidget);
      expect(container.read(rideMapColorModeProvider(key)), RouteColorBy.grade);
    });

    testWidgets('le choix survit tant que la page est montée', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        solo,
        repository: _StubRideRepository(solo, weather: served()),
      );
      final ProviderContainer container = containerOf(tester);
      container.read(rideMapColorModeProvider(key).notifier).state =
          RouteColorBy.wind;
      // La page défile : la carte et sa puce quittent l'écran.
      await tester.drag(find.byType(CustomScrollView), const Offset(0, -3000));
      for (int i = 0; i < 3; i++) {
        await tester.pump(const Duration(milliseconds: 10));
      }
      expect(container.read(rideMapColorModeProvider(key)), RouteColorBy.wind);
    });
  });

  // ─────── carte aux couleurs de ses couches : « Parcours | Météo »

  group('carte aux couleurs de ses couches (MOB-224)', () {
    const RideKey key = RideKey(teamSlug: 'n-peloton', rideSlug: 'np-665');

    void tall(WidgetTester tester) {
      tester.view.physicalSize = const Size(402 * 3, 4000 * 3);
      tester.view.devicePixelRatio = 3;
      addTearDown(tester.view.reset);
    }

    /// Un parcours au revêtement connu : le profil peut se colorer par lui.
    RouteDetailDto surfaced(String slug) => fixtureRouteDetail(slug: slug)
        .copyWith(
          tracks: <TrackDto>[
            TrackDto(
              line: GeoJsonLineString(
                type: GeoJsonLineStringTypeType.lineString,
                coordinates: <List<double>>[
                  for (int i = 0; i <= 10; i++)
                    <double>[5, 45 + i * 100 / 111195, 100.0 + i * 5, i * 100],
                ],
              ),
              climbs: const <ClimbDto>[],
              surfaceState: 'READY',
              surfaces: const <SurfaceSpanDto>[
                SurfaceSpanDto(from: 0, to: 400, surface: TrackSurface.paved),
                SurfaceSpanDto(
                  from: 400,
                  to: 1000,
                  surface: TrackSurface.gravel,
                ),
              ],
            ),
          ],
        );

    ProviderContainer containerOf(WidgetTester tester) =>
        ProviderScope.containerOf(tester.element(find.byType(RideDetailPage)));

    testWidgets('plusieurs parcours : « Parcours » choisi, Pente | Revêtement '
        'ouvrent un groupe (MOB-245) ; ni répartition du revêtement ; le '
        'profil à la pente', (WidgetTester tester) async {
      tall(tester);
      final RideDto two = fixtureRide(
        groups: <RideGroupDto>[
          fixtureGroup(id: 'g1', routeSlug: 'court'),
          fixtureGroup(id: 'g2', name: 'Cool', routeSlug: 'long'),
        ],
      );
      await open(
        tester,
        two,
        repository: _StubRideRepository(two),
        routes: <RouteDetailDto>[surfaced('court'), surfaced('long')],
      );

      // Sur « Tous », les calques d'un parcours sont à côté de « Parcours »,
      // qui reste choisi : la carte garde une couleur par couche.
      final RouteColorModeSwitch toggle = tester.widget<RouteColorModeSwitch>(
        find.byType(RouteColorModeSwitch),
      );
      expect(toggle.onRoutes, isNotNull);
      expect(toggle.value, isNull);
      expect(toggle.modes, <RouteColorBy>[
        RouteColorBy.grade,
        RouteColorBy.surface,
      ]);
      expect(find.byKey(keys.routeDetail.surfaceSection), findsNothing);
      expect(find.byKey(keys.routeDetail.traceScale), findsOneWidget);
      expect(
        tester
            .widget<PdlElevationProfile>(find.byType(PdlElevationProfile))
            .barColors,
        everyElement(MapPalette.light.slopeColor(5)),
      );
    });

    testWidgets(
      'sortie solo à un seul parcours : un seul interrupteur, sous la '
      'carte, partagé',
      (WidgetTester tester) async {
        tall(tester);
        final RideDto solo = fixtureRide(
          groups: <RideGroupDto>[fixtureGroup(routeSlug: 'court')],
        );
        await open(
          tester,
          solo,
          repository: _StubRideRepository(solo),
          routes: <RouteDetailDto>[surfaced('court')],
        );

        final Finder toggle = find.byKey(keys.ride.mapColorBy);
        expect(toggle, findsOneWidget);
        final Finder surface = find.descendant(
          of: toggle,
          matching: find.byKey(keys.routeDetail.colorByMode('surface')),
        );
        await tester.ensureVisible(surface);
        await tester.pump();
        await tester.tap(surface);
        await tester.pump();
        expect(
          containerOf(tester).read(rideMapColorModeProvider(key)),
          RouteColorBy.surface,
        );
      },
    );
  });

  group('le bouton « GPS » (MOB-134, lot 4)', () {
    void tall(WidgetTester tester) {
      tester.view.physicalSize = const Size(402 * 3, 4000 * 3);
      tester.view.devicePixelRatio = 3;
      addTearDown(tester.view.reset);
    }

    RouteDetailDto withGpx(String slug) =>
        fixtureRouteDetail(slug: slug).copyWith(
          media: const MediaDto(
            markdown: '',
            assets: AssetsDto(
              images: <AssetDto>[],
              attachments: <AssetDto>[],
              gpx: AssetDto(
                id: 'a-gpx',
                fileName: 'court.gpx',
                contentType: 'application/gpx+xml',
                url: '/api/download/public/court.gpx',
              ),
            ),
          ),
        );

    Future<void> openSheet(WidgetTester tester, Key gps) async {
      await tester.ensureVisible(find.byKey(gps));
      await tester.pump();
      await tester.tap(find.byKey(gps));
      for (int i = 0; i < 10; i++) {
        await tester.pump(const Duration(milliseconds: 50));
      }
    }

    testWidgets('l\'en-tête porte « GPS » pour son groupe, qui ouvre la '
        'feuille nommant le groupe (MOB-184)', (WidgetTester tester) async {
      tall(tester);
      final RideDto two = fixtureRide(
        dateTime: '2099-07-29T19:30:00Z',
        registered: true,
        registeredGroupId: 'g1',
        groups: <RideGroupDto>[
          fixtureGroup(id: 'g1', routeSlug: 'court', registered: true),
          fixtureGroup(id: 'g2', name: 'Cool', routeSlug: 'sans-trace'),
        ],
      );
      await open(
        tester,
        two,
        repository: _StubRideRepository(two),
        routes: <RouteDetailDto>[withGpx('court')],
      );

      expect(find.byKey(keys.ride.gps), findsOneWidget);

      await openSheet(tester, keys.ride.gps);
      expect(find.byKey(keys.gpsSheet.sheet), findsOneWidget);
      expect(
        tester.widget<Text>(find.byKey(keys.gpsSheet.subtitle)).data,
        'Chill Route Long · '
        '${AppFormatters.formatDistance(two.groups.first.distance!)}',
      );
      expect(find.byKey(keys.gpsSheet.gpxShare), findsOneWidget);
      expect(find.byKey(keys.gpsSheet.connectDevice), findsOneWidget);
    });

    for (final (String label, String dateTime, String status)
        in <(String, String, String)>[
          ('à venir', '2099-07-29T19:30:00Z', 'PUBLISHED'),
          ('terminée', '2020-07-29T19:30:00Z', 'PUBLISHED'),
          ('annulée', '2099-07-29T19:30:00Z', 'CANCELLED'),
        ]) {
      testWidgets('une sortie solo $label porte « GPS » sans inscription '
          '(WEB-286)', (WidgetTester tester) async {
        tall(tester);
        final RideDto notJoined = fixtureRide(
          dateTime: dateTime,
          groups: <RideGroupDto>[fixtureGroup(routeSlug: 'court')],
        ).copyWith(status: status);
        await open(
          tester,
          notJoined,
          repository: _StubRideRepository(notJoined),
          routes: <RouteDetailDto>[withGpx('court')],
        );
        expect(find.byKey(keys.ride.gps), findsOneWidget);
        await openSheet(tester, keys.ride.gps);
        expect(find.byKey(keys.gpsSheet.gpxShare), findsOneWidget);
      });
    }

    testWidgets('une sortie solo porte « GPS » dans son en-tête, jamais sous '
        'le profil (MOB-184)', (WidgetTester tester) async {
      tall(tester);
      final RideDto solo = fixtureRide(
        dateTime: '2099-07-29T19:30:00Z',
        registered: true,
        registeredGroupId: 'g1',
        groups: <RideGroupDto>[
          fixtureGroup(id: 'g1', routeSlug: 'court', registered: true),
        ],
      );
      await open(
        tester,
        solo,
        repository: _StubRideRepository(solo),
        routes: <RouteDetailDto>[withGpx('court')],
      );

      expect(find.byKey(keys.ride.gps), findsOneWidget);
      expect(
        find.descendant(
          of: find.byKey(keys.ride.routeSection),
          matching: find.byType(GpsButton),
        ),
        findsNothing,
      );
      await openSheet(tester, keys.ride.gps);
      expect(find.byKey(keys.gpsSheet.sheet), findsOneWidget);
      expect(find.byKey(keys.gpsSheet.gpxShare), findsOneWidget);
    });
  });
}

const WeatherRainAlertDto _rain70 = WeatherRainAlertDto(
  probability: 70,
  time: '2099-07-29T20:05:00Z',
  condition: 'RAIN',
  distance: 15000,
);
