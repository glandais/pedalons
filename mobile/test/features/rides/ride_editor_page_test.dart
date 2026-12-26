import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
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
import 'package:pedalons/features/rides/data/ride_repository.dart';
import 'package:pedalons/features/rides/providers/ride_detail_provider.dart';
import 'package:pedalons/features/rides/presentation/pages/ride_editor_page.dart';
import 'package:pedalons/features/tags/providers/team_tags_provider.dart';
import 'package:pedalons/features/teams/data/team_repository.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/content_permissions.dart';
import '../../support/link_over_form.dart';
import '../../support/localization.dart';
import 'ride_fixtures.dart';
import 'ride_template_fixtures.dart';

/// L'éditeur de sortie (ledger `MOB-80`) : le refus pour qui n'organise pas,
/// et surtout **ce qui part** — la requête que le serveur appliquera champ par
/// champ, absents compris.
class _StubRides implements RideRepository {
  _StubRides(this.ride);

  RideDto ride;
  final List<RideRequest> created = <RideRequest>[];
  final List<RideRequest> updated = <RideRequest>[];

  /// Le bloc `permissions` que le serveur calcule pour l'appelant (docs/
  /// LEDGER_*.md MOB-137) ; nul, celui du jeu d'essai.
  ContentPermissionsDto? permissions;

  /// Les erreurs que lèvent les prochains enregistrements, dans l'ordre ;
  /// vide, un succès.
  final List<Object> failures = <Object>[];

  /// Si posé, la prochaine lecture de la sortie attend ce completer.
  Completer<RideDto>? nextRead;

  @override
  Future<RideDto> getRide(String teamSlug, String rideSlug) async {
    final Completer<RideDto>? pending = nextRead;
    if (pending != null) {
      nextRead = null;
      return pending.future;
    }
    return permissions == null
        ? ride
        : ride.copyWith(permissions: permissions!);
  }

  @override
  Future<RideDto> createRide(String teamSlug, RideRequest request) async {
    created.add(request);
    if (failures.isNotEmpty) throw failures.removeAt(0);
    return ride.copyWith(slug: 'nouvelle-sortie', name: request.name);
  }

