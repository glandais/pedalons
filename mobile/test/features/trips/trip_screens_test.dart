import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/core/theme/map_colors.generated.dart';
import 'package:pedalons/core/theme/map_palette.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/config/paths.dart';
import 'package:pedalons/core/config/config_provider.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/features/places/data/places_repository.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/core/utils/formatters.dart';
import 'package:pedalons/features/comments/data/comment_repository.dart';
import 'package:pedalons/features/comments/presentation/widgets/comment_thread.dart';
import 'package:pedalons/features/rides/presentation/widgets/weather_section.dart';
import 'package:pedalons/features/routes/presentation/widgets/gps_button.dart';
import 'package:pedalons/features/routes/presentation/widgets/route_map.dart';
import 'package:pedalons/features/routes/presentation/widgets/trace_profile.dart';
import 'package:pedalons/features/routes/providers/route_detail_provider.dart';
import 'package:pedalons/features/teams/data/team_repository.dart';
import 'package:pedalons/features/trips/data/trip_repository.dart';
import 'package:pedalons/features/trips/presentation/pages/trip_detail_page.dart';
import 'package:pedalons/features/trips/presentation/widgets/stage_card.dart';
import 'package:pedalons/features/trips/presentation/widgets/trip_map.dart';
import 'package:pedalons/features/trips/presentation/widgets/trip_route_section.dart';
import 'package:pedalons/features/trips/providers/trip_detail_provider.dart';
import 'package:pedalons/features/trips/providers/trip_tracks_provider.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/content_permissions.dart';
import '../../support/localization.dart';
import '../rides/ride_fixtures.dart';
import '../routes/route_fixtures.dart';
import '../routes/two_track_route.dart';
import 'trip_fixtures.dart';

/// Des géométries données d'avance, à la place du chargement par lots.
class _FixedTracks extends TripTracksController {
  _FixedTracks(super.ref, super.key, Map<String, RouteDetailDto> geometries) {
    state = TripTracksState(geometries: geometries, total: geometries.length);
  }
}

/// S24-1, S24-6, S25-2 et S25-4 — les deux écrans montés en entier.
///
/// La carte se réduit à un squelette sans style servi ; ce qui se vérifie ici
/// est le reste, et surtout **ce qui n'est pas rendu** : pas de bouton
/// « Participer » sur un voyage passé ou annulé, pas de fil de commentaires sur
/// une étape dont le lecteur ne peut pas lire les commentaires, et pas de ligne
/// d'adresse vide quand `PlaceDetailDto.address` manque.
/// Un lieu avec des notes internes (`GET …/places/{id}`).
class _NotesPlaces implements PlacesRepository {
  final List<String> reads = <String>[];

  @override
  Future<TeamPlaceDto> get(String teamSlug, String placeId) async {
    reads.add(placeId);
    return TeamPlaceDto(
      id: placeId,
      name: 'Place du Champ-de-Mars, Autun',
      startPlace: true,
      endPlace: false,
      notes: 'Code 1234\nSonner deux fois',
    );
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _StubTripRepository implements TripRepository {
  _StubTripRepository(this.trip, {this.neverCompletes = false, this.weather});

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);

  /// Ce que le serveur rend **maintenant** : un test peut le changer entre
  /// deux lectures, comme un organisateur qui annule le voyage.
  TripDto trip;
  final bool neverCompletes;

  /// La météo servie ; `OUT_OF_RANGE` sans rien à montrer par défaut.
  final TripWeatherDto? weather;
  int reads = 0;

  /// L'erreur que rend la lecture du détail ; un test la pose après la
  /// première, comme un réseau qui se coupe.
  Object? readError;

  /// L'erreur que rend « Rejoindre », à défaut un succès.
  Object? joinError;

  /// Le bloc `permissions` que le serveur calcule pour l'appelant (docs/
  /// LEDGER_*.md MOB-137) ; nul, celui du jeu d'essai.
  ContentPermissionsDto? permissions;

  @override
  Future<TripDto> getTrip(String teamSlug, String tripSlug) {
    reads++;
    if (readError != null) return Future<TripDto>.error(readError!);
    if (neverCompletes) return Completer<TripDto>().future;
    return Future<TripDto>.value(
      permissions == null ? trip : trip.copyWith(permissions: permissions!),
    );
  }

  /// Pas de météo à montrer par défaut : `trip_weather_test.dart` couvre ses
  /// états.
  @override
  Future<TripWeatherDto> getTripWeather(String t, String s) async =>
      weather ??
      const TripWeatherDto(
        status: 'OUT_OF_RANGE',
        stages: <TripStageWeatherDto>[],
        attribution: WeatherAttributionDto(
          name: 'Open-Meteo.com',
          url: 'https://open-meteo.com/',
        ),
      );

  @override
  Future<TripParticipationDto> joinTrip(String t, String s) async {
    if (joinError != null) throw joinError!;
    return const TripParticipationDto(id: 'p', userId: 'u');
  }

  @override
  Future<void> leaveTrip(String t, String s) async {}
}

/// Un fil vide : seul compte ici la cible qu'on lui demande.
class _StubCommentRepository implements CommentRepository {
  final List<CommentTarget> targets = <CommentTarget>[];

