import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/config/locale_context.dart';
import 'package:pedalons/config/paths.generated.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/rides/data/ride_editor_repository.dart';
import 'package:pedalons/features/tags/providers/team_tags_provider.dart';
import 'package:pedalons/features/teams/data/team_repository.dart';
import 'package:pedalons/features/trips/data/trip_repository.dart';
import 'package:pedalons/features/trips/presentation/pages/trip_editor_page.dart';
import 'package:pedalons/features/trips/providers/trip_detail_provider.dart';
import 'package:pedalons/features/rides/presentation/widgets/editor/editor_media_actions.dart';
import 'package:pedalons/features/rides/presentation/widgets/editor/rich_markdown_editor_field.dart';
import 'package:pedalons/features/trips/presentation/widgets/editor/trip_stage_editor.dart';
import 'package:pedalons/core/utils/formatters.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/content_permissions.dart';
import '../../support/link_over_form.dart';
import '../../support/localization.dart';
import 'trip_fixtures.dart';

/// L'éditeur de voyage (ledger `MOB-162`) : le refus pour qui n'organise pas,
/// et surtout **ce qui part** — la requête que le serveur appliquera champ par
/// champ, étapes comprises.
class _StubTrips implements TripRepository {
  _StubTrips(this.trip);

  TripDto trip;

  /// Les refus à rendre, un par écriture.
  final List<Object> failures = <Object>[];
  final List<TripRequest> created = <TripRequest>[];
  final List<TripRequest> updated = <TripRequest>[];
  ContentPermissionsDto? permissions;

  /// Si posé, la prochaine lecture du voyage attend ce completer.
  Completer<TripDto>? nextRead;

  @override
  Future<TripDto> getTrip(String teamSlug, String tripSlug) async {
    final Completer<TripDto>? pending = nextRead;
    if (pending != null) {
      nextRead = null;
      return pending.future;
    }
    return permissions == null
        ? trip
        : trip.copyWith(permissions: permissions!);
  }

  @override
  Future<TripDto> createTrip(String teamSlug, TripRequest request) async {
    created.add(request);
    return trip.copyWith(slug: 'nouveau-voyage', name: request.name);
  }