  @override
  Future<RideDto> updateRide(
    String teamSlug,
    String rideSlug,
    RideRequest request,
  ) async {
    updated.add(request);
    if (failures.isNotEmpty) throw failures.removeAt(0);
    return ride.copyWith(name: request.name);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _StubEditor implements RideEditorRepository {
  /// Le modèle que rend [getTemplate].
  RideTemplateDto? template;

  /// Les sorties passées ; `null`, la lecture échoue (hors ligne).
  List<PublicationDtoRide>? pastRides;

  /// La lecture des sorties passées ne répond jamais.
  bool stalled = false;

  @override
  Future<RideTemplateDto> getTemplate(
    String teamSlug,
    String templateSlug,
  ) async => template!;

  @override
  Future<List<PublicationDtoRide>> templatePastRides(
    String teamSlug,
    String templateId,
  ) async {
    if (stalled) await Completer<void>().future;
    return pastRides ?? (throw DioException(requestOptions: RequestOptions()));
  }

  @override
  Future<RideTemplateListResponse> searchTemplates(
    String teamSlug, {
    String? search,
    int page = 0,
  }) async => RideTemplateListResponse(
    templates: <RideTemplateDto>[?template],
    total: template == null ? 0 : 1,
    page: 0,
    size: 20,
  );

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// Les deux réglages d'équipe de la taille des groupes et du capitaine
/// (ledger `API-237`) ; remis à vrai avant chaque test.
bool _groupCapacity = true;
bool _groupLeader = true;

TeamDetailDto _team({String? role}) => TeamDetailDto(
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
    assets: AssetsDto(images: <AssetDto>[], attachments: <AssetDto>[]),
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
  enableGroupCapacity: _groupCapacity,
  enableGroupLeader: _groupLeader,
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
  _StubTeams(this.role);

  final String? role;

  @override
  Future<TeamDetailDto> getTeam(String slug) async => _team(role: role);

  @override
  Future<List<TeamDetailDto>> getMyTeams() async =>
      role == null ? <TeamDetailDto>[] : <TeamDetailDto>[_team(role: role)];

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);

  late SharedPreferences prefs;
  setUp(() async {
    _groupCapacity = true;
    _groupLeader = true;
    setCurrentLocale('fr');
    SharedPreferences.setMockInitialValues(<String, Object>{});
    prefs = await SharedPreferences.getInstance();
  });

  Future<void> open(
    WidgetTester tester, {
    required _StubRides rides,
    String? role = 'ORGANIZER',
    String? rideSlug,
    String? templateSlug,
    _StubEditor? editor,
  }) async {
    // Un écran haut : le formulaire est long, et seul ce qui est construit
    // se trouve.
    tester.view.physicalSize = const Size(1200, 4000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);

    final GoRouter router = GoRouter(
      initialLocation: '/editor',
      routes: <RouteBase>[
        GoRoute(
          path: '/editor',
          builder: (BuildContext _, GoRouterState _) => RideEditorPage(
            teamSlug: 'n-peloton',
            rideSlug: rideSlug,
            templateSlug: templateSlug,
          ),
        ),
        GoRoute(
          path: '/equipes/:teamSlug/sorties/:rideSlug',
          builder: (BuildContext _, GoRouterState state) =>
              Text('fiche ${state.pathParameters['rideSlug']}'),
        ),
        GoRoute(
          path: PathVariants.rideTemplates(':teamSlug')['fr']!,
          builder: (BuildContext _, GoRouterState state) =>
              Text('liste modèles ${state.pathParameters['teamSlug']}'),
        ),
      ],
    );
    // Le droit sur la sortie modifiée, tel que le serveur le calcule pour
    // ce rôle (docs/LEDGER_*.md MOB-137).
    rides.permissions ??= permissionsFor(member: role != null, role: role);
    await tester.pumpWidget(
      ProviderScope(
        retry: (int _, Object _) => null,
        overrides: [
          sharedPreferencesProvider.overrideWithValue(prefs),
          rideRepositoryProvider.overrideWithValue(rides),
          rideEditorRepositoryProvider.overrideWithValue(
            editor ?? _StubEditor(),
          ),
          teamRepositoryProvider.overrideWithValue(_StubTeams(role)),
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
    for (int i = 0; i < 6; i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }
  }

  testWidgets('un simple membre lit un refus, pas un formulaire', (
    WidgetTester tester,
  ) async {
    await open(tester, rides: _StubRides(fixtureRide()), role: 'MEMBER');

    expect(find.byKey(keys.rideEditor.forbidden), findsOneWidget);
    expect(find.byKey(keys.rideEditor.saveButton), findsNothing);
  });

  testWidgets('un nom trop court bloque l\'envoi et le dit', (
    WidgetTester tester,
  ) async {
    final _StubRides rides = _StubRides(fixtureRide());
    await open(tester, rides: rides);

    await tester.enterText(find.byKey(keys.rideEditor.nameField), 'ab');
    await tester.tap(find.byKey(keys.rideEditor.saveButton));
    await tester.pump();

    expect(rides.created, isEmpty);
    expect(find.byKey(keys.rideEditor.errorBanner), findsOneWidget);
    expect(find.text('Entre 3 et 200 caractères'), findsOneWidget);
  });

  testWidgets('créer envoie un brouillon d\'un groupe, puis ouvre la fiche', (
    WidgetTester tester,
  ) async {
    final _StubRides rides = _StubRides(fixtureRide());
    await open(tester, rides: rides);

    await tester.enterText(
      find.byKey(keys.rideEditor.nameField),
      'Sortie du dimanche',
    );
    await tester.tap(find.byKey(keys.rideEditor.saveButton));
    for (int i = 0; i < 4; i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }

    final RideRequest request = rides.created.single;
    expect(request.name, 'Sortie du dimanche');
    expect(request.status, 'DRAFT');
    expect(request.visibility, 'PUBLIC');
    expect(request.groups.single.name, 'Groupe 1');
    expect(request.groups.single.id, isNull);
    // Une heure murale, sans offset : le serveur refuse un `Z`.
    expect(request.dateTime, matches(RegExp(r'^\d{4}-\d\d-\d\dT08:00:00$')));
    expect(find.text('fiche nouvelle-sortie'), findsOneWidget);
  });

  testWidgets('modifier renvoie groupes, meneur et lieux tels quels', (
    WidgetTester tester,
  ) async {
    final RideDto ride =
        fixtureRide(
          dateTime: '2026-07-29T19:30:00Z',
          groups: <RideGroupDto>[
            fixtureGroup(
              id: 'g1',
              leader: const PublicUserDto(id: 'u9', displayName: 'Léa'),
            ),
            fixtureGroup(id: 'g2', name: 'B'),
          ],
        ).copyWith(
          startPlace: const PlaceDetailDto(
            id: 'p1',
            name: 'Fonderies',
            startPlace: true,
            endPlace: false,
          ),
        );
    final _StubRides rides = _StubRides(ride);
    await open(tester, rides: rides, rideSlug: ride.slug);

    // Le nom du meneur vient de la sortie, pas d'un appel de plus.
    expect(find.text('Léa'), findsOneWidget);

    await tester.enterText(
      find.byKey(keys.rideEditor.nameField),
      'Nouveau nom',
    );
    await tester.tap(find.byKey(keys.rideEditor.saveButton));
    for (int i = 0; i < 4; i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }

    final RideRequest request = rides.updated.single;
    expect(request.name, 'Nouveau nom');
    expect(request.groups.map((GroupRequest g) => g.id), <String>['g1', 'g2']);
    expect(request.groups.first.leaderId, 'u9');
    expect(request.startPlaceId, 'p1');
    expect(request.dateTime, '2026-07-29T21:30:00');
    // La version lue à l'ouverture part avec l'écriture (WEB-262).
    expect(request.expectedVersion, ride.version);
  });

  // docs/LEDGER_*.md NOTIF-32 — repasser en brouillon, c'est dépublier.
  group('repasser en brouillon une sortie qui a des inscriptions', () {
    // Le bouton d'enregistrement tourne tant que la feuille est ouverte :
    // `pumpAndSettle` n'en verrait jamais la fin.
    Future<void> settle(WidgetTester tester) async {
      for (int i = 0; i < 10; i++) {
        await tester.pump(const Duration(milliseconds: 100));
      }
    }

    Future<_StubRides> saveAsDraft(WidgetTester tester) async {
      final RideDto ride = fixtureRide();
      final _StubRides rides = _StubRides(ride);
      await open(tester, rides: rides, rideSlug: ride.slug);
      await tester.tap(
        find.descendant(
          of: find.byKey(keys.rideEditor.status),
          matching: find.text('Brouillon'),
        ),
      );
      await tester.pump();
      await tester.tap(find.byKey(keys.rideEditor.saveButton));
      await settle(tester);
      expect(
        find.textContaining('3 personnes inscrites seront prévenues'),
        findsOneWidget,
      );
      expect(rides.updated, isEmpty);
      return rides;
    }

    testWidgets('« Garder la sortie » n\'envoie rien', (
      WidgetTester tester,
    ) async {
      final _StubRides rides = await saveAsDraft(tester);
      await tester.tap(find.text('Garder la sortie'));
      await settle(tester);
      expect(rides.updated, isEmpty);
      expect(find.byKey(keys.rideEditor.saveButton), findsOneWidget);
    });

    testWidgets('« Annuler la sortie » l\'annule à la place', (
      WidgetTester tester,
    ) async {
      final _StubRides rides = await saveAsDraft(tester);
      await tester.tap(find.byKey(keys.profile.confirmAlternativeButton));
      await settle(tester);
      expect(rides.updated.single.status, 'CANCELLED');
    });

    testWidgets('confirmer la dépublie', (WidgetTester tester) async {
      final _StubRides rides = await saveAsDraft(tester);
      await tester.tap(find.byKey(keys.profile.confirmDestructiveButton));
      await settle(tester);
      expect(rides.updated.single.status, 'DRAFT');
    });
  });

  testWidgets('la version envoyée est celle lue à l\'ouverture, même si la fiche est '
      'rechargée entre-temps (WEB-262)', (WidgetTester tester) async {
    final RideDto ride = fixtureRide();
    final _StubRides rides = _StubRides(ride);
    await open(tester, rides: rides, rideSlug: ride.slug);

    // Quelqu'un d'autre enregistre : le canal de changements recharge la fiche.
    rides.ride = ride.copyWith(version: ride.version + 3);
    ProviderScope.containerOf(
      tester.element(find.byType(RideEditorPage)),
    ).invalidate(
      rideDetailProvider(RideKey(teamSlug: 'n-peloton', rideSlug: ride.slug)),
    );
    for (int i = 0; i < 4; i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }

    await tester.enterText(find.byKey(keys.rideEditor.nameField), 'Autre nom');
    await tester.tap(find.byKey(keys.rideEditor.saveButton));
    for (int i = 0; i < 4; i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }
    expect(rides.updated.single.expectedVersion, ride.version);
  });

  testWidgets(
    '409 RIDE_VERSION_CONFLICT : message et proposition de recharger',
    (WidgetTester tester) async {
      final _StubRides rides = _StubRides(fixtureRide())
        ..failures.add(
          DioException(
            requestOptions: RequestOptions(path: '/rides'),
            type: DioExceptionType.badResponse,
            response: Response<dynamic>(
              requestOptions: RequestOptions(path: '/rides'),
              statusCode: 409,
              data: <String, dynamic>{'code': 'RIDE_VERSION_CONFLICT'},
            ),
          ),
        );
      await open(tester, rides: rides, rideSlug: 'np-665');
      await tester.enterText(
        find.byKey(keys.rideEditor.nameField),
        'Autre nom',
      );
      await tester.tap(find.byKey(keys.rideEditor.saveButton));
      for (int i = 0; i < 12; i++) {
        await tester.pump(const Duration(milliseconds: 50));
      }
      expect(find.text('rides.editor.conflictTitle'.tr()), findsOneWidget);
      expect(find.text('rides.editor.conflictReload'.tr()), findsOneWidget);

      // Un lien attend que le conflit soit lu : pas de feuille par-dessus
      // (docs/LEDGER_*.md MOB-294).
      final ReceivedLink link = ReceivedLink.over(
        tester,
        find.byKey(keys.rideEditor.nameField),
      );
      await link.open();
      expect(ReceivedLink.question, findsOneWidget);
      expect(find.text('Abandonner les modifications ?'), findsNothing);
      await tester.tap(find.text('Annuler'));
      await link.settle();
      expect(find.text('Abandonner les modifications ?'), findsOneWidget);
      expect(link.opened, isFalse);
    },
  );

  testWidgets('taille et capitaine éteints : ni champ ni ligne', (
    WidgetTester tester,
  ) async {
    _groupCapacity = false;
    _groupLeader = false;
    await open(tester, rides: _StubRides(fixtureRide()), rideSlug: 'sortie');

    expect(find.byKey(keys.rideEditor.nameField), findsOneWidget);
    expect(find.byKey(keys.rideEditor.groupMax(0)), findsNothing);
    expect(find.byKey(keys.rideEditor.groupLeader(0)), findsNothing);
  });

  testWidgets('taille et capitaine allumés : champ et ligne', (
    WidgetTester tester,
  ) async {
    await open(tester, rides: _StubRides(fixtureRide()), rideSlug: 'sortie');

    expect(find.byKey(keys.rideEditor.groupMax(0)), findsOneWidget);
    expect(find.byKey(keys.rideEditor.groupLeader(0)), findsOneWidget);
  });

  testWidgets('la feuille « Charger un modèle » mène à la gestion des modèles '
      '(MOB-78)', (WidgetTester tester) async {
    await open(tester, rides: _StubRides(fixtureRide()));

    await tester.tap(find.byKey(keys.rideEditor.templateButton));
    for (int i = 0; i < 6; i++) {
      await tester.pump(const Duration(milliseconds: 50));
    }

    expect(find.text('Choisir un modèle'), findsOneWidget);
    expect(find.byKey(keys.rideEditor.manageTemplatesButton), findsOneWidget);
    expect(find.text('Gérer les modèles'), findsOneWidget);

    // Le toucher ferme la feuille et pousse la liste des modèles de l'équipe.
    await tester.tap(find.byKey(keys.rideEditor.manageTemplatesButton));
    for (int i = 0; i < 12; i++) {
      await tester.pump(const Duration(milliseconds: 50));
    }

    expect(find.text('liste modèles n-peloton'), findsOneWidget);
    expect(find.text('Choisir un modèle'), findsNothing);
    expect(find.byKey(keys.rideEditor.manageTemplatesButton), findsNothing);
  });

  /// Décision D5 (docs/LEDGER_*.md MOB-137) : le refus liste les parcours
  /// « Équipe uniquement » ; la feuille dit ce qu'ils deviennent, puis la même requête
  /// repart avec `alignVisibility`.
  group('alignement des parcours', () {
    DioException refusal() => DioException(
      requestOptions: RequestOptions(path: '/rides'),
      type: DioExceptionType.badResponse,
      response: Response<dynamic>(
        requestOptions: RequestOptions(path: '/rides'),
        statusCode: 400,
        data: <String, dynamic>{
          'code': 'INCOMPATIBLE_VISIBILITY',
          'errorDetails': <String, dynamic>{
            'type': 'INCOMPATIBLE_VISIBILITY',
            'routes': <Map<String, dynamic>>[
              <String, dynamic>{
                'slug': 'col-du-coq',
                'name': 'Col du Coq',
                'visibility': 'TEAM',
                'proposedVisibility': 'PUBLIC_UNLISTED',
              },
            ],
            'usages': <Map<String, dynamic>>[],
          },
        },
      ),
    );

    Future<void> save(WidgetTester tester) async {
      await tester.tap(find.byKey(keys.rideEditor.saveButton));
      for (int i = 0; i < 12; i++) {
        await tester.pump(const Duration(milliseconds: 50));
      }
    }

    testWidgets('confirmer rejoue la même requête avec alignVisibility', (
      WidgetTester tester,
    ) async {
      final _StubRides rides = _StubRides(fixtureRide())
        ..failures.add(refusal());
      await open(tester, rides: rides, rideSlug: 'np-665');
      await tester.enterText(
        find.byKey(keys.rideEditor.nameField),
        'Sortie ouverte',
      );
      await save(tester);

      // La feuille nomme le parcours et sa visibilité à venir ; pas le
      // message générique en plus.
      expect(find.byKey(keys.visibility.alignSheet), findsOneWidget);
      expect(
        find.text('Col du Coq : Équipe uniquement → Non répertorié'),
        findsOneWidget,
      );
      expect(find.byKey(keys.rideEditor.errorBanner), findsNothing);
      expect(rides.updated.single.alignVisibility, isNull);

      await tester.tap(find.byKey(keys.visibility.alignConfirm));
      for (int i = 0; i < 12; i++) {
        await tester.pump(const Duration(milliseconds: 50));
      }

      expect(rides.updated, hasLength(2));
      final RideRequest replay = rides.updated.last;
      expect(replay.alignVisibility, isTrue);
      expect(replay.name, 'Sortie ouverte');
      expect(
        replay.copyWith(alignVisibility: null),
        rides.updated.first.copyWith(alignVisibility: null),
      );
      expect(find.byKey(keys.visibility.alignSheet), findsNothing);
    });

    testWidgets('annuler ne rejoue rien et garde le formulaire', (
      WidgetTester tester,
    ) async {
      final _StubRides rides = _StubRides(fixtureRide())
        ..failures.add(refusal());
      await open(tester, rides: rides);
      await tester.enterText(
        find.byKey(keys.rideEditor.nameField),
        'Sortie du dimanche',
      );
      await save(tester);
      expect(find.byKey(keys.visibility.alignSheet), findsOneWidget);

      await tester.tap(find.byKey(keys.visibility.alignCancel));
      for (int i = 0; i < 12; i++) {
        await tester.pump(const Duration(milliseconds: 50));
      }

      expect(rides.created, hasLength(1));
      expect(find.byKey(keys.visibility.alignSheet), findsNothing);
      expect(find.byKey(keys.rideEditor.errorBanner), findsNothing);
      expect(find.text('Sortie du dimanche'), findsOneWidget);
      // Le bouton est rendu : un nouvel essai reste possible.
      expect(find.byKey(keys.rideEditor.saveButton), findsOneWidget);
    });

    testWidgets(
      'un refus rejoué une seconde fois finit en erreur de l\'écran',
      (WidgetTester tester) async {
        final _StubRides rides = _StubRides(fixtureRide())
          ..failures.addAll(<Object>[refusal(), refusal()]);
        await open(tester, rides: rides);
        await tester.enterText(
          find.byKey(keys.rideEditor.nameField),
          'Sortie du dimanche',
        );
        await save(tester);
        await tester.tap(find.byKey(keys.visibility.alignConfirm));
        for (int i = 0; i < 12; i++) {
          await tester.pump(const Duration(milliseconds: 50));
        }

        expect(rides.created, hasLength(2));
        expect(find.byKey(keys.visibility.alignSheet), findsNothing);
        expect(find.byKey(keys.rideEditor.errorBanner), findsOneWidget);
      },
    );
  });

  testWidgets('modifier sans canEdit : le refus, même pour un organisateur', (
    WidgetTester tester,
  ) async {
    final _StubRides rides = _StubRides(fixtureRide())
      ..permissions = permissionsFor(member: true);
    await open(tester, rides: rides, rideSlug: 'np-665');

    expect(find.byKey(keys.rideEditor.forbidden), findsOneWidget);
  });

  // Ledger `MOB-279` : la sortie vient d'être enregistrée, donc invalidée ; le
  // formulaire ne se construit pas sur sa valeur précédente pendant la relecture.
  testWidgets('rouvrir pendant la relecture attend la sortie à jour', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(1200, 4000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);

    final _StubRides rides = _StubRides(
      fixtureRide().copyWith(name: 'Ancien nom'),
    )..permissions = permissionsFor(member: true, role: 'ORGANIZER');
    final GoRouter router = GoRouter(
      initialLocation: '/',
      routes: <RouteBase>[
        GoRoute(
          path: '/',
          builder: (BuildContext _, GoRouterState _) => Consumer(
            builder: (BuildContext _, WidgetRef ref, Widget? _) {
              ref.watch(
                rideDetailProvider(
                  const RideKey(teamSlug: 'n-peloton', rideSlug: 'np-665'),
                ),
              );
              return const Text('fiche');
            },
          ),
        ),
        GoRoute(
          path: '/editor',
          builder: (BuildContext _, GoRouterState _) =>
              const RideEditorPage(teamSlug: 'n-peloton', rideSlug: 'np-665'),
        ),
      ],
    );
    await tester.pumpWidget(
      ProviderScope(
        retry: (int _, Object _) => null,
        overrides: [
          sharedPreferencesProvider.overrideWithValue(prefs),
          rideRepositoryProvider.overrideWithValue(rides),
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
    for (int i = 0; i < 6; i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }

    // Enregistrée : la sortie se relit, la valeur précédente reste le temps de la lecture.
    final Completer<RideDto> reread = Completer<RideDto>();
    rides.nextRead = reread;
    final ProviderContainer container = ProviderScope.containerOf(
      tester.element(find.text('fiche')),
    );
    container.invalidate(
      rideDetailProvider(
        const RideKey(teamSlug: 'n-peloton', rideSlug: 'np-665'),
      ),
    );
    await tester.pump();
    router.go('/editor');
    for (int i = 0; i < 6; i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }
    expect(find.byKey(keys.rideEditor.nameField), findsNothing);

    reread.complete(
      rides.ride.copyWith(name: 'Nouveau nom', permissions: rides.permissions!),
    );
    for (int i = 0; i < 6; i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }
    expect(find.byKey(keys.rideEditor.nameField), findsOneWidget);
    expect(find.text('Nouveau nom'), findsOneWidget);
    expect(find.text('Ancien nom'), findsNothing);
  });

  // La pratique du groupe (ledger `MOB-199`, variante A de la maquette) :
  // trois puces, la choisie se répète en pastille, la retoucher la retire.
  testWidgets('choisir « Gravel » l\'affiche en pastille et l\'envoie', (
    WidgetTester tester,
  ) async {
    final _StubRides rides = _StubRides(fixtureRide());
    await open(tester, rides: rides);

    expect(find.byKey(keys.rideEditor.groupPracticeBadge(0)), findsNothing);
    // Les trois puces sur une ligne : chaque `PdlChip` prenait toute la
    // largeur d'un `Wrap` — vu en recette Pixel (ledger `MOB-228`).
    final double rowY = tester
        .getCenter(find.byKey(keys.rideEditor.groupPractice(0, Practice.road)))
        .dy;
    for (final Practice p in <Practice>[Practice.gravel, Practice.mtb]) {
      expect(
        tester.getCenter(find.byKey(keys.rideEditor.groupPractice(0, p))).dy,
        rowY,
      );
    }
    await tester.tap(
      find.byKey(keys.rideEditor.groupPractice(0, Practice.gravel)),
    );
    await tester.pump();
    expect(find.byKey(keys.rideEditor.groupPracticeBadge(0)), findsOneWidget);

    await tester.enterText(
      find.byKey(keys.rideEditor.nameField),
      'Sortie du dimanche',
    );
    await tester.tap(find.byKey(keys.rideEditor.saveButton));
    for (int i = 0; i < 4; i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }

    expect(rides.created.single.groups.single.practice, 'GRAVEL');
  });

  testWidgets('retoucher la puce choisie retire la pratique', (
    WidgetTester tester,
  ) async {
    final _StubRides rides = _StubRides(
      fixtureRide(groups: <RideGroupDto>[fixtureGroup(practice: 'MTB')]),
    );
    await open(tester, rides: rides, rideSlug: 'np-665');

    expect(find.byKey(keys.rideEditor.groupPracticeBadge(0)), findsOneWidget);
    await tester.tap(
      find.byKey(keys.rideEditor.groupPractice(0, Practice.mtb)),
    );
    await tester.pump();
    expect(find.byKey(keys.rideEditor.groupPracticeBadge(0)), findsNothing);

    await tester.tap(find.byKey(keys.rideEditor.saveButton));
    for (int i = 0; i < 4; i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }

    expect(rides.updated.single.groups.single.practice, isNull);
  });

  testWidgets('un lien reçu pendant la saisie demande avant de la jeter '
      '(MOB-294)', (WidgetTester tester) async {
    await open(tester, rides: _StubRides(fixtureRide()), rideSlug: 'np-665');
    await tester.enterText(find.byKey(keys.rideEditor.nameField), 'Autre nom');
    await tester.pump();

    await expectLinkAsksBeforeDiscarding(
      tester,
      field: find.byKey(keys.rideEditor.nameField),
      typed: 'Autre nom',
    );
  });

  _StubEditor withTemplate() => _StubEditor()
    ..template = fixtureTemplate(
      groups: <RideTemplateGroupDto>[
        fixtureTemplateGroup(id: 'tg1', name: 'Groupe A', time: '09:30'),
        fixtureTemplateGroup(id: 'tg2', name: 'Groupe B', time: '08:45'),
      ],
    );

  testWidgets('un modèle chargé hors ligne prend l\'heure de son premier '
      'groupe (MOB-306)', (WidgetTester tester) async {
    final _StubRides rides = _StubRides(fixtureRide());
    await open(
      tester,
      rides: rides,
      templateSlug: 'dimanche',
      editor: withTemplate(),
    );

    // Rien ne part avant la sortie.
    expect(find.byKey(keys.rideEditor.earlyGroupNotice), findsNothing);
    await tester.tap(find.byKey(keys.rideEditor.saveButton));
    await tester.pump();

    expect(rides.created.single.dateTime, endsWith('T08:45:00'));
  });

  testWidgets('des sorties passées qui ne répondent pas : rien à saisir '
      'd\'ici là, puis l\'heure du premier groupe (MOB-306)', (
    WidgetTester tester,
  ) async {
    final _StubRides rides = _StubRides(fixtureRide());
    await open(
      tester,
      rides: rides,
      templateSlug: 'dimanche',
      editor: withTemplate()..stalled = true,
    );
    bool nameEnabled() => tester
        .widget<TextField>(find.byKey(keys.rideEditor.nameField))
        .enabled!;

    expect(nameEnabled(), isFalse);
    await tester.pump(const Duration(seconds: 5));
    await tester.pumpAndSettle();
    expect(nameEnabled(), isTrue);
    await tester.tap(find.byKey(keys.rideEditor.saveButton));
    await tester.pump();

    expect(rides.created.single.dateTime, endsWith('T08:45:00'));
  });

  testWidgets('une heure choisie à la main reste quand un modèle se charge '
      '(MOB-306)', (WidgetTester tester) async {
    final _StubRides rides = _StubRides(fixtureRide());
    await open(tester, rides: rides, editor: withTemplate());

    await tester.tap(find.byKey(keys.rideEditor.timeRow));
    await tester.pumpAndSettle();
    await tester.tap(find.text('OK'));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(keys.rideEditor.templateButton));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Sortie du dimanche'));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(keys.rideEditor.saveButton));
    await tester.pump();

    expect(rides.created.single.dateTime, endsWith('T08:00:00'));
  });

  for (final (String language, String sentence, String button)
      in <(String, String, String)>[
        ('fr', 'Groupe 1 part à 07:00', 'Avancer la sortie à 07:00'),
        ('en', 'Groupe 1 leaves at 7:00', 'Move the ride to 7:00'),
      ]) {
    testWidgets('un groupe parti avant la sortie est signalé, et l\'heure ne '
        'bouge que par le bouton ($language)', (WidgetTester tester) async {
      // Une lecture de fichier : hors de la zone au temps simulé.
      await tester.runAsync(() => loadTestTranslations(languageCode: language));
      addTearDown(loadTestTranslations);
      final RideDto ride = fixtureRide(
        dateTime: '2099-07-29T07:00:00Z',
        groups: <RideGroupDto>[
          fixtureGroup(startAt: '2099-07-29T05:00:00Z')
              .copyWith(name: 'Groupe 1', time: '07:00'),
        ],
      );
      final _StubRides rides = _StubRides(ride);
      await open(tester, rides: rides, rideSlug: 'np-665');

      expect(find.textContaining(sentence), findsOneWidget);
      expect(find.textContaining(button), findsOneWidget);
      await tester.tap(find.byKey(keys.rideEditor.earlyGroupMove));
      await tester.pump();
      expect(find.byKey(keys.rideEditor.earlyGroupNotice), findsNothing);
      await tester.tap(find.byKey(keys.rideEditor.saveButton));
      await tester.pump();

      expect(rides.updated.single.dateTime, '2099-07-29T07:00:00');
    });
  }

  testWidgets('un modèle chargé apporte capitaines et parcours, et dit ce '
      'qu\'il n\'a pas repris (API-339)', (WidgetTester tester) async {
    final _StubRides rides = _StubRides(fixtureRide());
    final RideTemplateDto partial = fixtureTemplate(
      groups: <RideTemplateGroupDto>[
        fixtureTemplateGroup(
          id: 'tg1',
          name: 'Groupe A',
          routeSlug: 'col',
          leader: const PublicUserDto(id: 'u1', displayName: 'Zoé'),
        ),
        fixtureTemplateGroup(
          id: 'tg2',
          name: 'Groupe B',
          sortOrder: 1,
          routeUnavailable: true,
        ),
      ],
    );
    final _StubEditor editor = _StubEditor()..template = partial;
    await open(tester, rides: rides, templateSlug: 'dimanche', editor: editor);
    await tester.pumpAndSettle();

    expect(find.text('Zoé'), findsOneWidget);
    expect(find.byKey(keys.rideEditor.templateLosses), findsOneWidget);

    Future<void> load() async {
      await tester.tap(find.byKey(keys.rideEditor.templateButton));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Sortie du dimanche').last);
      await tester.pumpAndSettle();
    }

    // Un autre modèle, sans perte : le bandeau s'en va.
    editor.template = fixtureTemplate();
    await load();
    expect(find.byKey(keys.rideEditor.templateLosses), findsNothing);
    editor.template = partial;
    await load();
    await tester.tap(find.byKey(keys.rideEditor.saveButton));
    await tester.pump();

    final GroupRequest group = rides.created.single.groups.first;
    expect(group.routeSlug, 'col');
    expect(group.leaderId, 'u1');
  });
}