  @override
  Future<CommentListResponse> list(
    CommentTarget target, {
    int page = 0,
    int size = 20,
    String? parentId,
    SortDirection? sort,
  }) async {
    targets.add(target);
    return CommentListResponse(
      items: const <CommentDto>[],
      total: 0,
      itemTotal: 0,
      page: page,
      size: size,
    );
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _StubTeamRepository implements TeamRepository {
  _StubTeamRepository({required this.member});

  final bool member;

  @override
  Future<List<TeamDetailDto>> getMyTeams() async => member
      ? <TeamDetailDto>[
          const TeamDetailDto(
            permissions: kNoTeamPermissions,
            allowedContentVisibilities: kAllContentVisibilities,
            defaultContentVisibility: 'PUBLIC',
            publicContentAllowed: false,
            tier: 'FREE',
            timezone: 'Europe/Paris',
            id: 't1',
            slug: 'n-peloton',
            name: 'N-Peloton',
            about: kEmptyMedia,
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
            messagingEnabled: false,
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

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUpAll(loadTestTranslations);

  late SharedPreferences prefs;

  setUp(() async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    prefs = await SharedPreferences.getInstance();
  });

  Widget app(
    TripDto trip, {
    required Widget home,
    bool member = true,
    bool loading = false,
    Brightness brightness = Brightness.light,
    _StubTripRepository? repository,
    _StubCommentRepository? comments,
    List<Override> overrides = const <Override>[],
    Duration? Function(int, Object)? retry,
  }) {
    return ProviderScope(
      retry: retry,
      overrides: [
        ...overrides,
        commentRepositoryProvider.overrideWithValue(
          comments ?? _StubCommentRepository(),
        ),
        sharedPreferencesProvider.overrideWithValue(prefs),
        tripRepositoryProvider.overrideWithValue(
          (repository ?? _StubTripRepository(trip, neverCompletes: loading))
            // Ce que le serveur répond à cet appelant (docs/LEDGER_*.md
            // MOB-137) : l'écran ne lit plus « Mes équipes ».
            ..permissions ??= permissionsFor(member: member),
        ),
        teamRepositoryProvider.overrideWithValue(
          _StubTeamRepository(member: member),
        ),
      ],
      child: MaterialApp(theme: PedalonsTheme.build(brightness), home: home),
    );
  }

  /// La page de [trip], sur « Tous » — ou sur l'étape [stageSlug], le lien
  /// d'une étape (ledger `MOB-261` : l'étape n'a plus de page à elle).
  Future<void> openTrip(
    WidgetTester tester,
    TripDto trip, {
    String? stageSlug,
    bool member = true,
    Brightness brightness = Brightness.light,
    TripWeatherDto? weather,
    double? height,
    _StubCommentRepository? comments,
    List<Override> overrides = const <Override>[],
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
        trip,
        member: member,
        brightness: brightness,
        overrides: overrides,
        comments: comments,
        repository: weather == null
            ? null
            : _StubTripRepository(trip, weather: weather),
        home: TripDetailPage(
          teamSlug: trip.team.slug,
          tripSlug: trip.slug,
          stageSlug: stageSlug,
        ),
      ),
    );
    for (int i = 0; i < 4; i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }
  }

  group('les notes internes des lieux', () {
    // Deux étapes : l'adresse nue ouvre « Tous », dont le bloc de départ
    // porte le lieu de départ de la première étape. Un voyage d'une étape
    // montrerait le panneau de l'étape, et son bloc de départ à elle (ledger
    // `MOB-261`) — le cas du test « la vue d'une étape ».
    TripDto tripWith(ContentPermissionsDto perms) {
      final TripStageDto stage = fixtureStage(
        index: 1,
        stageCount: 2,
        route: fixtureStageRoute(),
        startPlaceName: 'Place du Champ-de-Mars, Autun',
      ).copyWith(permissions: perms);
      return fixtureTrip(
        stages: <TripStageDto>[stage, fixtureStage(index: 2, stageCount: 2)],
      ).copyWith(permissions: perms);
    }

    final Finder button = find.byKey(
      keys.teamPlaces.notesButton(PdlPlaceKind.start, 'p-start-1'),
    );

    testWidgets('« Tous », canEdit : le « i » du bloc de départ du voyage', (
      WidgetTester tester,
    ) async {
      final _NotesPlaces places = _NotesPlaces();
      final ContentPermissionsDto perms = permissionsFor(
        member: true,
        role: 'ORGANIZER',
      );
      final TripDto trip = tripWith(perms);
      await tester.pumpWidget(
        app(
          trip,
          repository: _StubTripRepository(trip)..permissions = perms,
          overrides: [placesRepositoryProvider.overrideWithValue(places)],
          home: TripDetailPage(teamSlug: trip.team.slug, tripSlug: trip.slug),
        ),
      );
      for (int i = 0; i < 6; i++) {
        await tester.pump(const Duration(milliseconds: 20));
      }
      expect(find.byKey(keys.trip.stageDepartureBlock), findsNothing);
      expect(
        find.descendant(
          of: find.byKey(keys.trip.departureBlock),
          matching: button,
        ),
        findsOneWidget,
      );
      await tester.tap(button);
      for (int i = 0; i < 10; i++) {
        await tester.pump(const Duration(milliseconds: 100));
      }
      expect(find.byKey(keys.teamPlaces.notesSheet), findsOneWidget);
    });

    testWidgets('la vue d\'une étape, canEdit : le « i » de son bloc de '
        'départ', (WidgetTester tester) async {
      final _NotesPlaces places = _NotesPlaces();
      final ContentPermissionsDto perms = permissionsFor(
        member: true,
        role: 'ORGANIZER',
      );
      // Deux étapes : la vue de la première, sur la page du voyage (ledger
      // `MOB-261`) — le bloc de départ du voyage n'y est pas.
      final TripDto trip = fixtureTrip(
        stages: <TripStageDto>[
          fixtureStage(
            index: 1,
            stageCount: 2,
            route: fixtureStageRoute(),
            startPlaceName: 'Place du Champ-de-Mars, Autun',
          ).copyWith(permissions: perms),
          fixtureStage(index: 2, stageCount: 2),
        ],
      ).copyWith(permissions: perms);
      await tester.pumpWidget(
        app(
          trip,
          repository: _StubTripRepository(trip)..permissions = perms,
          overrides: [placesRepositoryProvider.overrideWithValue(places)],
          home: TripDetailPage(
            teamSlug: trip.team.slug,
            tripSlug: trip.slug,
            stageSlug: 'j1',
          ),
        ),
      );
      for (int i = 0; i < 6; i++) {
        await tester.pump(const Duration(milliseconds: 20));
      }
      expect(find.byKey(keys.trip.departureBlock), findsNothing);
      expect(
        find.descendant(
          of: find.byKey(keys.trip.stageDepartureBlock),
          matching: button,
        ),
        findsOneWidget,
      );
      await tester.tap(button);
      for (int i = 0; i < 10; i++) {
        await tester.pump(const Duration(milliseconds: 100));
      }
      expect(find.byKey(keys.teamPlaces.notesSheet), findsOneWidget);
    });

    testWidgets('« Tous », sans canEdit : ni « i », ni requête sur le lieu', (
      WidgetTester tester,
    ) async {
      final _NotesPlaces places = _NotesPlaces();
      final TripDto trip = tripWith(kNoPermissions);
      await tester.pumpWidget(
        app(
          trip,
          overrides: [placesRepositoryProvider.overrideWithValue(places)],
          home: TripDetailPage(teamSlug: trip.team.slug, tripSlug: trip.slug),
        ),
      );
      for (int i = 0; i < 6; i++) {
        await tester.pump(const Duration(milliseconds: 20));
      }
      expect(button, findsNothing);
      expect(places.reads, isEmpty);
    });
  });

  group('écran 24 — le voyage', () {
    testWidgets('le squelette est structuré, pas un rond qui tourne', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        app(
          fixtureTrip(),
          loading: true,
          home: const TripDetailPage(
            teamSlug: 'n-peloton',
            tripSlug: 'gtmc-bromance',
          ),
        ),
      );
      await tester.pump();

      expect(find.byType(PdlSkeleton), findsWidgets);
      expect(find.byType(CircularProgressIndicator), findsNothing);
    });

    testWidgets('sans distance, ni tuile Distance ni « 0 km »', (
      WidgetTester tester,
    ) async {
      await openTrip(
        tester,
        fixtureTrip(totalDistance: null, totalElevationGain: null),
      );

      final Finder tiles = find.byKey(keys.trip.statTiles);
      expect(tiles, findsOneWidget);
      expect(
        find.descendant(of: tiles, matching: find.text('Distance totale')),
        findsNothing,
      );
      expect(find.text('0 km'), findsNothing);
      expect(find.text('—'), findsNothing);
    });

    for (final Brightness brightness in Brightness.values) {
      testWidgets('BRAND-8 : le bloc de départ est sous le titre, avant les '
          'tuiles, au format unique (${brightness.name})', (
        WidgetTester tester,
      ) async {
        // 07:00Z le mardi 12 août 2036 : 09:00 à Paris ; dernière étape le
        // lundi 18, fin à 12:00 (la base des fuseaux s'arrête en 2037).
        await openTrip(
          tester,
          fixtureTrip(
            dateTime: '2036-08-12T07:00:00Z',
            endDate: '2036-08-18T07:00:00Z',
          ),
          brightness: brightness,
        );
        expect(tester.takeException(), isNull);

        final Finder block = find.byKey(keys.trip.departureBlock);
        expect(block, findsOneWidget);
        Finder inBlock(String text) =>
            find.descendant(of: block, matching: find.text(text));
        expect(inBlock('Départ 09:00'), findsOneWidget);
        expect(inBlock('mar. 12 → lun. 18 août 2036'), findsOneWidget);
        // La boîte du jour, au turquoise d'un voyage.
        final PdlDayBox box = tester.widget<PdlDayBox>(
          find.descendant(of: block, matching: find.byType(PdlDayBox)),
        );
        expect(box.day, '12');
        expect(box.tone, isNotNull);
        // Sous le titre, au-dessus des tuiles.
        expect(
          tester.getTopLeft(block).dy,
          greaterThan(tester.getTopLeft(find.text('GTMC Bromance')).dy),
        );
        expect(
          tester.getTopLeft(block).dy,
          lessThan(tester.getTopLeft(find.byKey(keys.trip.statTiles)).dy),
        );
        // Les tuiles ne redisent pas les dates : la durée seule.
        final Finder tiles = find.byKey(keys.trip.statTiles);
        expect(
          find.descendant(of: tiles, matching: find.text('7 jours')),
          findsOneWidget,
        );
        expect(
          find.textContaining('août 2036', findRichText: true),
          findsOneWidget,
        );
        expect(find.textContaining('mardi'), findsNothing);
      });
    }

    testWidgets('BRAND-8 : sans dernière étape connue, pas de retour annoncé', (
      WidgetTester tester,
    ) async {
      await openTrip(
        tester,
        fixtureTrip(dateTime: '2036-08-12T07:00:00Z', endDate: null),
      );

      final Finder block = find.byKey(keys.trip.departureBlock);
      expect(
        find.descendant(of: block, matching: find.text('mar. 12 août 2036')),
        findsOneWidget,
      );
      expect(find.textContaining('retour vers'), findsNothing);
      expect(
        find.descendant(
          of: find.byKey(keys.trip.statTiles),
          matching: find.text('1 jour'),
        ),
        findsOneWidget,
      );
    });

    // Le crayon et le bandeau « supprimé » suivent le bloc `permissions` et
    // l'état du voyage (docs/LEDGER_*.md MOB-162).
    testWidgets('un simple membre n\'a pas le crayon', (
      WidgetTester tester,
    ) async {
      await openTrip(tester, fixtureTrip());

      expect(find.byKey(keys.tripManage.editButton), findsNothing);
      expect(find.byKey(keys.tripManage.deletedBanner), findsNothing);
    });

    testWidgets('avec canEdit : le crayon ; supprimé : le bandeau, sans '
        'crayon', (WidgetTester tester) async {
      final TripDto trip = fixtureTrip();
      Future<void> mount(TripDto t) async {
        await tester.pumpWidget(
          app(
            t,
            repository: _StubTripRepository(t)
              ..permissions = permissionsFor(member: true, role: 'ORGANIZER'),
            home: TripDetailPage(
              key: ValueKey<bool>(t.deleted),
              teamSlug: t.team.slug,
              tripSlug: t.slug,
            ),
          ),
        );
        for (int i = 0; i < 4; i++) {
          await tester.pump(const Duration(milliseconds: 10));
        }
      }

      await mount(trip);
      expect(find.byKey(keys.tripManage.editButton), findsOneWidget);

      await tester.pumpWidget(const SizedBox());
      await mount(trip.copyWith(deleted: true));
      expect(find.byKey(keys.tripManage.editButton), findsNothing);
      expect(find.byKey(keys.tripManage.deletedBanner), findsOneWidget);
    });

    testWidgets('un voyage annulé porte son bandeau et aucune action', (
      WidgetTester tester,
    ) async {
      await openTrip(tester, fixtureTrip(status: 'CANCELLED'));

      // `PdlBanner` compose titre et message dans un seul `RichText`.
      expect(
        find.textContaining('Voyage annulé.', findRichText: true),
        findsOneWidget,
      );
      expect(find.text('Rejoindre'), findsNothing);
      expect(find.byKey(keys.trip.joinButton), findsNothing);
    });

    testWidgets(
      'tirer pour rafraîchir relit le voyage : l\'annulation apparaît',
      (WidgetTester tester) async {
        final TripDto trip = fixtureTrip();
        final _StubTripRepository repository = _StubTripRepository(trip);
        await tester.pumpWidget(
          app(
            trip,
            repository: repository,
            home: TripDetailPage(teamSlug: trip.team.slug, tripSlug: trip.slug),
          ),
        );
        for (int i = 0; i < 4; i++) {
          await tester.pump(const Duration(milliseconds: 10));
        }
        expect(find.byKey(keys.trip.joinButton), findsOneWidget);
        expect(repository.reads, 1);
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

        repository.trip = fixtureTrip(status: 'CANCELLED');
        // Depuis le titre : le milieu de l'écran est la carte, qui garde ses
        // gestes pour elle.
        await tester.fling(find.text(trip.name), const Offset(0, 400), 1000);
        for (int i = 0; i < 20; i++) {
          await tester.pump(const Duration(milliseconds: 100));
        }

        expect(repository.reads, 2);
        expect(
          find.textContaining('Voyage annulé.', findRichText: true),
          findsOneWidget,
        );
        expect(find.byKey(keys.trip.joinButton), findsNothing);
      },
    );

    group('hors ligne (MOB-293)', () {
      final DioException offline = DioException(
        requestOptions: RequestOptions(path: '/'),
        type: DioExceptionType.connectionError,
      );

      Future<_StubTripRepository> mount(WidgetTester tester) async {
        final TripDto trip = fixtureTrip();
        final _StubTripRepository repository = _StubTripRepository(trip);
        await tester.pumpWidget(
          app(
            trip,
            repository: repository,
            retry: (int _, Object _) => null,
            home: TripDetailPage(teamSlug: trip.team.slug, tripSlug: trip.slug),
          ),
        );
        for (int i = 0; i < 4; i++) {
          await tester.pump(const Duration(milliseconds: 10));
        }
        return repository;
      }

      testWidgets('« Rejoindre » : le bandeau et la fiche restent, pas '
          'd\'écran d\'erreur', (WidgetTester tester) async {
        final _StubTripRepository repository = await mount(tester);
        repository
          ..joinError = offline
          ..readError = offline;

        await tester.tap(find.byKey(keys.trip.joinButton));
        for (int i = 0; i < 10; i++) {
          await tester.pump(const Duration(milliseconds: 100));
        }

        expect(repository.reads, 2, reason: 'la relecture a eu lieu');
        expect(find.byType(PdlBanner), findsOneWidget);
        expect(find.byKey(keys.trip.departureBlock), findsOneWidget);
        expect(find.byKey(keys.trip.joinButton), findsOneWidget);
        expect(find.byType(PdlEmptyState), findsNothing);
      });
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

      Future<_StubTripRepository> mount(WidgetTester tester) async {
        final TripDto trip = fixtureTrip();
        final _StubTripRepository repository = _StubTripRepository(trip);
        await tester.pumpWidget(
          app(
            trip,
            repository: repository,
            retry: (int _, Object _) => null,
            home: TripDetailPage(teamSlug: trip.team.slug, tripSlug: trip.slug),
          ),
        );
        for (int i = 0; i < 4; i++) {
          await tester.pump(const Duration(milliseconds: 10));
        }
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

      Future<void> pull(
        WidgetTester tester,
        _StubTripRepository repository,
      ) async {
        await tester.fling(
          find.text(repository.trip.name),
          const Offset(0, 400),
          1000,
        );
        await settle(tester);
      }

      testWidgets('geste en échec : la fiche reste, le bandeau au-dessus', (
        WidgetTester tester,
      ) async {
        final _StubTripRepository repository = await mount(tester);
        repository.readError = failure(null);

        await pull(tester, repository);

        expect(repository.reads, 2);
        expect(find.byKey(keys.trip.departureBlock), findsOneWidget);
        expect(find.byType(PdlEmptyState), findsNothing);
        expect(find.byKey(keys.refreshFailure.banner), findsOneWidget);
        expect(
          tester.getBottomLeft(find.byKey(keys.refreshFailure.banner)).dy,
          lessThanOrEqualTo(
            tester.getTopLeft(find.text(repository.trip.name)).dy,
          ),
        );
      });

      for (final int status in <int>[403, 404]) {
        testWidgets('geste refusé ($status) : l\'écran d\'erreur, sans '
            'bandeau', (WidgetTester tester) async {
          final _StubTripRepository repository = await mount(tester);
          repository.readError = failure(status);

          await pull(tester, repository);

          expect(find.byType(PdlEmptyState), findsOneWidget);
          expect(find.byKey(keys.trip.departureBlock), findsNothing);
          expect(find.byKey(keys.refreshFailure.banner), findsNothing);
        });
      }

      testWidgets('relecture de fond en échec : la fiche, sans bandeau', (
        WidgetTester tester,
      ) async {
        final _StubTripRepository repository = await mount(tester);
        repository.readError = failure(null);

        ProviderScope.containerOf(tester.element(find.byType(TripDetailPage)))
            .invalidate(
              tripDetailProvider(
                TripKey(
                  teamSlug: repository.trip.team.slug,
                  tripSlug: repository.trip.slug,
                ),
              ),
            );
        await settle(tester);

        expect(repository.reads, 2);
        expect(find.byKey(keys.trip.departureBlock), findsOneWidget);
        expect(find.byKey(keys.refreshFailure.banner), findsNothing);
      });

      testWidgets('« Réessayer » qui aboutit : le bandeau part', (
        WidgetTester tester,
      ) async {
        final _StubTripRepository repository = await mount(tester);
        repository.readError = failure(500);
        await pull(tester, repository);

        repository.readError = null;
        await tester.tap(find.byKey(keys.refreshFailure.retryButton));
        await settle(tester);

        expect(repository.reads, 3);
        expect(find.byKey(keys.refreshFailure.banner), findsNothing);
        expect(find.byKey(keys.trip.departureBlock), findsOneWidget);
      });
    });

    testWidgets('refermé, le voyage n\'est pas gardé : rouvert, il est relu', (
      WidgetTester tester,
    ) async {
      final TripDto trip = fixtureTrip();
      final _StubTripRepository repository = _StubTripRepository(trip);
      Future<void> mount(Widget home) async {
        await tester.pumpWidget(app(trip, repository: repository, home: home));
        for (int i = 0; i < 4; i++) {
          await tester.pump(const Duration(milliseconds: 10));
        }
      }

      final Widget page = TripDetailPage(
        teamSlug: trip.team.slug,
        tripSlug: trip.slug,
      );
      await mount(page);
      expect(repository.reads, 1);

      repository.trip = fixtureTrip(status: 'CANCELLED');
      await mount(const SizedBox());
      await mount(page);

      expect(repository.reads, 2);
      expect(
        find.textContaining('Voyage annulé.', findRichText: true),
        findsOneWidget,
      );
    });

    testWidgets('un voyage passé n\'offre plus de participer', (
      WidgetTester tester,
    ) async {
      await openTrip(
        tester,
        fixtureTrip(
          dateTime: '2020-08-12T07:00:00Z',
          endDate: '2020-08-18T07:00:00Z',
        ),
      );

      expect(find.byKey(keys.trip.joinButton), findsNothing);
      expect(find.text('TERMINÉ'), findsOneWidget);
    });

    testWidgets('un non-membre est renvoyé vers l\'équipe, sans action', (
      WidgetTester tester,
    ) async {
      await openTrip(tester, fixtureTrip(), member: false);

      expect(
        find.textContaining('Rejoignez cette équipe', findRichText: true),
        findsOneWidget,
      );
      expect(find.byKey(keys.trip.joinButton), findsNothing);
    });

    testWidgets('équipe non consultable : ni lien vers elle, ni « Voir '
        'l\'équipe » (MOB-137)', (WidgetTester tester) async {
      final TripDto trip = fixtureTrip();
      await openTrip(
        tester,
        trip.copyWith(
          team: trip.team.copyWith(accessible: false, logoUrl: null),
        ),
        member: false,
      );

      expect(find.byKey(keys.trip.notMemberBanner), findsOneWidget);
      expect(
        find.textContaining('appartient à une équipe privée'),
        findsOneWidget,
      );
      expect(find.text('Voir l\'équipe'), findsNothing);
      expect(
        tester.widget<PdlTeamLine>(find.byType(PdlTeamLine)).onTap,
        isNull,
      );
      expect(find.byKey(keys.trip.joinButton), findsNothing);
    });

    testWidgets('équipe consultable : le bandeau mène à l\'équipe', (
      WidgetTester tester,
    ) async {
      await openTrip(tester, fixtureTrip(), member: false);

      expect(find.byKey(keys.trip.notMemberBanner), findsOneWidget);
      expect(find.text('Voir l\'équipe'), findsOneWidget);
      expect(
        tester.widget<PdlTeamLine>(find.byType(PdlTeamLine)).onTap,
        isNotNull,
      );
    });

    testWidgets('les étapes se rendent en cartes, dans l\'ordre', (
      WidgetTester tester,
    ) async {
      await openTrip(tester, fixtureTrip());
      // Défiler **jusqu'à** les cartes, et non d'une distance magique : celle
      // d'avant valait la hauteur du hero, et le jour où il a disparu elle
      // emmenait la liste au-delà des étapes, dans les commentaires.
      for (
        int i = 0;
        i < 12 && find.byType(StageCard).evaluate().isEmpty;
        i++
      ) {
        await tester.drag(find.byType(CustomScrollView), const Offset(0, -300));
        await tester.pump();
      }

      expect(find.byType(StageCard), findsWidgets);
    });
  });

  group('« GPS » d\'un voyage sans étapes (WEB-286)', () {
    final RouteDetailDto route = fixtureRouteDetail(slug: 'boucle').copyWith(
      media: const MediaDto(
        markdown: '',
        assets: AssetsDto(
          images: <AssetDto>[],
          attachments: <AssetDto>[],
          gpx: AssetDto(
            id: 'a-gpx',
            fileName: 'boucle.gpx',
            contentType: 'application/gpx+xml',
            url: '/api/download/public/boucle.gpx',
          ),
        ),
      ),
    );
    final List<Override> overrides = <Override>[
      routeDetailProvider(
        RouteKey(teamSlug: kFixtureTeam.slug, routeSlug: 'boucle'),
      ).overrideWith((Ref ref) async => route),
    ];

    for (final (String label, TripDto trip) in <(String, TripDto)>[
      ('à venir', fixtureTrip(stages: <TripStageDto>[])),
      (
        'terminé',
        fixtureTrip(
          stages: <TripStageDto>[],
          dateTime: '2020-08-12T07:00:00Z',
          endDate: '2020-08-18T07:00:00Z',
        ),
      ),
      ('annulé', fixtureTrip(stages: <TripStageDto>[], status: 'CANCELLED')),
    ]) {
      testWidgets('$label, sans participer : dans la barre, il ouvre la '
          'feuille', (WidgetTester tester) async {
        await openTrip(
          tester,
          trip.copyWith(routeSlug: 'boucle'),
          member: false,
          overrides: overrides,
        );
        final Finder gps = find.byKey(keys.trip.gps);
        expect(
          find.descendant(of: find.byType(PdlAppBar), matching: gps),
          findsOneWidget,
        );
        await tester.tap(gps);
        for (int i = 0; i < 10; i++) {
          await tester.pump(const Duration(milliseconds: 50));
        }
        expect(find.byKey(keys.gpsSheet.gpxShare), findsOneWidget);
      });
    }

    testWidgets('rien dans la barre avec des étapes', (
      WidgetTester tester,
    ) async {
      await openTrip(
        tester,
        fixtureTrip(registered: true).copyWith(routeSlug: 'boucle'),
        overrides: overrides,
      );
      expect(find.byKey(keys.trip.gps), findsNothing);
    });

    testWidgets('rien dans la barre sans parcours', (
      WidgetTester tester,
    ) async {
      await openTrip(tester, fixtureTrip(stages: <TripStageDto>[]));
      expect(find.byKey(keys.trip.gps), findsNothing);
    });
  });

  group('« Parcours » d\'un voyage sans étapes (MOB-225)', () {
    setUp(() => RouteMap.debugSkipNativeMap = true);
    tearDown(() => RouteMap.debugSkipNativeMap = false);

    final RouteKey routeKey = RouteKey(
      teamSlug: kFixtureTeam.slug,
      routeSlug: 'boucle',
    );
    final RouteDetailDto route = fixtureRouteDetail(
      slug: 'boucle',
      tracks: <TrackDto>[
        TrackDto(
          line: GeoJsonLineString(
            type: GeoJsonLineStringTypeType.lineString,
            coordinates: <List<double>>[
              for (int i = 0; i <= 20; i++)
                <double>[4, 47 + i * 0.009, 300 + (i % 10) * 20, i * 1000.0],
            ],
          ),
          climbs: const <ClimbDto>[],
        ),
      ],
    );

    Future<void> open(WidgetTester tester, TripDto trip) => openTrip(
      tester,
      trip,
      member: false,
      height: 3000,
      overrides: <Override>[
        routeDetailProvider(routeKey).overrideWith((Ref ref) async => route),
        appConfigProvider.overrideWith(
          (Ref ref) => Completer<ConfigDto>().future,
        ),
        mapStyleProvider.overrideWith(
          (Ref ref, Brightness b) =>
              const AsyncValue<ResolvedMapStyle?>.data(null),
        ),
      ],
    );

    const MediaDto described = MediaDto(
      markdown: 'Une boucle par le Morvan.',
      assets: AssetsDto(images: <AssetDto>[], attachments: <AssetDto>[]),
    );

    for (final (String label, TripDto trip) in <(String, TripDto)>[
      ('à venir', fixtureTrip(stages: <TripStageDto>[])),
      (
        'terminé',
        fixtureTrip(
          stages: <TripStageDto>[],
          dateTime: '2020-08-12T07:00:00Z',
          endDate: '2020-08-18T07:00:00Z',
        ),
      ),
      ('annulé', fixtureTrip(stages: <TripStageDto>[], status: 'CANCELLED')),
    ]) {
      testWidgets('$label : la carte, le profil et « Détails », entre les '
          'tuiles et la description', (WidgetTester tester) async {
        await open(
          tester,
          trip.copyWith(routeSlug: 'boucle', media: described),
        );

        final Finder section = find.byKey(keys.trip.routeSection);
        expect(section, findsOneWidget);
        Finder inSection(Finder f) => find.descendant(of: section, matching: f);
        expect(inSection(find.text('Parcours')), findsOneWidget);
        expect(inSection(find.byType(RouteMap)), findsOneWidget);
        expect(inSection(find.byType(TraceProfile)), findsOneWidget);
        expect(inSection(find.byKey(keys.routeDetail.details)), findsOneWidget);

        final double top = tester.getTopLeft(section).dy;
        expect(
          top,
          greaterThan(tester.getTopLeft(find.byKey(keys.trip.statTiles)).dy),
        );
        expect(
          top,
          lessThan(
            tester.getTopLeft(find.byKey(keys.trip.descriptionSection)).dy,
          ),
        );
        expect(tester.takeException(), isNull);
      });
    }

    testWidgets('sans parcours, pas de section', (WidgetTester tester) async {
      await open(tester, fixtureTrip(stages: <TripStageDto>[]));
      expect(find.byKey(keys.trip.routeSection), findsNothing);
    });

    testWidgets('avec des étapes, leur carte et non celle du parcours propre', (
      WidgetTester tester,
    ) async {
      await open(tester, fixtureTrip().copyWith(routeSlug: 'boucle'));
      final Finder section = find.byKey(keys.trip.routeSection);
      expect(section, findsOneWidget);
      expect(
        find.descendant(of: section, matching: find.byType(TripMap)),
        findsOneWidget,
      );
      expect(find.byType(RouteMap), findsNothing);
    });
  });

  /// Les deux maquettes cibles du voyage (ledger `MOB-134`, lot 9, KIT §8) :
  /// le même écran pour une ou plusieurs étapes, dans le même ordre de blocs,
  /// sans section Météo ni légende des étapes sous la carte.
  group('écran du voyage — maquettes cibles', () {
    const MediaDto described = MediaDto(
      markdown: 'Trois jours à travers le Morvan.',
      assets: AssetsDto(images: <AssetDto>[], attachments: <AssetDto>[]),
    );
    const RideWeatherSummaryDto summary = RideWeatherSummaryDto(
      status: 'OK',
      condition: 'CLOUDY',
      daylight: true,
      temperature: 8,
      temperatureMin: 6,
      temperatureMax: 11,
      maxPrecipitationProbability: 20,
      wind: WindDto(speed: 18, direction: 270, compass: 'W'),
    );
    TripWeatherDto weatherFor(List<String> stageIds) => TripWeatherDto(
      status: 'OK',
      stages: <TripStageWeatherDto>[
        for (final String id in stageIds)
          TripStageWeatherDto(
            departure: const DepartureWeatherDto(status: 'OK'),
            stageId: id,
            summary: summary,
            leg: fixtureLeg(groupId: null),
          ),
      ],
      attribution: const WeatherAttributionDto(
        name: 'Open-Meteo.com',
        url: 'https://open-meteo.com/',
      ),
      fetchedAt: '2099-08-10T17:00:00Z',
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

    final List<Key> order = <Key>[
      keys.trip.title,
      keys.trip.departureBlock,
      keys.trip.statTiles,
      keys.trip.routeSection,
      keys.trip.descriptionSection,
      keys.trip.stagesSection,
      keys.trip.participants,
      keys.trip.commentsSection,
    ];

    Finder inBlock(Finder f) =>
        find.descendant(of: find.byKey(keys.trip.departureBlock), matching: f);
    Finder inTiles(String text) => find.descendant(
      of: find.byKey(keys.trip.statTiles),
      matching: find.text(text),
    );

    void expectNoWeatherSectionNorLegend() {
      expect(find.byType(WeatherSection), findsNothing);
      expect(find.byKey(keys.ride.weatherBlock), findsNothing);
      expect(find.byType(PdlLegendRow), findsNothing);
      expect(find.byType(PdlActionBar), findsNothing);
    }

    testWidgets('voyage-etapes-mobile-cible', (WidgetTester tester) async {
      final TripDto trip = fixtureTrip(
        participantCount: 12,
        participants: <PublicUserDto>[
          for (int i = 0; i < 3; i++)
            PublicUserDto(id: 'u$i', displayName: 'Membre $i'),
        ],
        stages: <TripStageDto>[
          fixtureStage(
            index: 1,
            route: fixtureStageRoute(),
            startPlaceName: 'Place du Champ-de-Mars, Autun',
          ),
          fixtureStage(
            index: 2,
            route: fixtureStageRoute(slug: 'gtmc-j2', name: 'GTMC J2'),
          ),
          fixtureStage(index: 3),
        ],
      ).copyWith(media: described);
      await openTrip(
        tester,
        trip,
        height: 6000,
        weather: weatherFor(<String>['s1', 's2']),
      );

      // La barre des étapes, épinglée sous l'identité (ledger `MOB-261`).
      expectOrder(tester, <Key>[
        order.first,
        keys.trip.stageBar,
        ...order.skip(1),
      ]);
      expect(
        tester.widget<PdlChip>(find.byKey(keys.trip.allChip)).selected,
        isTrue,
      );
      final List<double> chips = <double>[
        for (final String slug in <String>['j1', 'j2', 'j3'])
          tester.getTopLeft(find.byKey(keys.trip.stageChip(slug))).dx,
      ];
      expect(chips[1], greaterThan(chips[0]));
      expect(chips[2], greaterThan(chips[1]));
      expectNoWeatherSectionNorLegend();
      // La Météo des étapes, une ligne par étape prévue (ledger `MOB-261`).
      expect(find.byKey(keys.trip.stagesWeather), findsOneWidget);
      expect(find.byKey(keys.trip.stagesWeatherRow('j1')), findsOneWidget);
      expect(find.byKey(keys.trip.stagesWeatherRow('j3')), findsNothing);
      // L'inscription et le lieu de la première étape, dans le bloc.
      expect(inBlock(find.byKey(keys.trip.joinButton)), findsOneWidget);
      expect(inBlock(find.byKey(keys.trip.startPlaceLink)), findsOneWidget);
      // Les tuiles, dans l'ordre fixe ; « Étapes 3 », la valeur seule.
      for (final String label in <String>[
        'Distance totale',
        'Dénivelé cumulé',
        'Durée',
        'Étapes',
      ]) {
        expect(inTiles(label), findsOneWidget);
      }
      expect(inTiles('3'), findsOneWidget);
      expect(
        tester.getTopLeft(inTiles('Durée')).dy,
        greaterThan(tester.getTopLeft(inTiles('Distance totale')).dy),
      );
      expect(find.text('3\u00a0étapes'), findsOneWidget);
      // Les cartes d'étape : la ligne météo, ni vignette ni nom de parcours.
      expect(
        find.descendant(
          of: find.byKey(keys.trip.stageCard('j1')),
          matching: find.byKey(keys.ride.weatherSummary),
        ),
        findsOneWidget,
      );
      expect(
        find.descendant(
          of: find.byType(StageCard),
          matching: find.byType(PdlThumb),
        ),
        findsNothing,
      );
      expect(find.text('GTMC J1'), findsNothing);
      expect(tester.takeException(), isNull);
    });

    testWidgets('voyage-une-etape-mobile-cible', (WidgetTester tester) async {
      // Le voyage d'une étape (ledger `MOB-261`, `WEB-346`) : sans barre, le
      // panneau complet de l'étape, les consignes du voyage, puis les deux
      // fils, chacun titré.
      final TripDto trip = fixtureTrip(
        endDate: null,
        totalDistance: 96000,
        totalElevationGain: 1650,
        stages: <TripStageDto>[
          fixtureStage(
            index: 1,
            stageCount: 1,
            route: fixtureStageRoute(),
            startPlaceName: 'Place du Champ-de-Mars, Autun',
            commentCount: 0,
          ),
        ],
      ).copyWith(media: described);
      await openTrip(
        tester,
        trip,
        height: 6000,
        weather: weatherFor(<String>['s1']),
      );

      expectOrder(tester, <Key>[
        keys.trip.title,
        keys.trip.joinButton,
        keys.trip.stageTitle,
        keys.trip.stageDepartureBlock,
        keys.trip.stageStatTiles,
        keys.trip.stageRouteSection,
        keys.trip.descriptionSection,
        keys.trip.participants,
        keys.trip.stageWeatherSection,
        keys.trip.stageCommentsSection,
        keys.trip.commentsSection,
      ]);
      // Une seule étape : pas de barre, ni rien de « Tous ».
      expect(find.byKey(keys.trip.stageBar), findsNothing);
      expect(find.byKey(keys.trip.departureBlock), findsNothing);
      expect(find.byKey(keys.trip.stagesSection), findsNothing);
      expect(find.byKey(keys.trip.stagesWeather), findsNothing);
      expect(find.byType(StageCard), findsNothing);
      // « Rejoindre » dans l'identité, au-dessus du panneau ; le lieu dans le
      // bloc de l'étape.
      expect(
        find.descendant(
          of: find.byKey(keys.trip.stageDepartureBlock),
          matching: find.byKey(keys.trip.joinButton),
        ),
        findsNothing,
      );
      expect(find.byKey(keys.trip.stageStartPlaceLink), findsOneWidget);
      expect(find.byType(WeatherSection), findsOneWidget);
      expect(find.text('Commentaires de l\'étape'), findsOneWidget);
      expect(find.text('Commentaires du voyage'), findsOneWidget);
      // Les deux fils sont là : pas de lien de l'un à l'autre.
      expect(find.byKey(keys.trip.tripThreadLink), findsNothing);
      expect(find.byType(PdlActionBar), findsNothing);
      expect(tester.takeException(), isNull);
    });

    testWidgets(
      'inscrit : « J\'y vais » dans le bloc, « Quitter le voyage » au '
      'pied de « Personnes inscrites »',
      (WidgetTester tester) async {
        await openTrip(tester, fixtureTrip(registered: true), height: 6000);

        expect(inBlock(find.byKey(keys.trip.goingBadge)), findsOneWidget);
        expect(find.byKey(keys.trip.joinButton), findsNothing);
        expect(
          find.descendant(
            of: find.byKey(keys.trip.participants),
            matching: find.byKey(keys.trip.leaveButton),
          ),
          findsOneWidget,
        );
      },
    );

    testWidgets('non-membre : le compte seul, ni visages ni liste (API-144)', (
      WidgetTester tester,
    ) async {
      await openTrip(
        tester,
        fixtureTrip(
          participantCount: 12,
          participants: const <PublicUserDto>[],
        ),
        member: false,
        height: 6000,
      );

      final Finder section = find.byKey(keys.trip.participants);
      expect(
        find.descendant(of: section, matching: find.text('12')),
        findsOneWidget,
      );
      expect(find.byKey(keys.trip.participantsAvatars), findsNothing);
      expect(find.byKey(keys.trip.viewAllParticipants), findsNothing);
    });
  });

  /// L'ancien écran 25, la page d'une étape, est devenu la vue d'une étape
  /// sur la page du voyage (ledger `MOB-261`) : ses cas, portés sur
  /// `TripDetailPage(stageSlug: …)`.
  group('la vue d\'une étape', () {
    TripDto tripWithPlaces({String? address = 'Place de Jaude, 63000'}) =>
        fixtureTrip(
          stages: <TripStageDto>[
            fixtureStage(
              index: 1,
              stageCount: 2,
              route: fixtureStageRoute(),
              startPlaceName: 'Clermont-Ferrand',
              startAddress: address,
              endPlaceName: 'Issoire',
            ),
            fixtureStage(index: 2, stageCount: 2),
          ],
        );

    testWidgets('la barre est épinglée et porte « Tous » puis les étapes, '
        'celle de la vue cochée ; le nom du voyage dans l\'identité', (
      WidgetTester tester,
    ) async {
      await openTrip(tester, tripWithPlaces(), stageSlug: 'j1');

      expect(find.byKey(keys.trip.stageBar), findsOneWidget);
      expect(find.byType(PdlPinnedToolbar), findsOneWidget);
      expect(
        tester.widget<PdlChip>(find.byKey(keys.trip.allChip)).label,
        'Tous',
      );
      expect(
        tester.widget<PdlChip>(find.byKey(keys.trip.stageChip('j1'))).selected,
        isTrue,
      );
      expect(
        tester.widget<PdlChip>(find.byKey(keys.trip.allChip)).selected,
        isFalse,
      );
      expect(
        tester.widget<Text>(find.byKey(keys.trip.title)).data,
        'GTMC Bromance',
      );
      // Plus de « Étape 1 sur 2 », ni dans la barre du haut ni en badge.
      expect(find.text('Étape 1 sur 2'), findsNothing);
      expect(find.text('ÉTAPE 1 SUR 2'), findsNothing);
    });

    testWidgets('le bloc de départ est sous le titre, sans « Départ groupé » '
        '(MOB-114)', (WidgetTester tester) async {
      // 06:30Z le mardi 12 août 2036 : 08:30 à Paris.
      final TripDto trip = fixtureTrip(
        stages: <TripStageDto>[
          fixtureStage(
            index: 1,
            stageCount: 2,
            dateTime: '2036-08-12T06:30:00Z',
            startPlaceName: 'Clermont-Ferrand',
          ),
          fixtureStage(index: 2, stageCount: 2),
        ],
      );
      await openTrip(tester, trip, stageSlug: 'j1');

      final Finder block = find.byKey(keys.trip.stageDepartureBlock);
      expect(block, findsOneWidget);
      expect(
        find.descendant(of: block, matching: find.text('Départ 08:30')),
        findsOneWidget,
      );
      expect(
        find.descendant(of: block, matching: find.byType(PdlDayBox)),
        findsOneWidget,
      );
      expect(find.textContaining('Départ groupé'), findsNothing);
      // Sans `estimatedArrival` (une API plus ancienne), pas d'arrivée.
      expect(find.textContaining('Arrivée estimée'), findsNothing);
      expect(
        tester.getTopLeft(block).dy,
        greaterThan(tester.getTopLeft(find.byKey(keys.trip.stageTitle)).dy),
      );
      // Le lieu de départ, dans le bloc.
      expect(
        find.descendant(
          of: block,
          matching: find.byKey(keys.trip.stageStartPlaceLink),
        ),
        findsOneWidget,
      );
    });

    testWidgets('BRAND-8 : la barre date chaque étape dans son fuseau, le '
        'format unique pour le lecteur d\'écran', (WidgetTester tester) async {
      // 06:30Z le mardi 12 août 2036 à Paris ; 23:30Z le mercredi 13 août,
      // jeudi 14 à Tokyo.
      final TripDto trip = fixtureTrip(
        stages: <TripStageDto>[
          fixtureStage(
            index: 1,
            stageCount: 2,
            dateTime: '2036-08-12T06:30:00Z',
          ),
          fixtureStage(
            index: 2,
            stageCount: 2,
            dateTime: '2036-08-13T23:30:00Z',
            timezone: 'Asia/Tokyo',
          ),
        ],
      );
      await openTrip(tester, trip, stageSlug: 'j1');

      PdlChip chip(String slug) =>
          tester.widget<PdlChip>(find.byKey(keys.trip.stageChip(slug)));
      expect(chip('j1').label, '1 · mar. 12');
      expect(chip('j2').label, '2 · jeu. 14');
      expect(chip('j1').semanticLabel, 'Étape 1, J1, mar. 12 août 2036');
      expect(chip('j2').semanticLabel, 'Étape 2, J2, jeu. 14 août 2036');
    });

    testWidgets('les lieux sont des liens d\'itinéraire, le nom seul', (
      WidgetTester tester,
    ) async {
      await openTrip(tester, tripWithPlaces(), stageSlug: 'j1');

      final Finder block = find.byKey(keys.trip.stageDepartureBlock);
      expect(
        find.descendant(
          of: block,
          matching: find.byKey(keys.trip.stageStartPlaceLink),
        ),
        findsOneWidget,
      );
      expect(
        find.descendant(
          of: block,
          matching: find.byKey(keys.trip.stageEndPlaceLink),
        ),
        findsOneWidget,
      );
      expect(find.text('Clermont-Ferrand'), findsOneWidget);
      expect(find.text('Issoire'), findsOneWidget);
      // L'adresse sert l'itinéraire ; elle ne s'écrit plus (KIT §8).
      expect(find.text('Place de Jaude, 63000'), findsNothing);
    });

    testWidgets('aucune étape tracée : ni « Parcours » ni état vide, ni '
        'tuiles ; « Parcours à venir » (§7, point 4)', (
      WidgetTester tester,
    ) async {
      await openTrip(
        tester,
        fixtureTrip(
          stages: <TripStageDto>[
            fixtureStage(index: 1, stageCount: 2),
            fixtureStage(index: 2, stageCount: 2),
          ],
        ),
        stageSlug: 'j1',
      );

      expect(find.byKey(keys.trip.stageRouteSection), findsNothing);
      expect(find.text('Aucun parcours'), findsNothing);
      expect(find.byType(PdlEmptyState), findsNothing);
      expect(find.byKey(keys.trip.stageRoutePending), findsOneWidget);
      expect(find.byKey(keys.trip.stageStatTiles), findsNothing);
    });

    testWidgets(
      'sans `commentCount`, aucun fil : le lecteur ne peut pas lire',
      (WidgetTester tester) async {
        await openTrip(tester, tripWithPlaces(), stageSlug: 'j1');
        await tester.drag(
          find.byType(CustomScrollView),
          const Offset(0, -1400),
        );
        await tester.pump();
        await tester.pump();

        expect(find.byType(CommentThread), findsNothing);
      },
    );

    testWidgets('le fil est celui de l\'étape, pas celui du voyage', (
      WidgetTester tester,
    ) async {
      final _StubCommentRepository comments = _StubCommentRepository();
      await openTrip(
        tester,
        fixtureTrip(
          stages: <TripStageDto>[
            fixtureStage(index: 1, stageCount: 2, commentCount: 0),
            fixtureStage(index: 2, stageCount: 2),
          ],
        ),
        stageSlug: 'j1',
        comments: comments,
      );
      await tester.drag(find.byType(CustomScrollView), const Offset(0, -1400));
      await tester.pump();
      await tester.pump();

      expect(find.byType(CommentThread), findsOneWidget);
      expect(
        comments.targets.first,
        const CommentTarget(
          entity: CommentEntity.stage,
          teamSlug: 'n-peloton',
          slug: 'j1',
        ),
      );
    });
  });

  /// La maquette `etape-mobile-cible`, sur la vue d'une étape de la page du
  /// voyage (ledger `MOB-261`).
  group('la vue d\'une étape — maquette cible', () {
    setUp(() => TripMap.debugSkipNativeMap = true);
    tearDown(() => TripMap.debugSkipNativeMap = false);

    const AssetDto gpx = AssetDto(
      id: 'a-gpx',
      fileName: 'j2.gpx',
      contentType: 'application/gpx+xml',
      url: '/api/download/public/j2.gpx',
    );

    // 68,2 km plein nord, une montée, deux points.
    final RouteDetailDto route = RouteDetailDto(
      permissions: kNoPermissions,
      elevationState: 'HD',
      tags: const [],
      id: 'route-gtmc-j2',
      slug: 'gtmc-j2',
      team: kFixtureTeam,
      name: 'GTMC J2',
      media: kEmptyMedia.copyWith(
        assets: kEmptyMedia.assets.copyWith(gpx: gpx),
      ),
      distance: 68200,
      elevationGain: 1120,
      elevationLoss: 1000,
      surfaceType: 'ROAD',
      visibility: 'PUBLIC',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      tracks: <TrackDto>[
        TrackDto(
          line: GeoJsonLineString(
            type: GeoJsonLineStringTypeType.lineString,
            coordinates: <List<double>>[
              for (int i = 0; i <= 68; i++)
                <double>[4, 47 + i * 0.009, 300 + (i % 10) * 20, i * 1000.0],
            ],
          ),
          climbs: const <ClimbDto>[
            ClimbDto(
              startDistance: 20000,
              endDistance: 24000,
              elevationGain: 200,
              averageGradient: 5,
              maxGradient: 8,
              parts: <ClimbPartDto>[],
              name: 'Haut-Folin',
            ),
          ],
        ),
      ],
      waypoints: <WaypointDto>[
        for (final (String id, double km) in <(String, double)>[
          ('w1', 10),
          ('w2', 40),
        ])
          WaypointDto(
            id: id,
            geometry: GeoJsonPoint(
              type: GeoJsonPointTypeType.point,
              coordinates: <double>[4, 47 + km * 0.009],
            ),
            name: 'Point $id',
            type: 'WATER',
            distance: km * 1000,
            origin: 'AUTHOR',
          ),
      ],
      deleted: false,
    );

    TripDto morvan() => fixtureTrip(
      stages: <TripStageDto>[
        fixtureStage(index: 1, route: fixtureStageRoute()),
        fixtureStage(
          index: 2,
          name: 'Château-Chinon → Saulieu',
          // 08:00Z le sam. 21 nov. 2036 : 09:00 à Paris ; arrivée 10:50Z,
          // 11:50.
          dateTime: '2036-11-21T08:00:00Z',
          route: fixtureStageRoute(
            slug: 'gtmc-j2',
            name: 'GTMC J2',
            distance: 68200,
          ),
          startPlaceName: 'Place Notre-Dame, Château-Chinon',
          endPlaceName: 'Basilique Saint-Andoche, Saulieu',
          commentCount: 2,
        ).copyWith(
          averageSpeed: 24,
          estimatedArrival: '2036-11-21T10:50:00Z',
          estimatedDurationMinutes: 170,
          media: kEmptyMedia.copyWith(
            markdown: 'Étape de liaison par le lac des Settons.',
          ),
        ),
        fixtureStage(index: 3),
      ],
    );

    TripWeatherDto weather() => TripWeatherDto(
      status: 'OK',
      stages: <TripStageWeatherDto>[
        TripStageWeatherDto(
          departure: DepartureWeatherDto(
            status: 'OK',
            conditions: fixtureConditions(),
          ),
          stageId: 's2',
          leg: fixtureLeg(groupId: null),
        ),
      ],
      attribution: const WeatherAttributionDto(
        name: 'Open-Meteo.com',
        url: 'https://open-meteo.com/',
      ),
      fetchedAt: '2099-08-10T07:30:00Z',
    );

    testWidgets('etape-mobile-cible', (WidgetTester tester) async {
      tester.view.physicalSize = const Size(402 * 3, 6000 * 3);
      tester.view.devicePixelRatio = 3;
      addTearDown(tester.view.reset);
      final TripDto trip = morvan();
      await tester.pumpWidget(
        app(
          trip,
          repository: _StubTripRepository(trip, weather: weather()),
          overrides: [
            // La géométrie de l'étape vient du lot du voyage, plus d'un GET
            // par parcours.
            tripTracksProvider.overrideWith(
              (Ref ref, TripKey k) => _FixedTracks(
                ref,
                k,
                <String, RouteDetailDto>{'gtmc-j2': route},
              ),
            ),
            appConfigProvider.overrideWith(
              (Ref ref) => Completer<ConfigDto>().future,
            ),
            mapStyleProvider.overrideWith(
              (Ref ref, Brightness b) =>
                  const AsyncValue<ResolvedMapStyle?>.data(null),
            ),
          ],
          home: TripDetailPage(
            teamSlug: trip.team.slug,
            tripSlug: trip.slug,
            stageSlug: 'j2',
          ),
        ),
      );
      for (int i = 0; i < 6; i++) {
        await tester.pump(const Duration(milliseconds: 10));
      }

      // L'ordre des sections, de haut en bas : l'identité du voyage et la
      // barre, puis le panneau de l'étape ; les personnes du voyage avant sa
      // Météo.
      final List<Key> order = <Key>[
        keys.trip.title,
        keys.trip.stageBar,
        keys.trip.stageTitle,
        keys.trip.stageDepartureBlock,
        keys.trip.stageStatTiles,
        keys.trip.stageRouteSection,
        keys.trip.stageWaypoints,
        keys.trip.stageClimbs,
        keys.trip.stageDescriptionSection,
        keys.trip.participants,
        keys.trip.stageWeatherSection,
        keys.trip.stageCommentsSection,
      ];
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

      // La pastille de l'étape cochée ; l'identité du voyage en tête, sa
      // ligne d'équipe et ses badges — plus de « Étape 2 sur 3 ».
      expect(
        tester.widget<PdlChip>(find.byKey(keys.trip.stageChip('j2'))).selected,
        isTrue,
      );
      expect(find.byType(PdlTeamLine), findsOneWidget);
      expect(find.text('Étape 2 sur 3'), findsNothing);

      // Le bloc de départ : l'heure, l'arrivée estimée, les deux lieux.
      Finder inBlock(Finder f) => find.descendant(
        of: find.byKey(keys.trip.stageDepartureBlock),
        matching: f,
      );
      expect(inBlock(find.text('Départ 09:00')), findsOneWidget);
      expect(inBlock(find.text('Arrivée estimée 11:50')), findsOneWidget);
      expect(
        inBlock(find.byKey(keys.trip.stageStartPlaceLink)),
        findsOneWidget,
      );
      expect(inBlock(find.byKey(keys.trip.stageEndPlaceLink)), findsOneWidget);

      // Les tuiles, dans l'ordre fixe.
      Finder inTiles(String text) => find.descendant(
        of: find.byKey(keys.trip.stageStatTiles),
        matching: find.text(text),
      );
      for (final String text in <String>[
        'Distance',
        'Dénivelé positif',
        'Durée estimée',
        'Vitesse moyenne',
        AppFormatters.formatDurationMinutes(170),
      ]) {
        expect(inTiles(text), findsOneWidget, reason: text);
      }
      expect(
        tester.getTopLeft(inTiles('Durée estimée')).dy,
        greaterThan(tester.getTopLeft(inTiles('Distance')).dy),
      );

      // « GPS » dans la barre du haut (MOB-184), plus dans le corps ; la
      // section Parcours garde « Détails ».
      expect(find.byType(GpsButton), findsNothing);
      expect(
        find.descendant(
          of: find.byType(PdlAppBar),
          matching: find.byKey(keys.trip.gps),
        ),
        findsOneWidget,
      );
      expect(find.byKey(keys.routeDetail.details), findsOneWidget);
      // Points et montées repliés.
      expect(find.text('2 points'), findsOneWidget);
      expect(find.text('1 montée'), findsOneWidget);
      expect(find.text('Point w1'), findsNothing);

      // La météo en section, sur la page : le départ, la frise repliée
      // (les commentaires suivent), la source.
      Finder inWeather(Finder f) => find.descendant(
        of: find.byKey(keys.trip.stageWeatherSection),
        matching: f,
      );
      expect(inWeather(find.byKey(keys.ride.weatherSection)), findsOneWidget);
      expect(
        inWeather(find.byKey(keys.rideGroup.departureWeatherTitle)),
        findsOneWidget,
      );
      expect(
        inWeather(
          find.byWidgetPredicate(
            (Widget w) =>
                w is PdlDisclosure && w.key == keys.ride.weatherAlongRoute,
          ),
        ),
        findsOneWidget,
      );
      expect(find.byKey(keys.ride.weatherCheckpoint(0)), findsNothing);
      expect(inWeather(find.textContaining('Prévision du')), findsOneWidget);
      expect(find.text('Voir la fiche complète'), findsNothing);
      expect(tester.takeException(), isNull);
    });
  });

  // ───────────────────────────── « Cols et montées » (ledger `MOB-266`)

  group('cols et montées', () {
    setUp(() => RouteMap.debugSkipNativeMap = true);
    tearDown(() => RouteMap.debugSkipNativeMap = false);

    ClimbDto climbOf(int from, {String? name, int gain = 120}) => ClimbDto(
      startDistance: from,
      endDistance: from + 2000,
      elevationGain: gain,
      averageGradient: 5,
      maxGradient: 8,
      parts: const <ClimbPartDto>[],
      name: name,
    );

    RouteDetailDto routeOf(String slug, List<ClimbDto> climbs) =>
        fixtureRouteDetail(
          slug: slug,
          tracks: <TrackDto>[
            TrackDto(
              line: GeoJsonLineString(
                type: GeoJsonLineStringTypeType.lineString,
                coordinates: <List<double>>[
                  for (int i = 0; i <= 20; i++)
                    <double>[
                      4,
                      47 + i * 0.009,
                      300 + (i % 10) * 20,
                      i * 1000.0,
                    ],
                ],
              ),
              climbs: climbs,
            ),
          ],
        );

    final Map<String, RouteDetailDto> routes = <String, RouteDetailDto>{
      'gtmc-j1': routeOf('gtmc-j1', <ClimbDto>[
        climbOf(2000, name: 'Folin', gain: 130),
        climbOf(8000),
      ]),
      'gtmc-j2': routeOf('gtmc-j2', <ClimbDto>[climbOf(4000, gain: 110)]),
    };

    // Trois étapes : deux avec parcours, la dernière sans.
    final TripDto trip = fixtureTrip(
      stages: <TripStageDto>[
        fixtureStage(index: 1, route: fixtureStageRoute(slug: 'gtmc-j1')),
        fixtureStage(index: 2, route: fixtureStageRoute(slug: 'gtmc-j2')),
        fixtureStage(index: 3),
      ],
    );

    List<Override> overrides() => <Override>[
      for (final MapEntry<String, RouteDetailDto> e in routes.entries)
        routeDetailProvider(RouteKey(teamSlug: 'n-peloton', routeSlug: e.key))
            .overrideWith((Ref ref) async => e.value),
      appConfigProvider.overrideWith(
        (Ref ref) => Completer<ConfigDto>().future,
      ),
      mapStyleProvider.overrideWith(
        (Ref ref, Brightness b) =>
            const AsyncValue<ResolvedMapStyle?>.data(null),
      ),
    ];

    /// La vue de l'étape [stageSlug], sur la page du voyage (ledger
    /// `MOB-261`) ; ses montées se lisent sur la géométrie du lot.
    Future<void> openStageAt(WidgetTester tester, String stageSlug) async {
      tester.view.physicalSize = const Size(402 * 3, 6000 * 3);
      tester.view.devicePixelRatio = 3;
      addTearDown(tester.view.reset);
      await tester.pumpWidget(
        app(
          trip,
          overrides: <Override>[
            ...overrides(),
            tripTracksProvider.overrideWith(
              (Ref ref, TripKey k) =>
                  _FixedTracks(ref, k, <String, RouteDetailDto>{
                    for (final String slug in routes.keys) slug: routes[slug]!,
                  }),
            ),
          ],
          home: TripDetailPage(
            teamSlug: trip.team.slug,
            tripSlug: trip.slug,
            stageSlug: stageSlug,
          ),
        ),
      );
      for (int i = 0; i < 8; i++) {
        await tester.pump(const Duration(milliseconds: 50));
      }
    }

    testWidgets('l\'étape : une ligne ouvre la feuille de détail', (
      WidgetTester tester,
    ) async {
      await openStageAt(tester, 'j1');
      final Finder disclosure = find.byKey(keys.trip.stageClimbs);
      expect(disclosure, findsOneWidget);
      await tester.tap(
        find.descendant(of: disclosure, matching: find.text('Cols et montées')),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));

      await tester.tap(find.byKey(keys.routeDetail.climbRow(1)));
      for (int i = 0; i < 8; i++) {
        await tester.pump(const Duration(milliseconds: 50));
      }
      expect(find.byKey(keys.routeDetail.climbDetailSheet), findsOneWidget);
    });

    testWidgets('l\'étape : une montée de la deuxième piste pose le réticule à '
        'son pied (MOB-265)', (WidgetTester tester) async {
      final RouteDetailDto single = routes['gtmc-j1']!;
      addTearDown(() => routes['gtmc-j1'] = single);
      routes['gtmc-j1'] = twoTrackRoute(single);

      await openStageAt(tester, 'j1');
      await tester.tap(
        find.descendant(
          of: find.byKey(keys.trip.stageClimbs),
          matching: find.text('Cols et montées'),
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));
      expect(find.textContaining(kTwoTrackClimbRange), findsOneWidget);

      await tester.tap(find.byKey(keys.routeDetail.climbRow(1)));
      for (int i = 0; i < 8; i++) {
        await tester.pump(const Duration(milliseconds: 50));
      }
      final TripRouteSection section = tester.widget<TripRouteSection>(
        find.byType(TripRouteSection),
      );
      expectAtTwoTrackClimbFoot(section.cursor!);
    });

    group('« Tous » du voyage', () {
      Future<GoRouter> openAll(WidgetTester tester, TripDto t) async {
        tester.view.physicalSize = const Size(402 * 3, 8000 * 3);
        tester.view.devicePixelRatio = 3;
        addTearDown(tester.view.reset);
        final TripKey tripKey = TripKey(
          teamSlug: t.team.slug,
          tripSlug: t.slug,
        );
        final GoRouter router = GoRouter(
          routes: <RouteBase>[
            GoRoute(
              path: '/',
              builder: (BuildContext _, GoRouterState _) =>
                  TripDetailPage(teamSlug: t.team.slug, tripSlug: t.slug),
            ),
            for (final TripStageDto st in t.stages)
              GoRoute(
                path: Paths.stage(t.team.slug, t.slug, st.slug),
                builder: (BuildContext _, GoRouterState state) =>
                    Text('étape ${state.uri}', key: const Key('stagePage')),
              ),
          ],
        );
        addTearDown(router.dispose);
        await tester.pumpWidget(
          ProviderScope(
            overrides: [
              ...overrides(),
              commentRepositoryProvider.overrideWithValue(
                _StubCommentRepository(),
              ),
              sharedPreferencesProvider.overrideWithValue(prefs),
              tripRepositoryProvider.overrideWithValue(
                _StubTripRepository(t)
                  ..permissions = permissionsFor(member: true),
              ),
              teamRepositoryProvider.overrideWithValue(
                _StubTeamRepository(member: true),
              ),
              tripTracksProvider.overrideWith(
                (Ref ref, TripKey k) => _FixedTracks(
                  ref,
                  k,
                  <String, RouteDetailDto>{
                    for (final String slug in routes.keys) slug: routes[slug]!,
                  },
                ),
              ),
            ],
            child: MaterialApp.router(
              theme: PedalonsTheme.build(Brightness.light),
              routerConfig: router,
            ),
          ),
        );
        for (int i = 0; i < 8; i++) {
          await tester.pump(const Duration(milliseconds: 50));
        }
        expect(tripKey.tripSlug, t.slug);
        return router;
      }

      testWidgets('le résumé, une carte par étape, « Pas de parcours »', (
        WidgetTester tester,
      ) async {
        await openAll(tester, trip);

        final Finder overview = find.byKey(keys.trip.climbsOverview);
        expect(overview, findsOneWidget);
        expect(
          find.descendant(
            of: overview,
            matching: find.text('Cols et montées du voyage'),
          ),
          findsOneWidget,
        );
        // 3 montées, 1 nommée, 130 + 120 + 110 de dénivelé en montée.
        final String summary = tester
            .widget<Text>(find.byKey(keys.trip.climbsSummary))
            .data!;
        expect(summary, contains('3 montées'));
        expect(summary, contains('1 col'));
        expect(summary, contains('360'));

        expect(find.byKey(keys.trip.climbsStage('s1')), findsOneWidget);
        expect(find.byKey(keys.trip.climbsStage('s2')), findsOneWidget);
        expect(find.byKey(keys.trip.climbsRow('s1', 2)), findsOneWidget);
        expect(find.byKey(keys.trip.climbsRow('s2', 1)), findsOneWidget);
        expect(
          find.descendant(
            of: find.byKey(keys.trip.climbsStage('s3')),
            matching: find.text('Pas de parcours'),
          ),
          findsOneWidget,
        );
        // Après les étapes, avant les personnes inscrites.
        final double top = tester.getTopLeft(overview).dy;
        expect(
          top,
          greaterThan(
            tester.getTopLeft(find.byKey(keys.trip.stagesSection)).dy,
          ),
        );
        expect(
          top,
          lessThan(tester.getTopLeft(find.byKey(keys.trip.participants)).dy),
        );
      });

      testWidgets('une étape sans parcours au milieu : pas de trait, et les '
          'suivantes gardent la couleur de leur tracé (MOB-267)', (
        WidgetTester tester,
      ) async {
        await openAll(
          tester,
          fixtureTrip(
            stages: <TripStageDto>[
              fixtureStage(index: 1, route: fixtureStageRoute(slug: 'gtmc-j1')),
              fixtureStage(index: 2),
              fixtureStage(index: 3, route: fixtureStageRoute(slug: 'gtmc-j2')),
            ],
          ),
        );
        List<Color> strokes(Key key) => tester
            .widgetList<PdlColorTrack>(
              find.descendant(
                of: find.byKey(key),
                matching: find.byType(PdlColorTrack),
              ),
            )
            .map((PdlColorTrack t) => t.color)
            .toList();
        final List<Color> first = <Color>[
          MapPalette.light.multiTrackStroke(0).color,
        ];
        final List<Color> second = <Color>[
          MapPalette.light.multiTrackStroke(1).color,
        ];
        for (final Key Function(int) keyOf in <Key Function(int)>[
          (int i) => keys.trip.climbsStage('s$i'),
          (int i) => keys.trip.stageCard('j$i'),
        ]) {
          expect(strokes(keyOf(1)), first);
          expect(strokes(keyOf(2)), isEmpty);
          expect(strokes(keyOf(3)), second);
        }
      });

      testWidgets('toucher une montée ouvre la vue de l\'étape sur place, '
          'puis sa feuille (MOB-261)', (WidgetTester tester) async {
        final GoRouter router = await openAll(tester, trip);
        await tester.tap(find.byKey(keys.trip.climbsRow('s1', 2)));
        for (int i = 0; i < 8; i++) {
          await tester.pump(const Duration(milliseconds: 50));
        }
        // Aucune page de plus : la vue de l'étape, sur la page du voyage.
        expect(find.byKey(const Key('stagePage')), findsNothing);
        expect(router.routerDelegate.currentConfiguration.uri.path, '/');
        expect(
          tester
              .widget<PdlChip>(find.byKey(keys.trip.stageChip('j1')))
              .selected,
          isTrue,
        );
        expect(find.byKey(keys.trip.stageTitle), findsOneWidget);
        expect(find.byKey(keys.routeDetail.climbDetailSheet), findsOneWidget);
      });

      testWidgets('un voyage d\'une étape : pas de section', (
        WidgetTester tester,
      ) async {
        await openAll(
          tester,
          fixtureTrip(
            stages: <TripStageDto>[
              fixtureStage(
                index: 1,
                stageCount: 1,
                route: fixtureStageRoute(slug: 'gtmc-j1'),
              ),
            ],
          ),
        );
        expect(find.byKey(keys.trip.climbsOverview), findsNothing);
      });

      testWidgets('une étape sans géométrie n\'affiche pas « Aucune montée »', (
        WidgetTester tester,
      ) async {
        final RouteDetailDto removed = routes.remove('gtmc-j2')!;
        addTearDown(() => routes['gtmc-j2'] = removed);
        await openAll(tester, trip);
        expect(find.byKey(keys.trip.climbsStage('s1')), findsOneWidget);
        expect(find.byKey(keys.trip.climbsStage('s2')), findsNothing);
        expect(find.text('Aucune montée'), findsNothing);
      });

      testWidgets('texte agrandi : les cartes empilées ne débordent pas', (
        WidgetTester tester,
      ) async {
        tester.platformDispatcher.textScaleFactorTestValue = 1.3;
        addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
        await openAll(tester, trip);
        expect(find.byKey(keys.trip.climbsRow('s1', 2)), findsOneWidget);
        expect(tester.takeException(), isNull);
      });

      testWidgets('aucune montée : pas de section', (
        WidgetTester tester,
      ) async {
        routes
          ..['gtmc-j1'] = routeOf('gtmc-j1', const <ClimbDto>[])
          ..['gtmc-j2'] = routeOf('gtmc-j2', const <ClimbDto>[]);
        addTearDown(() {
          routes['gtmc-j1'] = routeOf('gtmc-j1', <ClimbDto>[
            climbOf(2000, name: 'Folin', gain: 130),
            climbOf(8000),
          ]);
          routes['gtmc-j2'] = routeOf('gtmc-j2', <ClimbDto>[
            climbOf(4000, gain: 110),
          ]);
        });
        await openAll(tester, trip);
        expect(find.byKey(keys.trip.climbsOverview), findsNothing);
      });
    });
  });
}