  @override
  Future<TripDto> updateTrip(
    String teamSlug,
    String tripSlug,
    TripRequest request,
  ) async {
    updated.add(request);
    if (failures.isNotEmpty) throw failures.removeAt(0);
    return trip.copyWith(name: request.name);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _StubEditor implements RideEditorRepository {
  @override
  Future<List<RouteDetailDto>> routesBulk(
    String teamSlug,
    List<String> slugs,
  ) async => const <RouteDetailDto>[];

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

TeamDetailDto _team({String? role, bool enableTrips = true}) => TeamDetailDto(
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
  about: kEmptyMedia,
  visibility: 'PUBLIC',
  enableTrips: enableTrips,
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
);

class _StubTeams implements TeamRepository {
  _StubTeams(this.role, {this.enableTrips = true});

  final String? role;
  final bool enableTrips;

  @override
  Future<TeamDetailDto> getTeam(String slug) async =>
      _team(role: role, enableTrips: enableTrips);

  @override
  Future<List<TeamDetailDto>> getMyTeams() async => role == null
      ? <TeamDetailDto>[]
      : <TeamDetailDto>[_team(role: role, enableTrips: enableTrips)];

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);

  late SharedPreferences prefs;
  setUp(() async {
    setCurrentLocale('fr');
    SharedPreferences.setMockInitialValues(<String, Object>{});
    prefs = await SharedPreferences.getInstance();
  });

  Future<void> settle(WidgetTester tester, [int pumps = 6]) async {
    for (int i = 0; i < pumps; i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }
  }

  Future<void> open(
    WidgetTester tester, {
    required _StubTrips trips,
    String? role = 'ORGANIZER',
    String? tripSlug,
    bool enableTrips = true,
  }) async {
    // Un écran haut : le formulaire est long, et seul ce qui est construit
    // se trouve.
    tester.view.physicalSize = const Size(1200, 6000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);

    final GoRouter router = GoRouter(
      initialLocation: '/editor',
      routes: <RouteBase>[
        GoRoute(
          path: '/editor',
          builder: (BuildContext _, GoRouterState _) =>
              TripEditorPage(teamSlug: 'n-peloton', tripSlug: tripSlug),
        ),
        GoRoute(
          path: PathVariants.trip(':teamSlug', ':tripSlug')['fr']!,
          builder: (BuildContext _, GoRouterState state) =>
              Text('voyage ${state.pathParameters['tripSlug']}'),
        ),
      ],
    );
    // Le droit sur le voyage modifié, tel que le serveur le calcule pour ce
    // rôle (docs/LEDGER_*.md MOB-137).
    trips.permissions ??= permissionsFor(member: role != null, role: role);
    await tester.pumpWidget(
      ProviderScope(
        retry: (int _, Object _) => null,
        overrides: [
          sharedPreferencesProvider.overrideWithValue(prefs),
          tripRepositoryProvider.overrideWithValue(trips),
          rideEditorRepositoryProvider.overrideWithValue(_StubEditor()),
          teamRepositoryProvider.overrideWithValue(
            _StubTeams(role, enableTrips: enableTrips),
          ),
          teamTagsProvider.overrideWith(
            (Ref ref, ({String teamSlug, TagTarget type}) key) async =>
                <TagWithUsageDto>[],
          ),
        ],
        child: MaterialApp.router(
          theme: PedalonsTheme.build(Brightness.light),
          routerConfig: router,
        ),
      ),
    );
    await settle(tester);
  }

  testWidgets('un simple membre lit un refus, pas un formulaire', (
    WidgetTester tester,
  ) async {
    await open(tester, trips: _StubTrips(fixtureTrip()), role: 'MEMBER');

    expect(find.byKey(keys.tripEditor.forbidden), findsOneWidget);
    expect(find.byKey(keys.tripEditor.saveButton), findsNothing);
  });

  testWidgets('module voyages coupé : le même écran, un autre message', (
    WidgetTester tester,
  ) async {
    await open(tester, trips: _StubTrips(fixtureTrip()), enableTrips: false);

    expect(find.byKey(keys.tripEditor.forbidden), findsOneWidget);
    expect(
      find.text(
        'Les voyages ou les parcours sont désactivés pour cette équipe.',
      ),
      findsOneWidget,
    );
  });

  testWidgets('modifier sans canEdit : le refus, même pour un organisateur', (
    WidgetTester tester,
  ) async {
    final _StubTrips trips = _StubTrips(fixtureTrip())
      ..permissions = kNoPermissions;
    await open(tester, trips: trips, tripSlug: 'gtmc-bromance');

    expect(find.byKey(keys.tripEditor.forbidden), findsOneWidget);
  });

  testWidgets('sans nom : rien ne part, le champ le dit', (
    WidgetTester tester,
  ) async {
    final _StubTrips trips = _StubTrips(fixtureTrip());
    await open(tester, trips: trips);

    await tester.tap(find.byKey(keys.tripEditor.saveButton));
    await tester.pump();

    expect(trips.created, isEmpty);
    expect(find.byKey(keys.tripEditor.errorBanner), findsOneWidget);
    expect(find.text('Entre 1 et 200 caractères'), findsOneWidget);
  });

  testWidgets('créer envoie un brouillon d\'une étape, puis ouvre le voyage', (
    WidgetTester tester,
  ) async {
    final _StubTrips trips = _StubTrips(fixtureTrip());
    await open(tester, trips: trips);

    await tester.enterText(find.byKey(keys.tripEditor.nameField), 'GTMC');
    await tester.tap(find.byKey(keys.tripEditor.saveButton));
    await settle(tester, 4);

    final TripRequest request = trips.created.single;
    expect(request.name, 'GTMC');
    expect(request.status, 'DRAFT');
    expect(request.visibility, 'PUBLIC');
    // Une heure murale, sans offset : le serveur refuse un `Z`.
    expect(request.dateTime, matches(RegExp(r'^\d{4}-\d\d-\d\dT08:00:00$')));
    expect(request.stages.single.name, 'Étape 1');
    expect(request.stages.single.id, isNull);
    expect(request.stages.single.dateTime, request.dateTime);
    expect(find.text('voyage nouveau-voyage'), findsOneWidget);
  });

  testWidgets(
    'la description d\'une étape offre l\'éditeur riche et ses images '
    '(MOB-231)',
    (WidgetTester tester) async {
      await open(tester, trips: _StubTrips(fixtureTrip()));

      final RichMarkdownEditorField stage = tester.widget(
        find.ancestor(
          of: find.byKey(keys.tripEditor.stageMarkdown(0)),
          matching: find.byType(RichMarkdownEditorField),
        ),
      );
      expect(stage.onInsertImage, isNotNull);
    },
  );

  testWidgets('une image d\'étape part avec l\'étape, et rien ne s\'enregistre '
      'pendant son envoi (MOB-231)', (WidgetTester tester) async {
    final _StubTrips trips = _StubTrips(fixtureTrip());
    await open(tester, trips: trips);
    await tester.enterText(find.byKey(keys.tripEditor.nameField), 'GTMC');
    await tester.pump();

    final EditorMediaActions<TripStageEditor> stage = tester.state(
      find.byType(TripStageEditor),
    );
    stage.setMediaUploading(true);
    await tester.pump();
    await tester.tap(
      find.byKey(keys.tripEditor.saveButton),
      warnIfMissed: false,
    );
    await settle(tester, 4);
    expect(trips.created, isEmpty);

    // L'image, puis sa directive, sans image d'écran entre les deux.
    stage.setMediaUploading(false);
    stage.applyMedia(
      stage.editedMedia.copyWith(
        assets: const AssetsDto(
          images: <AssetDto>[
            AssetDto(
              id: 'a1',
              fileName: 'col.jpg',
              contentType: 'image/jpeg',
              url: 'https://x.test/a1',
            ),
          ],
          attachments: <AssetDto>[],
        ),
      ),
    );
    stage.markdownController.text = '::asset{#a1}';
    await tester.pump();
    await tester.tap(find.byKey(keys.tripEditor.saveButton));
    await settle(tester, 4);

    final MediaDto media = trips.created.single.stages.single.media;
    expect(media.assets.images.single.id, 'a1');
    expect(media.markdown, '::asset{#a1}');
  });

  testWidgets('« Ajouter une étape » la pose le lendemain, à la même heure', (
    WidgetTester tester,
  ) async {
    final _StubTrips trips = _StubTrips(fixtureTrip());
    await open(tester, trips: trips);

    await tester.enterText(find.byKey(keys.tripEditor.nameField), 'GTMC');
    await tester.tap(find.byKey(keys.tripEditor.addStageButton));
    await tester.pump();
    expect(find.byKey(keys.tripEditor.stage(1)), findsOneWidget);

    await tester.tap(find.byKey(keys.tripEditor.saveButton));
    await settle(tester, 4);

    final List<StageRequest> stages = trips.created.single.stages;
    expect(stages.map((StageRequest s) => s.name), <String>[
      'Étape 1',
      'Étape 2',
    ]);
    final DateTime first = DateTime.parse(stages.first.dateTime);
    final DateTime second = DateTime.parse(stages.last.dateTime);
    expect(second.difference(first), const Duration(days: 1));
    expect(second.hour, 8);
  });

  testWidgets('modifier renvoie les étapes, leur parcours et leurs lieux tels '
      'quels', (WidgetTester tester) async {
    final TripDto trip = fixtureTrip(
      dateTime: '2026-08-12T07:00:00Z',
      stages: <TripStageDto>[
        fixtureStage(
          index: 1,
          stageCount: 2,
          dateTime: '2026-08-12T07:00:00Z',
          route: fixtureStageRoute(),
          startPlaceName: 'Clermont',
          endPlaceName: 'Volvic',
        ),
        fixtureStage(index: 2, stageCount: 2, dateTime: '2026-08-13T07:00:00Z'),
      ],
    );
    final _StubTrips trips = _StubTrips(trip);
    await open(tester, trips: trips, tripSlug: trip.slug);

    // Les noms viennent du voyage, pas d'un appel de plus.
    expect(find.text('Clermont'), findsOneWidget);
    expect(find.textContaining('GTMC J1'), findsOneWidget);

    await tester.enterText(
      find.byKey(keys.tripEditor.nameField),
      'Nouveau nom',
    );
    await tester.tap(find.byKey(keys.tripEditor.saveButton));
    await settle(tester, 4);

    final TripRequest request = trips.updated.single;
    expect(request.name, 'Nouveau nom');
    expect(request.stages.map((StageRequest s) => s.id), <String>['s1', 's2']);
    expect(request.stages.first.routeSlug, 'gtmc-j1');
    expect(request.stages.first.startPlaceId, 'p-start-1');
    expect(request.stages.first.endPlaceId, 'p-end-1');
    expect(request.stages.first.dateTime, '2026-08-12T09:00:00');
    expect(request.stages.last.dateTime, '2026-08-13T09:00:00');
    expect(request.dateTime, '2026-08-12T09:00:00');
    // La version lue à l'ouverture part avec l'écriture (MOB-288).
    expect(request.expectedVersion, trip.version);
  });

  testWidgets(
    'la version envoyée est celle lue à l\'ouverture, même si la fiche est '
    'rechargée entre-temps (MOB-288)',
    (WidgetTester tester) async {
      final TripDto trip = fixtureTrip();
      final _StubTrips trips = _StubTrips(trip);
      await open(tester, trips: trips, tripSlug: trip.slug);

      // Quelqu'un d'autre enregistre : la fiche est relue sous le formulaire.
      trips.trip = trip.copyWith(version: trip.version + 3);
      ProviderScope.containerOf(
        tester.element(find.byType(TripEditorPage)),
      ).invalidate(
        tripDetailProvider(TripKey(teamSlug: 'n-peloton', tripSlug: trip.slug)),
      );
      await settle(tester);

      await tester.enterText(
        find.byKey(keys.tripEditor.nameField),
        'Autre nom',
      );
      await tester.tap(find.byKey(keys.tripEditor.saveButton));
      await settle(tester);
      expect(trips.updated.single.expectedVersion, trip.version);
    },
  );

  testWidgets('409 TRIP_VERSION_CONFLICT : rien d\'écrasé, recharger ramène au '
      'voyage (MOB-288)', (WidgetTester tester) async {
    final TripDto trip = fixtureTrip();
    final _StubTrips trips = _StubTrips(trip)
      ..failures.add(
        DioException(
          requestOptions: RequestOptions(path: '/trips'),
          type: DioExceptionType.badResponse,
          response: Response<dynamic>(
            requestOptions: RequestOptions(path: '/trips'),
            statusCode: 409,
            data: <String, dynamic>{'code': 'TRIP_VERSION_CONFLICT'},
          ),
        ),
      );
    await open(tester, trips: trips, tripSlug: trip.slug);
    await tester.enterText(find.byKey(keys.tripEditor.nameField), 'Autre nom');
    await tester.tap(find.byKey(keys.tripEditor.saveButton));
    for (int i = 0; i < 12; i++) {
      await tester.pump(const Duration(milliseconds: 50));
    }
    expect(find.text('Le voyage a changé'), findsOneWidget);

    await tester.tap(find.text('Recharger le voyage'));
    for (int i = 0; i < 12; i++) {
      await tester.pump(const Duration(milliseconds: 50));
    }
    expect(find.text('voyage ${trip.slug}'), findsOneWidget);
    expect(trips.updated, hasLength(1));
  });

  testWidgets(
    'descendre une étape échange les rangs, ids gardés, jours en place',
    (WidgetTester tester) async {
      final TripDto trip = fixtureTrip(
        stages: <TripStageDto>[
          fixtureStage(index: 1, stageCount: 2),
          fixtureStage(
            index: 2,
            stageCount: 2,
            dateTime: '2099-08-13T07:00:00Z',
          ),
        ],
      );
      final _StubTrips trips = _StubTrips(trip);
      await open(tester, trips: trips, tripSlug: trip.slug);

      await tester.tap(find.byKey(keys.tripEditor.stageDown(0)));
      await tester.pump();
      await tester.tap(find.byKey(keys.tripEditor.saveButton));
      await settle(tester, 4);

      expect(
        trips.updated.single.stages.map((StageRequest s) => s.id),
        <String>['s2', 's1'],
      );
      expect(
        trips.updated.single.stages.map((StageRequest s) => s.dateTime),
        <String>['2099-08-12T08:00:00', '2099-08-13T08:00:00'],
      );
    },
  );

  testWidgets('retirer une étape enregistrée demande confirmation', (
    WidgetTester tester,
  ) async {
    final TripDto trip = fixtureTrip(
      stages: <TripStageDto>[
        fixtureStage(index: 1, stageCount: 2),
        fixtureStage(index: 2, stageCount: 2),
      ],
    );
    final _StubTrips trips = _StubTrips(trip);
    await open(tester, trips: trips, tripSlug: trip.slug);

    await tester.tap(find.byKey(keys.tripEditor.stageRemove(0)));
    await settle(tester, 20);
    expect(find.text('Retirer cette étape ?'), findsOneWidget);
    expect(find.byKey(keys.tripEditor.stage(1)), findsOneWidget);

    await tester.tap(find.byKey(keys.profile.confirmDestructiveButton));
    await settle(tester, 20);
    expect(find.byKey(keys.tripEditor.stage(1)), findsNothing);

    await tester.tap(find.byKey(keys.tripEditor.saveButton));
    await settle(tester, 4);
    expect(trips.updated.single.stages.map((StageRequest s) => s.id), <String>[
      's2',
    ]);
  });

  group('les dates (MOB-281)', () {
    // 12, 13 et 14 août 2026, 9 h à Paris.
    TripDto threeDays({
      String dateTime = '2026-08-12T07:00:00Z',
      List<String> days = const <String>['12', '13', '14'],
    }) => fixtureTrip(
      dateTime: dateTime,
      stages: <TripStageDto>[
        for (final (int i, String day) in days.indexed)
          fixtureStage(
            index: i + 1,
            stageCount: days.length,
            dateTime: '2026-08-${day}T07:00:00Z',
          ),
      ],
    );

    Future<void> pickDay(WidgetTester tester, Key row, int day) async {
      await tester.tap(find.byKey(row));
      await tester.pumpAndSettle();
      await tester.tap(
        find.descendant(
          of: find.byType(DatePickerDialog),
          matching: find.text('$day'),
        ),
      );
      await tester.pump();
      await tester.tap(find.text('OK'));
      await tester.pumpAndSettle();
    }

    Future<TripRequest> saved(WidgetTester tester, _StubTrips trips) async {
      await tester.tap(find.byKey(keys.tripEditor.saveButton));
      await settle(tester, 4);
      return trips.updated.single;
    }

    List<String> datesOf(TripRequest r) => <String>[
      for (final StageRequest s in r.stages) s.dateTime,
    ];

    testWidgets('changer le départ décale toutes les étapes, et le dit', (
      WidgetTester tester,
    ) async {
      final TripDto trip = threeDays();
      final _StubTrips trips = _StubTrips(trip);
      await open(tester, trips: trips, tripSlug: trip.slug);
      expect(find.byKey(keys.tripEditor.departureDiffers), findsNothing);

      await pickDay(tester, keys.tripEditor.dateRow, 19);
      expect(
        find.text('Les 3 étapes ont été décalées de 7 jours.'),
        findsOneWidget,
      );

      final TripRequest request = await saved(tester, trips);
      expect(request.dateTime, '2026-08-19T09:00:00');
      expect(datesOf(request), <String>[
        '2026-08-19T09:00:00',
        '2026-08-20T09:00:00',
        '2026-08-21T09:00:00',
      ]);
    });

    testWidgets('« Annuler » défait plusieurs décalages d\'un coup', (
      WidgetTester tester,
    ) async {
      final TripDto trip = threeDays();
      final _StubTrips trips = _StubTrips(trip);
      await open(tester, trips: trips, tripSlug: trip.slug);

      await pickDay(tester, keys.tripEditor.dateRow, 19);
      await pickDay(tester, keys.tripEditor.dateRow, 20);
      expect(
        find.text('Les 3 étapes ont été décalées de 8 jours.'),
        findsOneWidget,
      );
      await tester.tap(find.byKey(keys.tripEditor.undoShift));
      await tester.pump();
      expect(find.byKey(keys.tripEditor.departureShift), findsNothing);

      final TripRequest request = await saved(tester, trips);
      expect(request.dateTime, '2026-08-12T09:00:00');
      expect(datesOf(request).last, '2026-08-14T09:00:00');
    });

    testWidgets('une étape qui devient la plus tôt emmène le départ ; hors de '
        'l\'ordre, elle se trie avec sa carte', (WidgetTester tester) async {
      final TripDto trip = threeDays();
      final _StubTrips trips = _StubTrips(trip);
      await open(tester, trips: trips, tripSlug: trip.slug);

      await pickDay(tester, keys.tripEditor.stageDate(1), 10);
      expect(find.text('L\'étape 2 part avant l\'étape 1.'), findsOneWidget);
      expect(find.byKey(keys.tripEditor.stageFinding(0)), findsNothing);

      await tester.tap(find.byKey(keys.tripEditor.sortStages(1)));
      await tester.pump();
      expect(find.text('1 jour sans étape'), findsNWidgets(2));
      expect(
        tester
            .widget<TextField>(find.byKey(keys.tripEditor.stageName(0)))
            .controller!
            .text,
        'J2',
      );

      final TripRequest request = await saved(tester, trips);
      expect(request.dateTime, '2026-08-10T09:00:00');
      expect(request.stages.map((StageRequest s) => s.id), <String>[
        's2',
        's1',
        's3',
      ]);
    });

    testWidgets('le même jour et un jour sans étape se disent entre les '
        'cartes', (WidgetTester tester) async {
      final TripDto trip = threeDays(days: <String>['12', '12', '15']);
      await open(tester, trips: _StubTrips(trip), tripSlug: trip.slug);

      expect(find.text('Le même jour que l\'étape 1'), findsOneWidget);
      expect(find.text('2 jours sans étape'), findsOneWidget);
    });

    testWidgets('un départ enregistré qui n\'est pas celui des étapes se dit, '
        'sans rendre le voyage modifié', (WidgetTester tester) async {
      final TripDto trip = threeDays(dateTime: '2026-08-10T07:00:00Z');
      final _StubTrips trips = _StubTrips(trip);
      await open(tester, trips: trips, tripSlug: trip.slug);

      expect(find.byKey(keys.tripEditor.departureDiffers), findsOneWidget);
      expect(
        tester
            .widget<PopScope<Object?>>(
              find.byWidgetPredicate((Widget w) => w is PopScope),
            )
            .canPop,
        isTrue,
      );
      await tester.tap(find.byKey(keys.tripEditor.leaveWithStages));
      await tester.pump();
      expect(find.byKey(keys.tripEditor.departureDiffers), findsNothing);

      final TripRequest request = await saved(tester, trips);
      expect(request.dateTime, '2026-08-12T09:00:00');
      expect(datesOf(request).first, '2026-08-12T09:00:00');
    });

    testWidgets('des étapes de plusieurs fuseaux se rangent par instant', (
      WidgetTester tester,
    ) async {
      // Tokyo 8 h (la veille à 23 h UTC), puis Paris 7 h : dans l'ordre.
      final TripDto trip = fixtureTrip(
        dateTime: '2026-08-11T23:00:00Z',
        stages: <TripStageDto>[
          fixtureStage(
            index: 1,
            stageCount: 2,
            dateTime: '2026-08-11T23:00:00Z',
            timezone: 'Asia/Tokyo',
            startPlaceName: 'Tokyo',
          ),
          fixtureStage(
            index: 2,
            stageCount: 2,
            dateTime: '2026-08-12T05:00:00Z',
            startPlaceName: 'Paris',
          ),
        ],
      ).copyWith(timezone: 'Asia/Tokyo');
      await open(tester, trips: _StubTrips(trip), tripSlug: trip.slug);

      expect(find.byKey(keys.tripEditor.departureDiffers), findsNothing);
      expect(find.text('Le même jour que l\'étape 1'), findsOneWidget);
    });

    testWidgets('chaque étape dit « heure de … » quand son fuseau diffère de '
        'celui du lecteur (MOB-231)', (WidgetTester tester) async {
      AppFormatters.setDisplayTimezone('Europe/Paris');
      addTearDown(() => AppFormatters.setDisplayTimezone(null));
      final TripDto trip = fixtureTrip(
        dateTime: '2026-08-11T23:00:00Z',
        stages: <TripStageDto>[
          fixtureStage(
            index: 1,
            stageCount: 2,
            dateTime: '2026-08-11T23:00:00Z',
            timezone: 'Asia/Tokyo',
            startPlaceName: 'Tokyo',
          ),
          fixtureStage(
            index: 2,
            stageCount: 2,
            dateTime: '2026-08-12T05:00:00Z',
            startPlaceName: 'Paris',
          ),
        ],
      ).copyWith(timezone: 'Asia/Tokyo');
      await open(tester, trips: _StubTrips(trip), tripSlug: trip.slug);

      expect(
        find.descendant(
          of: find.byKey(keys.tripEditor.stageZoneMention(0)),
          matching: find.textContaining('heure de Tokyo'),
        ),
        findsOneWidget,
      );
      expect(
        find.descendant(
          of: find.byKey(keys.tripEditor.stageZoneMention(1)),
          matching: find.textContaining('heure'),
        ),
        findsNothing,
      );
    });
  });

  // Ledger `MOB-279`, `MOB-289` : le voyage vient d'être enregistré, donc
  // invalidé ; le formulaire ne se construit pas sur sa valeur précédente.
  testWidgets('rouvrir pendant la relecture attend le voyage à jour', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(1200, 6000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);

    const TripKey key = TripKey(
      teamSlug: 'n-peloton',
      tripSlug: 'gtmc-bromance',
    );
    final _StubTrips trips = _StubTrips(
      fixtureTrip().copyWith(name: 'Ancien nom'),
    )..permissions = permissionsFor(member: true, role: 'ORGANIZER');
    final GoRouter router = GoRouter(
      initialLocation: '/',
      routes: <RouteBase>[
        GoRoute(
          path: '/',
          builder: (BuildContext _, GoRouterState _) => Consumer(
            builder: (BuildContext _, WidgetRef ref, Widget? _) {
              ref.watch(tripDetailProvider(key));
              return const Text('fiche');
            },
          ),
        ),
        GoRoute(
          path: '/editor',
          builder: (BuildContext _, GoRouterState _) => const TripEditorPage(
            teamSlug: 'n-peloton',
            tripSlug: 'gtmc-bromance',
          ),
        ),
      ],
    );
    await tester.pumpWidget(
      ProviderScope(
        retry: (int _, Object _) => null,
        overrides: [
          sharedPreferencesProvider.overrideWithValue(prefs),
          tripRepositoryProvider.overrideWithValue(trips),
          rideEditorRepositoryProvider.overrideWithValue(_StubEditor()),
          teamRepositoryProvider.overrideWithValue(_StubTeams('ORGANIZER')),
          teamTagsProvider.overrideWith(
            (Ref ref, ({String teamSlug, TagTarget type}) key) async =>
                <TagWithUsageDto>[],
          ),
        ],
        child: MaterialApp.router(
          theme: PedalonsTheme.build(Brightness.light),
          routerConfig: router,
        ),
      ),
    );
    await settle(tester);

    final Completer<TripDto> reread = Completer<TripDto>();
    trips.nextRead = reread;
    ProviderScope.containerOf(tester.element(find.text('fiche')))
        .invalidate(tripDetailProvider(key));
    await tester.pump();
    router.go('/editor');
    await settle(tester);
    expect(find.byKey(keys.tripEditor.nameField), findsNothing);

    reread.complete(
      trips.trip.copyWith(name: 'Nouveau nom', permissions: trips.permissions!),
    );
    await settle(tester);
    expect(find.byKey(keys.tripEditor.nameField), findsOneWidget);
    expect(find.text('Nouveau nom'), findsOneWidget);
    expect(find.text('Ancien nom'), findsNothing);
  });

  testWidgets('un lien reçu pendant la saisie demande avant de la jeter '
      '(MOB-294)', (WidgetTester tester) async {
    await open(
      tester,
      trips: _StubTrips(fixtureTrip()),
      tripSlug: 'gtmc-bromance',
    );
    await tester.enterText(find.byKey(keys.tripEditor.nameField), 'Autre nom');
    await tester.pump();

    await expectLinkAsksBeforeDiscarding(
      tester,
      field: find.byKey(keys.tripEditor.nameField),
      typed: 'Autre nom',
    );
  });
}
