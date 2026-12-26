import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/config/paths.dart';
import 'package:pedalons/core/config/config_provider.dart';
import 'package:pedalons/core/pagination/pagination.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/map_colors.generated.dart';
import 'package:pedalons/core/theme/map_palette.dart';
import 'package:pedalons/core/theme/pdl_icons.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/core/utils/formatters.dart';
import 'package:pedalons/features/comments/data/comment_repository.dart';
import 'package:pedalons/features/comments/presentation/widgets/comment_thread.dart';
import 'package:pedalons/features/participants/data/participant_repository.dart';
import 'package:pedalons/features/places/data/places_repository.dart';
import 'package:pedalons/features/participants/domain/participant_query.dart';
import 'package:pedalons/features/participants/presentation/widgets/participants_sheet.dart';
import 'package:pedalons/features/rides/data/ride_repository.dart';
import 'package:pedalons/features/rides/domain/ride_route_layers.dart';
import 'package:pedalons/features/rides/presentation/pages/ride_detail_page.dart';
import 'package:pedalons/features/rides/presentation/widgets/ride_groups_map.dart';
import 'package:pedalons/features/rides/providers/ride_detail_provider.dart';
import 'package:pedalons/features/rides/providers/ride_group_selection_provider.dart';
import 'package:pedalons/features/rides/providers/ride_weather_provider.dart';
import 'package:pedalons/features/routes/domain/track_surfaces.dart';
import 'package:pedalons/features/teams/data/team_repository.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/content_permissions.dart';
import '../../support/localization.dart';

import 'package:pedalons/features/routes/presentation/widgets/gps_button.dart';

import '../routes/route_fixtures.dart';
import 'ride_fixtures.dart';

/// La vue d'un groupe sur la page de sa sortie (ledgers `MOB-67`, `MOB-134`,
/// `MOB-244` — elle était une page à part) : bloc de départ
/// et inscription, tuiles, « Parcours », « Personnes inscrites », « Météo » ;
/// la barre « Tous » + une pastille par groupe qui change de vue sur place et
/// partage la sélection de la carte, l'arrivée sur son groupe, `?vue=tous`,
/// Un lieu avec des notes internes (`GET …/places/{id}`).
class _NotesPlaces implements PlacesRepository {
  final List<String> reads = <String>[];

  @override
  Future<TeamPlaceDto> get(String teamSlug, String placeId) async {
    reads.add(placeId);
    return TeamPlaceDto(
      id: placeId,
      name: 'Place de la Mairie',
      startPlace: true,
      endPlace: false,
      notes: 'Code 1234\nSonner deux fois',
    );
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// `?tab=weather` toléré, et le groupe disparu.
class _Repository implements RideRepository {
  _Repository(this.ride, this.weather, {this.permissions});

  /// Le détail servi ; un test le remplace pour simuler un rechargement.
  RideDto ride;

  /// Le bloc `permissions` que le serveur calcule pour l'appelant (docs/
  /// LEDGER_*.md MOB-137) ; nul, celui du jeu d'essai.
  final ContentPermissionsDto? permissions;
  RideWeatherDto weather;
  final List<String> joined = <String>[];
  final List<String> left = <String>[];
  final List<String> switched = <String>[];
  int weatherCalls = 0;

  @override
  Future<RideDto> getRide(String teamSlug, String rideSlug) async =>
      permissions == null ? ride : ride.copyWith(permissions: permissions!);

  @override
  Future<RideWeatherDto> getRideWeather(String t, String r) async {
    weatherCalls++;
    return weather;
  }

  @override
  Future<RideParticipationDto> joinGroup(String t, String r, String g) async {
    joined.add(g);
    return const RideParticipationDto(id: 'p', userId: 'u');
  }

  @override
  Future<RideParticipationDto> switchGroup(String t, String r, String g) async {
    switched.add(g);
    return const RideParticipationDto(id: 'p', userId: 'u');
  }

  @override
  Future<void> leaveGroup(String t, String r, String g) async => left.add(g);

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// Le serveur des participants : la liste de la feuille « Voir toutes ».
class _Participants implements ParticipantRepository {
  final List<PublicUserDto> people = <PublicUserDto>[
    const PublicUserDto(id: 'u2', displayName: 'Hélène Ebrard'),
  ];
  int calls = 0;

  @override
  Future<PageResult<PublicUserDto>> fetchPage(
    ParticipantQuery query, {
    required int page,
    required int size,
  }) async {
    calls++;
    return PageResult<PublicUserDto>(
      items: List<PublicUserDto>.of(people),
      total: people.length,
    );
  }
}

/// Le fil de commentaires de la sortie, vide.
class _Comments implements CommentRepository {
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

/// « Mes équipes » : membre, non-membre, ou jamais répondu (appartenance
/// inconnue).
class _Teams implements TeamRepository {
  _Teams({required this.member, this.pending = false});

  final bool member;
  final bool pending;

  @override
  Future<List<TeamDetailDto>> getMyTeams() async {
    if (pending) return Completer<List<TeamDetailDto>>().future;
    return member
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
              about: MediaDto(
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
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// Les paliers asynchrones d'une navigation : traductions, détail,
/// appartenance, puis le départ planifié après le cadre.
Future<void> settle(WidgetTester tester) async {
  for (int i = 0; i < 16; i++) {
    await tester.pump(const Duration(milliseconds: 50));
  }
}

/// L'instant des tests : avant le départ des groupes des fixtures
/// (`2026-10-11T06:00:00Z`).
final DateTime _now = DateTime.utc(2026, 1, 1);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);

  late SharedPreferences prefs;
  setUp(() async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    prefs = await SharedPreferences.getInstance();
  });

  final RideDto twoGroups = fixtureRide(
    groups: <RideGroupDto>[
      fixtureGroup(id: 'g1', name: 'Rapide'),
      fixtureGroup(id: 'g2', name: 'Cool', sortOrder: 1),
    ],
  );
  const RideKey key = RideKey(teamSlug: 'n-peloton', rideSlug: 'np-665');

  RideWeatherDto weather({String status = 'OK', List<WeatherLegDto>? legs}) =>
      fixtureWeather(
        status: status,
        departure: fixtureConditions(),
        fetchedAt: '2099-07-29T17:00:00Z',
        legs:
            legs ??
            <WeatherLegDto>[
              fixtureLeg(
                groupId: 'g1',
                rainAlert: _rain70,
                summary: fixtureLegSummary(rainAlert: _rain70),
              ),
              fixtureLeg(
                groupId: 'g2',
                speedIsDefault: true,
                relativeWind: 'CROSS',
                summary: fixtureLegSummary(),
              ),
            ],
      );

  late ProviderContainer container;
  late _Repository repository;
  late _Participants participants;

  Future<void> open(
    WidgetTester tester,
    RideWeatherDto dto, {
    RideDto? ride,
    String? groupId = 'g1',
    bool showAll = false,
    UnitSystem units = UnitSystem.metric,
    bool member = true,
    String? role,
    bool membershipPending = false,
    bool scrollToWeather = false,
    int? initialClimb,
    DateTime? now,
    double height = 6000,
    List overrides = const [],
  }) async {
    tester.view.physicalSize = Size(402 * 3, height * 3);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);

    // L'écran lit le droit dans la sortie, plus dans « Mes équipes » : un
    // membre l'a, une appartenance inconnue ne vaut rien (docs/LEDGER_*.md
    // MOB-137).
    repository = _Repository(
      ride ?? twoGroups,
      dto,
      permissions: permissionsFor(
        member: member && !membershipPending,
        role: role,
      ),
    );
    participants = _Participants();
    container = ProviderContainer(
      retry: (int _, Object _) => null,
      overrides: [
        sharedPreferencesProvider.overrideWithValue(prefs),
        unitSystemProvider.overrideWithValue(units),
        rideRepositoryProvider.overrideWithValue(repository),
        participantRepositoryProvider.overrideWithValue(participants),
        teamRepositoryProvider.overrideWithValue(
          _Teams(member: member, pending: membershipPending),
        ),
        commentRepositoryProvider.overrideWithValue(_Comments()),
        // Pas de lot de tracés à charger : `mapOverrides` donne les
        // géométries, parcours par parcours.
        rideRouteGeometriesProvider.overrideWith(
          (Ref ref, RideKey k) => RideRouteGeometriesController(ref, k),
        ),
        ...overrides,
      ],
    );
    addTearDown(container.dispose);

    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: RideDetailPage(
            teamSlug: key.teamSlug,
            rideSlug: key.rideSlug,
            groupId: groupId,
            showAll: showAll,
            scrollToWeather: scrollToWeather,
            initialClimb: initialClimb,
            now: now ?? _now,
          ),
        ),
      ),
    );
    for (int i = 0; i < 6; i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }
  }

  Finder inBlock(Finder matching) => find.descendant(
    of: find.byKey(keys.rideGroup.departureBlock),
    matching: matching,
  );

  /// Touche une pastille de la barre, amenée d'abord à l'écran : la rangée
  /// défile, et centre la pastille choisie (ledger `MOB-175`).
  Future<void> tapChip(WidgetTester tester, Key chip) async {
    await tester.ensureVisible(find.byKey(chip));
    await tester.pump();
    await tester.tap(find.byKey(chip));
  }

  /// La météo d'un groupe est repliée, comme celle de la sortie solo (les
  /// commentaires la suivent) : on déplie « Météo le long du parcours » pour
  /// toucher la frise.
  Future<void> expandWeather(WidgetTester tester) async {
    final Finder along = find.byKey(
      keys.ride.weatherAlongRoute,
      skipOffstage: false,
    );
    await tester.ensureVisible(along);
    await tester.pump();
    await tester.tap(along);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));
  }

  Finder inParticipants(Finder matching) => find.descendant(
    of: find.byKey(keys.rideGroup.participantsSection),
    matching: matching,
  );

  // ─────────────────────────────────────────────── la carte et son parcours

  TrackDto trackOf(List<List<double>> coordinates) => TrackDto(
    line: GeoJsonLineString(
      type: GeoJsonLineStringTypeType.lineString,
      coordinates: coordinates,
    ),
    climbs: const <ClimbDto>[],
  );
  final RideDto routed = fixtureRide(
    groups: <RideGroupDto>[
      fixtureGroup(id: 'g1', name: 'Rapide', routeSlug: 'court'),
      fixtureGroup(id: 'g2', name: 'Cool', sortOrder: 1),
    ],
  );
  // Deux traces : 10 km plein nord, un saut de ~8 km vers l'est, puis 20 km
  // dont la distance repart de 0 — 30 km chaînés, saut nul.
  RouteDetailDto route({List<WaypointDto> waypoints = const <WaypointDto>[]}) =>
      RouteDetailDto(
        permissions: kNoPermissions,
        elevationState: 'HD',
        tags: const [],
        id: 'r-court',
        slug: 'court',
        team: routed.team,
        name: 'Court',
        media: routed.media,
        distance: 30000,
        elevationGain: 0,
        elevationLoss: 0,
        surfaceType: 'ROAD',
        visibility: 'PUBLIC',
        createdBy: const PublicUserDto(id: 'u9', displayName: 'Créatrice'),
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
        tracks: <TrackDto>[
          trackOf(<List<double>>[
            for (int i = 0; i <= 10; i++)
              <double>[5, 45 + i * 0.009, 300, i * 1000.0],
          ]),
          trackOf(<List<double>>[
            for (int j = 0; j <= 20; j++)
              <double>[5.1, 45 + (10 + j) * 0.009, 300, j * 1000.0],
          ]),
        ],
        waypoints: waypoints,
        deleted: false,
      );
  List mapOverrides({RouteDetailDto? geometry, bool loading = false}) => [
    appConfigProvider.overrideWith((Ref ref) => Completer<ConfigDto>().future),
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
      (Ref ref, RouteRef r) => loading
          ? const AsyncValue<RouteDetailDto>.loading()
          : AsyncValue<RouteDetailDto>.data(geometry ?? route()),
    ),
  ];

  PdlMap probe(WidgetTester tester) =>
      tester.widget<RideGroupsMapProbe>(find.byType(RideGroupsMapProbe)).map;

  // ─────────────────────────────────────────── l'ordre des maquettes

  /// Les ordonnées des sections, dans l'ordre des maquettes (ledger
  /// `MOB-134`) : bloc de départ, tuiles, « Parcours », « Personnes
  /// inscrites », « Météo ».
  void expectSectionOrder(WidgetTester tester) {
    final List<Key> order = <Key>[
      keys.rideGroup.departureBlock,
      keys.rideGroup.statTiles,
      keys.rideGroup.routeSection,
      keys.rideGroup.participantsSection,
      keys.rideGroup.weatherSection,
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
    // Les pastilles, épinglées, au-dessus de tout.
    expect(
      tester.getTopLeft(find.byKey(keys.rideGroup.groupChip('g1'))).dy,
      lessThan(tops.first),
    );
  }

  group('l\'ordre des maquettes', () {
    setUp(() => RideGroupsMap.debugSkipNativeMap = true);
    tearDown(() => RideGroupsMap.debugSkipNativeMap = false);

    testWidgets('groupe-mobile-cible : pas inscrit', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        weather(),
        ride: fixtureRide(
          groups: <RideGroupDto>[
            fixtureGroup(
              id: 'g1',
              name: 'A',
              routeSlug: 'court',
              leader: const PublicUserDto(id: 'u0', displayName: 'Léa Martin'),
            ).copyWith(estimatedDurationMinutes: 198),
            fixtureGroup(id: 'g2', name: 'B', sortOrder: 1),
          ],
        ),
        overrides: mapOverrides(),
      );

      expectSectionOrder(tester);
      // « Rejoindre » à droite de l'heure, ni badge ni « Quitter ».
      expect(inBlock(find.byKey(keys.rideGroup.joinButton)), findsOneWidget);
      expect(find.byKey(keys.rideGroup.goingBadge), findsNothing);
      expect(find.byKey(keys.rideGroup.leaveButton), findsNothing);
      // Plus d'onglets ni de barre d'action.
      expect(find.byType(PdlSegmented<Object>), findsNothing);
      expect(find.byType(PdlActionBar), findsNothing);
      // Ni description ni commentaires sur la page d'un groupe.
      expect(find.byType(CommentThread), findsNothing);
      expect(find.text('Description'), findsNothing);
      // Aucune pastille ne porte de coche : je ne suis inscrit nulle part.
      for (final String id in <String>['g1', 'g2']) {
        expect(
          tester.widget<PdlChip>(find.byKey(keys.rideGroup.groupChip(id))).icon,
          isNull,
        );
      }
      await settle(tester);
      expect(tester.takeException(), isNull);
    });

    testWidgets('la pastille du groupe affiché est amenée à l’écran, et '
        '« Changer pour … » passe sous l’heure (MOB-175)', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        weather(),
        groupId: 'g3',
        ride: fixtureRide(
          registered: true,
          registeredGroupId: 'g2',
          groups: <RideGroupDto>[
            fixtureGroup(id: 'g1', name: 'Groupe rapide'),
            fixtureGroup(
              id: 'g2',
              name: 'Groupe intermédiaire',
              sortOrder: 1,
              registered: true,
            ),
            fixtureGroup(id: 'g3', name: 'Groupe découverte', sortOrder: 2),
          ],
        ),
        overrides: mapOverrides(),
      );
      await tester.pump(const Duration(milliseconds: 300));

      final Rect chip = tester.getRect(
        find.byKey(keys.rideGroup.groupChip('g3')),
      );
      expect(chip.left, greaterThanOrEqualTo(0));
      expect(chip.right, lessThanOrEqualTo(402));
      // Le bouton sous l'heure, pas à sa droite.
      final Rect headline = tester.getRect(find.textContaining('Départ'));
      final Rect button = tester.getRect(
        find.byKey(keys.rideGroup.switchButton),
      );
      expect(button.top, greaterThan(headline.bottom));
      await settle(tester);
      expect(tester.takeException(), isNull);
    });

    testWidgets('« GPS » dans la barre, inscription ou pas, et plus dans le '
        'corps (MOB-184)', (WidgetTester tester) async {
      await open(
        tester,
        weather(),
        ride: fixtureRide(
          groups: <RideGroupDto>[
            fixtureGroup(id: 'g1', name: 'A', routeSlug: 'court'),
            fixtureGroup(id: 'g2', name: 'B', sortOrder: 1),
          ],
        ),
        overrides: mapOverrides(
          geometry: route().copyWith(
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
          ),
        ),
      );

      final Finder gps = find.byKey(keys.rideGroup.gps);
      expect(
        find.descendant(of: find.byType(PdlAppBar), matching: gps),
        findsOneWidget,
      );
      expect(find.byType(GpsButton), findsNothing);
      await settle(tester);
      expect(tester.takeException(), isNull);
    });

    testWidgets('groupe-inscrit-mobile-cible : inscrit dans ce groupe', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        weather(),
        ride: fixtureRide(
          registered: true,
          registeredGroupId: 'g1',
          groups: <RideGroupDto>[
            fixtureGroup(
              id: 'g1',
              name: 'A',
              routeSlug: 'court',
              registered: true,
              leader: const PublicUserDto(id: 'u0', displayName: 'Léa Martin'),
            ).copyWith(estimatedDurationMinutes: 198),
            fixtureGroup(id: 'g2', name: 'B', sortOrder: 1),
          ],
        ),
        overrides: mapOverrides(),
      );

      expectSectionOrder(tester);
      // « J'y vais » à la place de « Rejoindre ».
      expect(inBlock(find.byKey(keys.rideGroup.goingBadge)), findsOneWidget);
      expect(inBlock(find.text('J\'Y VAIS')), findsOneWidget);
      expect(find.byKey(keys.rideGroup.joinButton), findsNothing);
      // La coche sur la pastille de mon groupe, et sur elle seule.
      expect(
        tester.widget<PdlChip>(find.byKey(keys.rideGroup.groupChip('g1'))).icon,
        PdlIcons.check,
      );
      expect(
        tester.widget<PdlChip>(find.byKey(keys.rideGroup.groupChip('g2'))).icon,
        isNull,
      );
      // « Quitter le groupe » en bas de « Personnes inscrites », avant la
      // météo.
      final Finder leave = find.byKey(keys.rideGroup.leaveButton);
      expect(inParticipants(leave), findsOneWidget);
      expect(
        tester.getTopLeft(leave).dy,
        greaterThan(
          tester.getTopLeft(find.byKey(keys.rideGroup.viewAllParticipants)).dy,
        ),
      );
      expect(
        tester.getTopLeft(leave).dy,
        lessThan(
          tester.getTopLeft(find.byKey(keys.rideGroup.weatherSection)).dy,
        ),
      );
      await settle(tester);
      expect(tester.takeException(), isNull);
    });
  });

  // ──────────────────────────────────────────────────── le bloc de départ

  // ─────────────────────────────── la barre des groupes (ledger `MOB-244`)

  group('la barre des groupes', () {
    setUp(() => RideGroupsMap.debugSkipNativeMap = true);
    tearDown(() => RideGroupsMap.debugSkipNativeMap = false);

    bool selected(WidgetTester tester, Key chip) =>
        tester.widget<PdlChip>(find.byKey(chip)).selected;

    final RideDto registeredInG2 = fixtureRide(
      registered: true,
      registeredGroupId: 'g2',
      groups: <RideGroupDto>[
        fixtureGroup(id: 'g1', name: 'Rapide'),
        fixtureGroup(id: 'g2', name: 'Cool', sortOrder: 1, registered: true),
        fixtureGroup(id: 'g3', name: 'Balade', sortOrder: 2),
      ],
    );

    // Deux parcours : Rapide sur « court », Cool sur « long ».
    final RideDto twoRoutes = fixtureRide(
      groups: <RideGroupDto>[
        fixtureGroup(id: 'g1', name: 'Rapide', routeSlug: 'court'),
        fixtureGroup(id: 'g2', name: 'Cool', sortOrder: 1, routeSlug: 'long'),
      ],
    );

    testWidgets('pas de barre à un groupe ni sans groupe', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        weather(),
        groupId: null,
        ride: fixtureRide(groups: <RideGroupDto>[fixtureGroup(id: 'g1')]),
      );
      expect(find.byKey(keys.rideGroup.bar), findsNothing);
      expect(find.byKey(keys.ride.departureBlock), findsOneWidget);

      await open(
        tester,
        weather(),
        groupId: null,
        ride: fixtureRide(groups: const <RideGroupDto>[]),
      );
      expect(find.byKey(keys.rideGroup.bar), findsNothing);
      expect(tester.takeException(), isNull);
    });

    testWidgets('inscrite nulle part : « Tous » d\'abord', (
      WidgetTester tester,
    ) async {
      await open(tester, weather(), groupId: null);

      expect(find.byKey(keys.rideGroup.bar), findsOneWidget);
      expect(selected(tester, keys.rideGroup.allChip), isTrue);
      // La vue de la sortie entière : son bloc de départ et ses cartes.
      expect(find.byKey(keys.ride.departureBlock), findsOneWidget);
      expect(find.byKey(keys.rideGroup.departureBlock), findsNothing);
      expect(find.byKey(keys.ride.groupsSection), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('inscrite : son groupe d\'abord, sa pastille en tête après '
        '« Tous », cochée', (WidgetTester tester) async {
      await open(tester, weather(), groupId: null, ride: registeredInG2);

      expect(selected(tester, keys.rideGroup.groupChip('g2')), isTrue);
      expect(find.byKey(keys.rideGroup.departureBlock), findsOneWidget);
      expect(
        tester.widget<PdlChip>(find.byKey(keys.rideGroup.groupChip('g2'))).icon,
        PdlIcons.check,
      );
      // « Tous », puis le mien, puis l'ordre de la sortie.
      final List<double> lefts = <double>[
        for (final Key k in <Key>[
          keys.rideGroup.allChip,
          keys.rideGroup.groupChip('g2'),
          keys.rideGroup.groupChip('g1'),
          keys.rideGroup.groupChip('g3'),
        ])
          tester.getTopLeft(find.byKey(k, skipOffstage: false)).dx,
      ];
      for (int i = 1; i < lefts.length; i++) {
        expect(lefts[i], greaterThan(lefts[i - 1]));
      }
      // La sélection partagée de la carte suit la vue (ledger `MOB-67`).
      expect(container.read(selectedRideGroupProvider(key)), 'g2');
      expect(tester.takeException(), isNull);
    });

    testWidgets('une pastille change la vue sur place, « Tous » y revient', (
      WidgetTester tester,
    ) async {
      await open(tester, weather(), groupId: null);
      final Element page = tester.element(find.byType(RideDetailPage));

      await tapChip(tester, keys.rideGroup.groupChip('g2'));
      await settle(tester);
      expect(selected(tester, keys.rideGroup.groupChip('g2')), isTrue);
      expect(find.byKey(keys.rideGroup.departureBlock), findsOneWidget);
      expect(find.byKey(keys.ride.groupsSection), findsNothing);
      expect(container.read(selectedRideGroupProvider(key)), 'g2');

      await tapChip(tester, keys.rideGroup.allChip);
      await settle(tester);
      expect(selected(tester, keys.rideGroup.allChip), isTrue);
      expect(find.byKey(keys.ride.groupsSection), findsOneWidget);
      // La même page, jamais une autre.
      expect(tester.element(find.byType(RideDetailPage)), same(page));
      expect(tester.takeException(), isNull);
    });

    testWidgets('Difficulté choisie sur un autre groupe : « Tous » revient '
        'sur mon groupe, qu\'elle colore', (WidgetTester tester) async {
      await open(tester, weather(), groupId: null, ride: registeredInG2);
      await tapChip(tester, keys.rideGroup.groupChip('g1'));
      await settle(tester);
      container.read(rideMapColorModeProvider(key).notifier).state =
          RouteColorBy.difficulty;
      expect(container.read(selectedRideGroupProvider(key)), 'g1');

      await tapChip(tester, keys.rideGroup.allChip);
      await settle(tester);
      expect(container.read(selectedRideGroupProvider(key)), 'g2');
      expect(
        container.read(rideMapColorModeProvider(key)),
        RouteColorBy.difficulty,
      );
      expect(tester.takeException(), isNull);
    });

    testWidgets('inscrite nulle part, Difficulté choisie sur un groupe : '
        '« Tous » revient sur la pente', (WidgetTester tester) async {
      await open(tester, weather(), groupId: null);
      await tapChip(tester, keys.rideGroup.groupChip('g2'));
      await settle(tester);
      container.read(rideMapColorModeProvider(key).notifier).state =
          RouteColorBy.difficulty;

      await tapChip(tester, keys.rideGroup.allChip);
      await settle(tester);
      expect(container.read(rideMapColorModeProvider(key)), RouteColorBy.grade);
      expect(tester.takeException(), isNull);
    });

    testWidgets('un rechargement du détail (une inscription) ne déplace pas '
        'la vue', (WidgetTester tester) async {
      await open(tester, weather(), groupId: null, ride: registeredInG2);
      await tapChip(tester, keys.rideGroup.allChip);
      await settle(tester);

      container.invalidate(rideDetailProvider(key));
      await settle(tester);
      expect(selected(tester, keys.rideGroup.allChip), isTrue);
      expect(tester.takeException(), isNull);
    });

    testWidgets('le groupe affiché parti au rechargement : « Tous », et sa '
        'pastille cochée', (WidgetTester tester) async {
      final RideDto three = fixtureRide(
        groups: <RideGroupDto>[
          fixtureGroup(id: 'g1', name: 'Rapide'),
          fixtureGroup(id: 'g2', name: 'Cool', sortOrder: 1),
          fixtureGroup(id: 'g3', name: 'Balade', sortOrder: 2),
        ],
      );
      await open(tester, weather(), groupId: 'g2', ride: three);
      expect(selected(tester, keys.rideGroup.groupChip('g2')), isTrue);

      // L'organisation supprime « Cool » ; la page se recharge.
      repository.ride = three.copyWith(
        groups: <RideGroupDto>[three.groups[0], three.groups[2]],
      );
      container.invalidate(rideDetailProvider(key));
      await settle(tester);

      expect(find.byKey(keys.rideGroup.groupChip('g2')), findsNothing);
      expect(find.byKey(keys.ride.groupsSection), findsOneWidget);
      expect(find.byKey(keys.rideGroup.departureBlock), findsNothing);
      expect(selected(tester, keys.rideGroup.allChip), isTrue);

      // Une pastille rouvre la vue d'un groupe depuis là.
      await tapChip(tester, keys.rideGroup.groupChip('g3'));
      await settle(tester);
      expect(selected(tester, keys.rideGroup.groupChip('g3')), isTrue);
      expect(selected(tester, keys.rideGroup.allChip), isFalse);
      expect(find.byKey(keys.rideGroup.departureBlock), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('la carte survit au changement de vue : le même élément', (
      WidgetTester tester,
    ) async {
      await open(tester, weather(), ride: twoRoutes, overrides: mapOverrides());
      final Element map = tester.element(find.byType(RideGroupsMap));

      await tapChip(tester, keys.rideGroup.allChip);
      await settle(tester);
      expect(find.byKey(keys.ride.routeSection), findsOneWidget);
      expect(tester.element(find.byType(RideGroupsMap)), same(map));

      await tapChip(tester, keys.rideGroup.groupChip('g2'));
      await settle(tester);
      expect(find.byKey(keys.rideGroup.routeSection), findsOneWidget);
      expect(tester.element(find.byType(RideGroupsMap)), same(map));
      expect(tester.takeException(), isNull);
    });

    testWidgets('« Choisir un groupe » apparaît et part (vue, clavier, '
        'inscription) : la même carte (ledger MOB-309)', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        weather(),
        groupId: null,
        ride: twoRoutes,
        overrides: mapOverrides(),
        // Un écran de téléphone : sur la page de 6 000 px des autres tests,
        // les cartes sont à l'écran et le bouton effacé.
        height: 800,
      );
      expect(find.byKey(keys.ride.chooseGroup).hitTestable(), findsOneWidget);
      final Element map = tester.element(find.byType(RideGroupsMap));
      void expectSameMap() =>
          expect(tester.element(find.byType(RideGroupsMap)), same(map));

      await tester.tap(find.byKey(keys.ride.chooseGroup));
      await settle(tester);
      expectSameMap();

      tester.view.viewInsets = const FakeViewPadding(bottom: 900);
      await settle(tester);
      expect(find.byKey(keys.ride.chooseGroup), findsNothing);
      expectSameMap();
      tester.view.viewInsets = FakeViewPadding.zero;
      await settle(tester);
      expectSameMap();

      // Inscrite au rechargement : la barre part pour de bon.
      repository.ride = twoRoutes.copyWith(
        registered: true,
        registeredGroupId: 'g1',
      );
      container.invalidate(rideDetailProvider(key));
      await settle(tester);
      expect(find.byKey(keys.ride.chooseGroup), findsNothing);
      expectSameMap();
      expect(tester.takeException(), isNull);
    });

    testWidgets('la vue d\'un groupe : tous les tracés, le sien coloré et '
        'devant, les autres en bleu neutre ; toucher un autre tracé ouvre '
        'son groupe', (WidgetTester tester) async {
      await open(tester, weather(), ride: twoRoutes, overrides: mapOverrides());

      expect(
        tester.widget<RideGroupsMap>(find.byType(RideGroupsMap)).focusGroup?.id,
        'g1',
      );
      final PdlMap map = probe(tester);
      expect(map.tracks.map((PdlMapTrack t) => t.id), <String>[
        'long',
        'court',
      ]);
      final PdlMapTrack mine = map.tracks.last;
      final PdlMapTrack other = map.tracks.first;
      // La pente du groupe, segment par segment ; l'autre, d'un bleu neutre.
      expect(mine.segmentColors, isNotNull);
      expect(other.segmentColors, isNull);
      expect(other.color, MapPalette.of(MapTone.light).slopeNeutral);
      expect(other.dashed, isFalse);
      expect(map.selectedTrackId, 'court');
      // Les bornes de son seul tracé ; ni pilule, ni cases.
      expect(map.kmMarkers, isNotEmpty);
      expect(find.byKey(keys.ride.groupsMapPill), findsNothing);
      // Les calques d'un parcours (Pente | Revêtement…), pas « Parcours ».
      expect(
        tester
            .widget<RideMapColorSwitch>(find.byKey(keys.rideGroup.mapColorBy))
            .focusGroup
            ?.id,
        'g1',
      );
      expect(rideMapColorsLikeRoute(twoRoutes, twoRoutes.groups.first), isTrue);

      map.onTrackSelected!('long');
      await settle(tester);
      expect(selected(tester, keys.rideGroup.groupChip('g2')), isTrue);
      expect(
        tester.widget<RideGroupsMap>(find.byType(RideGroupsMap)).focusGroup?.id,
        'g2',
      );
      expect(tester.takeException(), isNull);
    });

    testWidgets('défilement : au-dessus de la barre on la rejoint ; en '
        'dessous, d\'un groupe à l\'autre rien ne bouge, « Tous » y ramène', (
      WidgetTester tester,
    ) async {
      await open(tester, weather(), height: 800);
      final ScrollPosition position = tester
          .state<ScrollableState>(
            find.byWidgetPredicate(
              (Widget w) =>
                  w is Scrollable && w.axisDirection == AxisDirection.down,
            ),
          )
          .position;
      expect(position.pixels, 0);

      // Au-dessus : la page rejoint la barre — la barre épinglée sous l'app
      // bar, le bloc de départ du groupe juste dessous.
      final double pinned = tester.getBottomLeft(find.byType(PdlAppBar)).dy;
      Finder bar() => find.byKey(keys.rideGroup.bar);
      void expectAtBar(Key block) {
        expect(tester.getTopLeft(bar()).dy, closeTo(pinned, 12));
        final double below =
            tester.getTopLeft(find.byKey(block)).dy -
            tester.getBottomLeft(bar()).dy;
        expect(below, inInclusiveRange(0, 40));
      }

      await tapChip(tester, keys.rideGroup.groupChip('g2'));
      await settle(tester);
      expect(position.pixels, greaterThan(0));
      expectAtBar(keys.rideGroup.departureBlock);

      // En dessous, d'un groupe à l'autre : rien ne bouge.
      final double deep = position.pixels + 300;
      position.jumpTo(deep);
      await tester.pump();
      await tapChip(tester, keys.rideGroup.groupChip('g1'));
      await settle(tester);
      expect(position.pixels, deep);

      // Entrer dans « Tous » ramène à la barre.
      await tapChip(tester, keys.rideGroup.allChip);
      await settle(tester);
      expectAtBar(keys.ride.departureBlock);
      expect(tester.takeException(), isNull);
    });
  });

  // ───────────────────────── les calques de « Tous » (ledger `MOB-245`)

  group('les calques de « Tous »', () {
    setUp(() => RideGroupsMap.debugSkipNativeMap = true);
    tearDown(() => RideGroupsMap.debugSkipNativeMap = false);

    bool selected(WidgetTester tester, Key chip) =>
        tester.widget<PdlChip>(find.byKey(chip)).selected;

    /// Trois groupes, deux parcours : Rapide sur « court », Cool sur « long »,
    /// Balade sans parcours. [mine] : le groupe où la personne est inscrite.
    RideDto threeGroups({String? mine}) => fixtureRide(
      registered: mine != null,
      registeredGroupId: mine,
      groups: <RideGroupDto>[
        fixtureGroup(
          id: 'g1',
          name: 'Rapide',
          routeSlug: 'court',
          registered: mine == 'g1',
        ),
        fixtureGroup(
          id: 'g2',
          name: 'Cool',
          sortOrder: 1,
          routeSlug: 'long',
          registered: mine == 'g2',
        ),
        fixtureGroup(
          id: 'g3',
          name: 'Balade',
          sortOrder: 2,
          registered: mine == 'g3',
        ),
      ],
    );

    /// Un parcours au revêtement connu.
    RouteDetailDto surfaced() => route().copyWith(
      tracks: <TrackDto>[
        for (final TrackDto t in route().tracks)
          t.copyWith(
            surfaceState: 'READY',
            surfaces: const <SurfaceSpanDto>[
              SurfaceSpanDto(from: 0, to: 4000, surface: TrackSurface.paved),
              SurfaceSpanDto(
                from: 4000,
                to: 10000,
                surface: TrackSurface.gravel,
              ),
            ],
          ),
      ],
    );

    Finder segment(String mode) =>
        find.byKey(keys.routeDetail.colorByMode(mode));

    /// Les libellés des segments de l'interrupteur de « Tous », dans l'ordre.
    List<String> segments(WidgetTester tester) {
      final List<String> labels = <String>[];
      for (final String mode in <String>[
        'routes',
        'grade',
        'surface',
        'wind',
        'difficulty',
      ]) {
        if (segment(mode).evaluate().isNotEmpty) labels.add(mode);
      }
      return labels;
    }

    Future<void> tapSegment(WidgetTester tester, String mode) async {
      await tester.ensureVisible(segment(mode));
      await tester.pump();
      await tester.tap(segment(mode));
      await settle(tester);
    }

    String? focus(WidgetTester tester) =>
        tester.widget<RideGroupsMap>(find.byType(RideGroupsMap)).focusGroup?.id;

    testWidgets('inscrite : « Parcours » distinct de la pente ; Pente ouvre '
        'son groupe, dans la pente', (WidgetTester tester) async {
      await open(
        tester,
        weather(),
        groupId: null,
        showAll: true,
        ride: threeGroups(mine: 'g2'),
        overrides: mapOverrides(),
      );
      expect(selected(tester, keys.rideGroup.allChip), isTrue);
      expect(segments(tester).take(2), <String>['routes', 'grade']);
      expect(segments(tester), isNot(contains('surface')));
      // « Parcours » choisi : la couleur des couches.
      expect(
        tester
            .widget<PdlSegmented<RouteColorBy?>>(
              find.descendant(
                of: find.byKey(keys.ride.mapColorBy),
                matching: find.byType(PdlSegmented<RouteColorBy?>),
              ),
            )
            .value,
        isNull,
      );

      await tapSegment(tester, 'grade');
      expect(selected(tester, keys.rideGroup.groupChip('g2')), isTrue);
      expect(focus(tester), 'g2');
      expect(container.read(selectedRideGroupProvider(key)), 'g2');
      expect(container.read(rideMapColorModeProvider(key)), RouteColorBy.grade);
      expect(find.byKey(keys.rideGroup.routeSection), findsOneWidget);
      // Sur la vue du groupe, l'interrupteur d'un parcours, sans « Parcours ».
      expect(segment('routes'), findsNothing);
      expect(tester.takeException(), isNull);
    });

    testWidgets('Revêtement : proposé quand le parcours l\'a, ouvre le groupe '
        'en revêtement', (WidgetTester tester) async {
      await open(
        tester,
        weather(),
        groupId: null,
        showAll: true,
        ride: threeGroups(mine: 'g2'),
        overrides: mapOverrides(geometry: surfaced()),
      );
      expect(segments(tester).take(3), <String>['routes', 'grade', 'surface']);

      await tapSegment(tester, 'surface');
      expect(focus(tester), 'g2');
      expect(
        container.read(rideMapColorModeProvider(key)),
        RouteColorBy.surface,
      );
      expect(
        tester
            .widget<RideMapColorSwitch>(find.byKey(keys.rideGroup.mapColorBy))
            .value,
        RouteColorBy.surface,
      );
      expect(tester.takeException(), isNull);
    });

    testWidgets('inscrite nulle part : « Parcours | Pente », et Pente ouvre le '
        'premier groupe qui a un parcours', (WidgetTester tester) async {
      await open(
        tester,
        weather(),
        groupId: null,
        showAll: true,
        ride: threeGroups(),
        overrides: mapOverrides(),
      );
      // Ni Météo ni Difficulté : le vent n'est que sur son groupe.
      expect(segments(tester), <String>['routes', 'grade']);

      await tapSegment(tester, 'grade');
      expect(focus(tester), 'g1');
      expect(selected(tester, keys.rideGroup.groupChip('g1')), isTrue);
      expect(tester.takeException(), isNull);
    });

    testWidgets('inscrite dans un groupe sans parcours : Pente ouvre le '
        'premier groupe qui en a un', (WidgetTester tester) async {
      await open(
        tester,
        weather(),
        groupId: null,
        showAll: true,
        ride: threeGroups(mine: 'g3'),
        overrides: mapOverrides(),
      );
      await tapSegment(tester, 'grade');
      expect(focus(tester), 'g1');
      expect(tester.takeException(), isNull);
    });

    testWidgets('Météo sur « Tous » colore mon parcours sans changer de vue', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        weather(legs: <WeatherLegDto>[fixtureWindLeg(groupId: 'g2')]),
        groupId: null,
        showAll: true,
        ride: threeGroups(mine: 'g2'),
        overrides: mapOverrides(),
      );
      expect(segments(tester), contains('wind'));

      await tapSegment(tester, 'wind');
      expect(selected(tester, keys.rideGroup.allChip), isTrue);
      expect(focus(tester), isNull);
      expect(container.read(rideMapColorModeProvider(key)), RouteColorBy.wind);
      expect(container.read(selectedRideGroupProvider(key)), 'g2');

      // « Parcours » le ramène à la couleur des couches.
      await tapSegment(tester, 'routes');
      expect(container.read(rideMapColorModeProvider(key)), RouteColorBy.grade);
      expect(selected(tester, keys.rideGroup.allChip), isTrue);
      expect(tester.takeException(), isNull);
    });

    testWidgets('la page révèle la carte après un calque, pas la barre', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        weather(),
        groupId: null,
        showAll: true,
        ride: threeGroups(mine: 'g2'),
        overrides: mapOverrides(),
        height: 800,
      );
      await tapSegment(tester, 'grade');
      await tester.pump(const Duration(milliseconds: 500));
      final Rect map = tester.getRect(find.byType(RideGroupsMap));
      final double barBottom = tester
          .getBottomLeft(find.byKey(keys.rideGroup.bar))
          .dy;
      expect(map.top, greaterThanOrEqualTo(barBottom - 1));
      expect(map.top, lessThan(800));
      expect(tester.takeException(), isNull);
    });

    testWidgets('la pastille d\'un groupe porte la couleur de son tracé ; ni '
        '« Tous » ni un groupe sans parcours', (WidgetTester tester) async {
      // Rapide et Balade sur « court », Cool sur « long », Pause sans parcours.
      final RideDto ride = fixtureRide(
        groups: <RideGroupDto>[
          fixtureGroup(id: 'g1', name: 'Rapide', routeSlug: 'court'),
          fixtureGroup(id: 'g2', name: 'Cool', sortOrder: 1, routeSlug: 'long'),
          fixtureGroup(
            id: 'g3',
            name: 'Balade',
            sortOrder: 2,
            routeSlug: 'court',
          ),
          fixtureGroup(id: 'g4', name: 'Pause', sortOrder: 3),
        ],
      );
      await open(
        tester,
        weather(),
        groupId: null,
        showAll: true,
        ride: ride,
        overrides: mapOverrides(),
      );
      final MapPalette palette = MapPalette.of(MapTone.light);
      PdlColorTrack swatch(String id) => tester.widget<PdlColorTrack>(
        find.byKey(keys.rideGroup.groupChipSwatch(id), skipOffstage: false),
      );
      for (final String id in <String>['g1', 'g2', 'g3']) {
        final RideGroupDto g = ride.groups.firstWhere(
          (RideGroupDto x) => x.id == id,
        );
        final ({Color color, bool dashed}) stroke = palette.multiTrackStroke(
          groupTrackColorIndex(ride, g)!,
        );
        expect(swatch(id).color, stroke.color, reason: id);
        expect(swatch(id).dashed, stroke.dashed, reason: id);
        expect(swatch(id).casing, palette.casing, reason: id);
        // Dans sa pastille.
        expect(
          find.descendant(
            of: find.byKey(keys.rideGroup.groupChip(id), skipOffstage: false),
            matching: find.byKey(
              keys.rideGroup.groupChipSwatch(id),
              skipOffstage: false,
            ),
          ),
          findsOneWidget,
        );
      }
      // Un même parcours, une même couleur ; deux parcours, deux couleurs.
      expect(swatch('g1').color, swatch('g3').color);
      expect(swatch('g1').color, isNot(swatch('g2').color));
      expect(
        find.byKey(keys.rideGroup.groupChipSwatch('g4'), skipOffstage: false),
        findsNothing,
      );
      expect(
        find.descendant(
          of: find.byKey(keys.rideGroup.allChip),
          matching: find.byType(PdlColorTrack),
        ),
        findsNothing,
      );
      // Le libellé ne change pas pour le lecteur d'écran.
      expect(find.text('Rapide · 3/16', skipOffstage: false), findsWidgets);
      expect(tester.takeException(), isNull);
    });
  });

  group('le bloc de départ', () {
    testWidgets('l\'heure du groupe et son arrivée estimée, sans relation '
        'quand il part avec la sortie', (WidgetTester tester) async {
      await open(
        tester,
        weather(),
        ride: fixtureRide(
          dateTime: '2036-07-29T19:30:00Z',
          groups: <RideGroupDto>[
            fixtureGroup(
              id: 'g1',
              startAt: '2036-07-29T19:30:00Z',
            ).copyWith(estimatedArrival: '2036-07-29T22:48:00Z'),
            fixtureGroup(id: 'g2', name: 'Cool', sortOrder: 1),
          ],
        ),
      );

      expect(inBlock(find.text('Départ 21:30')), findsOneWidget);
      // L'arrivée du groupe (API-172), pas celle du leg météo.
      expect(inBlock(find.text('Arrivée estimée 00:48')), findsOneWidget);
      expect(find.textContaining('la sortie de'), findsNothing);
      // La date, dite une fois, par la boîte du jour (« mar. / 29 / juil. »).
      expect(inBlock(find.text('juil.')), findsOneWidget);
      expect(inBlock(find.textContaining('29 juil.')), findsNothing);
    });

    testWidgets('sans arrivée du groupe : celle de son leg météo', (
      WidgetTester tester,
    ) async {
      await open(tester, weather());

      expect(inBlock(find.textContaining('Arrivée estimée')), findsOneWidget);
    });

    testWidgets('ni arrivée du groupe ni leg prévu : pas d\'arrivée', (
      WidgetTester tester,
    ) async {
      await open(tester, weather(legs: <WeatherLegDto>[]));

      expect(inBlock(find.textContaining('Arrivée estimée')), findsNothing);
    });

    testWidgets('un groupe à heure propre donne la sienne', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        weather(),
        ride: fixtureRide(
          dateTime: '2036-07-29T19:30:00Z',
          groups: <RideGroupDto>[
            fixtureGroup(id: 'g1', startAt: '2036-07-29T20:00:00Z'),
            fixtureGroup(id: 'g2', name: 'Cool', sortOrder: 1),
          ],
        ),
      );

      expect(inBlock(find.text('Départ 22:00')), findsOneWidget);
      expect(inBlock(find.textContaining('la sortie de')), findsNothing);
    });

    testWidgets('les lieux de départ et d\'arrivée, en liens d\'itinéraire', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        weather(),
        ride: twoGroups.copyWith(
          startPlace: const PlaceDetailDto(
            id: 'p1',
            name: 'Place de la Mairie, Huelgoat',
            startPlace: true,
            endPlace: false,
            geometry: GeoJsonPoint(
              type: GeoJsonPointTypeType.point,
              coordinates: <double>[-3.74, 48.36],
            ),
          ),
          endPlace: const PlaceDetailDto(
            id: 'p2',
            name: 'Café du Lac, Huelgoat',
            startPlace: false,
            endPlace: true,
          ),
        ),
      );

      final Finder start = inBlock(find.byKey(keys.ride.startPlaceLink));
      expect(start, findsOneWidget);
      expect(tester.widget<PdlPlaceRow>(start).onTap, isNotNull);
      // Ni coordonnées ni adresse : un texte, pas un lien.
      final Finder end = inBlock(find.byKey(keys.ride.endPlaceLink));
      expect(end, findsOneWidget);
      expect(tester.widget<PdlPlaceRow>(end).onTap, isNull);
      expect(find.text('Café du Lac, Huelgoat'), findsOneWidget);
    });

    group('les notes internes du lieu', () {
      const PlaceDetailDto start = PlaceDetailDto(
        id: 'p1',
        name: 'Place de la Mairie',
        startPlace: true,
        endPlace: false,
        address: '1 place de la Mairie, Huelgoat',
      );
      late _NotesPlaces places;
      setUp(() => places = _NotesPlaces());

      testWidgets('organisateur : le bouton « i » ouvre les notes', (
        WidgetTester tester,
      ) async {
        await open(
          tester,
          weather(),
          role: 'ORGANIZER',
          ride: twoGroups.copyWith(startPlace: start),
          overrides: [placesRepositoryProvider.overrideWithValue(places)],
        );
        final Finder button = find.byKey(
          keys.teamPlaces.notesButton(PdlPlaceKind.start, 'p1'),
        );
        expect(button, findsOneWidget);
        await tester.tap(button);
        for (int i = 0; i < 10; i++) {
          await tester.pump(const Duration(milliseconds: 100));
        }
        expect(find.byKey(keys.teamPlaces.notesSheet), findsOneWidget);
        expect(
          tester
              .widget<SelectableText>(find.byKey(keys.teamPlaces.notesText))
              .data,
          'Code 1234\nSonner deux fois',
        );
      });

      testWidgets('membre simple : ni bouton, ni requête sur le lieu', (
        WidgetTester tester,
      ) async {
        await open(
          tester,
          weather(),
          ride: twoGroups.copyWith(startPlace: start),
          overrides: [placesRepositoryProvider.overrideWithValue(places)],
        );
        expect(
          find.byKey(keys.teamPlaces.notesButton(PdlPlaceKind.start, 'p1')),
          findsNothing,
        );
        expect(places.reads, isEmpty);
      });
    });

    testWidgets('sans lieu d\'arrivée : le départ seul', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        weather(),
        ride: twoGroups.copyWith(
          startPlace: const PlaceDetailDto(
            id: 'p1',
            name: 'Place de la Mairie',
            startPlace: true,
            endPlace: false,
            address: '1 place de la Mairie, Huelgoat',
          ),
        ),
      );

      expect(find.byKey(keys.ride.startPlaceLink), findsOneWidget);
      expect(find.byKey(keys.ride.endPlaceLink), findsNothing);
    });
  });

  // ──────────────────────────────────────────────────────────── les tuiles

  group('les tuiles', () {
    testWidgets('Distance, Dénivelé positif, Durée estimée, Vitesse moyenne', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        weather(),
        ride: fixtureRide(
          groups: <RideGroupDto>[
            fixtureGroup(id: 'g1').copyWith(estimatedDurationMinutes: 198),
            fixtureGroup(id: 'g2', name: 'Cool', sortOrder: 1),
          ],
        ),
      );

      Finder tile(String text) => find.descendant(
        of: find.byKey(keys.rideGroup.statTiles),
        matching: find.text(text),
      );
      expect(tile('Distance'), findsOneWidget);
      expect(tile('Dénivelé positif'), findsOneWidget);
      expect(tile('Durée estimée'), findsOneWidget);
      expect(tile(AppFormatters.formatDurationMinutes(198)), findsOneWidget);
      expect(tile('Vitesse moyenne'), findsOneWidget);
      // L'ordre de la règle : Distance avant Durée, Dénivelé avant Vitesse.
      expect(
        tester.getTopLeft(tile('Distance')).dy,
        lessThan(tester.getTopLeft(tile('Durée estimée')).dy),
      );
      // Le départ est dans le bloc en tête, plus dans les chiffres.
      expect(tile('Départ'), findsNothing);
    });

    testWidgets('une tuile sans donnée disparaît', (WidgetTester tester) async {
      await open(tester, weather());

      expect(find.byKey(keys.rideGroup.statTiles), findsOneWidget);
      expect(find.text('Durée estimée'), findsNothing);
      expect(find.text('Vitesse moyenne'), findsOneWidget);
    });
  });

  // ───────────────────────────────────────────── le contrôle d'inscription

  group('le contrôle d\'inscription', () {
    testWidgets('un membre rejoint le groupe, sans confirmation', (
      WidgetTester tester,
    ) async {
      await open(tester, weather());

      expect(find.byKey(keys.rideGroup.leaveButton), findsNothing);
      await tester.tap(find.byKey(keys.rideGroup.joinButton));
      await tester.pump();
      await tester.pump();

      expect(repository.joined, <String>['g1']);
      expect(find.byType(PdlSheet), findsNothing);
      expect(find.byType(AlertDialog), findsNothing);
    });

    testWidgets('inscrit ici : « J\'y vais », et « Quitter le groupe » en bas '
        'des personnes inscrites, sans confirmation', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        weather(),
        ride: fixtureRide(
          registered: true,
          registeredGroupId: 'g1',
          groups: <RideGroupDto>[
            fixtureGroup(id: 'g1', registered: true),
            fixtureGroup(id: 'g2', name: 'Cool', sortOrder: 1),
          ],
        ),
      );

      expect(find.byKey(keys.rideGroup.goingBadge), findsOneWidget);
      expect(find.byKey(keys.rideGroup.joinButton), findsNothing);
      expect(find.text('Quitter le groupe'), findsOneWidget);
      await tester.tap(find.byKey(keys.rideGroup.leaveButton));
      await tester.pump();
      await tester.pump();

      expect(repository.left, <String>['g1']);
      expect(find.byType(PdlSheet), findsNothing);
      expect(find.byType(AlertDialog), findsNothing);
    });

    testWidgets('un groupe complet : « Complet » désactivé, aucun bouton', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        weather(),
        ride: fixtureRide(
          groups: <RideGroupDto>[
            fixtureGroup(
              id: 'g1',
              full: true,
              countParticipants: 16,
              maxParticipants: 16,
            ),
            fixtureGroup(id: 'g2', name: 'Cool', sortOrder: 1),
          ],
        ),
      );

      final Finder full = find.byKey(keys.rideGroup.fullBadge);
      expect(inBlock(full), findsOneWidget);
      expect(tester.widget<PdlButton>(full).enabled, isFalse);
      expect(find.byKey(keys.rideGroup.joinButton), findsNothing);
      expect(find.byKey(keys.rideGroup.leaveButton), findsNothing);
      expect(inParticipants(find.text('16/16')), findsOneWidget);
      // Plein, il ne reste rien à compter : la barre seule.
      expect(find.textContaining('place'), findsNothing);
    });

    testWidgets('inscrit dans un autre groupe : « Changer pour Rapide », un '
        'seul appel, sans confirmation', (WidgetTester tester) async {
      await open(
        tester,
        weather(),
        ride: fixtureRide(
          registered: true,
          registeredGroupId: 'g2',
          groups: <RideGroupDto>[
            fixtureGroup(id: 'g1', name: 'Rapide'),
            fixtureGroup(
              id: 'g2',
              name: 'Cool',
              sortOrder: 1,
              registered: true,
            ),
          ],
        ),
      );

      expect(find.byKey(keys.rideGroup.joinButton), findsNothing);
      expect(find.byKey(keys.rideGroup.leaveButton), findsNothing);
      // La coche est sur la pastille de mon groupe, pas sur celle affichée.
      expect(
        tester.widget<PdlChip>(find.byKey(keys.rideGroup.groupChip('g2'))).icon,
        PdlIcons.check,
      );
      final Finder change = find.byKey(keys.rideGroup.switchButton);
      expect(inBlock(change), findsOneWidget);
      expect(find.text('Changer pour Rapide'), findsOneWidget);

      await tester.tap(change);
      await tester.pump();
      await tester.pump();

      expect(repository.switched, <String>['g1']);
      expect(repository.joined, isEmpty);
      expect(repository.left, isEmpty);
      expect(find.byType(PdlSheet), findsNothing);
    });

    testWidgets('mon groupe ouvert depuis sa pastille : « J\'y vais » et '
        '« Quitter le groupe »', (WidgetTester tester) async {
      await open(
        tester,
        weather(),
        ride: fixtureRide(
          registered: true,
          registeredGroupId: 'g2',
          groups: <RideGroupDto>[
            fixtureGroup(id: 'g1', name: 'Rapide'),
            fixtureGroup(
              id: 'g2',
              name: 'Cool',
              sortOrder: 1,
              registered: true,
            ),
          ],
        ),
      );

      await tapChip(tester, keys.rideGroup.groupChip('g2'));
      await tester.pump();
      await tester.pump();

      expect(
        tester
            .widget<PdlChip>(find.byKey(keys.rideGroup.groupChip('g2')))
            .selected,
        isTrue,
      );
      expect(find.byKey(keys.rideGroup.goingBadge), findsOneWidget);
      expect(find.byKey(keys.rideGroup.leaveButton), findsOneWidget);
      expect(container.read(selectedRideGroupProvider(key)), 'g2');
    });

    testWidgets('un non-membre : aucun contrôle, le compte reste', (
      WidgetTester tester,
    ) async {
      await open(tester, weather(), member: false);

      expect(find.byKey(keys.rideGroup.joinButton), findsNothing);
      expect(find.byKey(keys.rideGroup.goingBadge), findsNothing);
      expect(find.byKey(keys.rideGroup.participantsCount), findsOneWidget);
      expect(inParticipants(find.text('3/16')), findsOneWidget);
    });

    testWidgets('appartenance inconnue : pas de « Rejoindre » tant qu\'on ne '
        'sait pas', (WidgetTester tester) async {
      await open(tester, weather(), membershipPending: true);

      expect(find.byKey(keys.rideGroup.departureBlock), findsOneWidget);
      expect(find.byKey(keys.rideGroup.joinButton), findsNothing);
      expect(find.byKey(keys.rideGroup.switchButton), findsNothing);
    });

    testWidgets('appartenance inconnue, inscrit ici : « J\'y vais » quand '
        'même — le serveur le dit', (WidgetTester tester) async {
      await open(
        tester,
        weather(),
        membershipPending: true,
        ride: fixtureRide(
          registered: true,
          registeredGroupId: 'g1',
          groups: <RideGroupDto>[
            fixtureGroup(id: 'g1', registered: true),
            fixtureGroup(id: 'g2', name: 'Cool', sortOrder: 1),
          ],
        ),
      );

      expect(find.byKey(keys.rideGroup.goingBadge), findsOneWidget);
    });

    testWidgets('un groupe parti, inscrit : « J\'y vais » et « Quitter le '
        'groupe » restent, la météo aussi', (WidgetTester tester) async {
      await open(
        tester,
        weather(),
        now: DateTime.utc(2026, 10, 11, 7),
        ride: fixtureRide(
          registered: true,
          registeredGroupId: 'g1',
          groups: <RideGroupDto>[
            fixtureGroup(id: 'g1', registered: true),
            fixtureGroup(id: 'g2', name: 'Cool', sortOrder: 1),
          ],
        ),
      );

      // Se désinscrire après le départ corrige qui est vraiment venu : le
      // serveur l'autorise (décision du 2026-11-10, MOB-134).
      expect(inBlock(find.byKey(keys.rideGroup.goingBadge)), findsOneWidget);
      expect(
        inParticipants(find.byKey(keys.rideGroup.leaveButton)),
        findsOneWidget,
      );
      expect(find.byKey(keys.rideGroup.joinButton), findsNothing);
      // En cours (départ + 3 h, sans arrivée estimée) : l'API sert encore la
      // météo (API-170).
      expect(repository.weatherCalls, 1);
      expect(find.byKey(keys.ride.weatherSection), findsOneWidget);
    });

    testWidgets('la sortie terminée, inscrit : « Quitter le groupe » reste sur '
        'la page du groupe (décision du 2026-11-12)', (
      WidgetTester tester,
    ) async {
      // Départ le 11 à 06:00, arrivée estimée à 09:00 ; on lit le soir, la
      // sortie est finie. La page garde « Quitter » pour corriger qui est
      // venu ; les cartes, elles, ne le proposent plus.
      await open(
        tester,
        weather(),
        now: DateTime.utc(2026, 10, 11, 20),
        ride: fixtureRide(
          dateTime: '2026-10-11T06:00:00Z',
          registered: true,
          registeredGroupId: 'g1',
          groups: <RideGroupDto>[
            fixtureGroup(id: 'g1', registered: true),
            fixtureGroup(id: 'g2', name: 'Cool', sortOrder: 1),
          ],
        ),
      );

      expect(
        inParticipants(find.byKey(keys.rideGroup.leaveButton)),
        findsOneWidget,
      );
      expect(find.text('Quitter le groupe'), findsOneWidget);
      expect(find.byKey(keys.rideGroup.joinButton), findsNothing);
    });

    testWidgets('un groupe parti, pas inscrit : ni « Rejoindre » ni « Changer '
        'pour »', (WidgetTester tester) async {
      await open(
        tester,
        weather(),
        groupId: 'g2',
        now: DateTime.utc(2026, 10, 11, 7),
        ride: fixtureRide(
          registered: true,
          registeredGroupId: 'g1',
          groups: <RideGroupDto>[
            fixtureGroup(id: 'g1', registered: true),
            fixtureGroup(id: 'g2', name: 'Cool', sortOrder: 1),
          ],
        ),
      );

      expect(find.byKey(keys.rideGroup.joinButton), findsNothing);
      expect(find.byKey(keys.rideGroup.switchButton), findsNothing);
      expect(find.byKey(keys.rideGroup.goingBadge), findsNothing);
      expect(find.byKey(keys.rideGroup.leaveButton), findsNothing);
    });

    testWidgets('API-170 : la sortie partie, un groupe plus tardif reste '
        'ouvert', (WidgetTester tester) async {
      await open(
        tester,
        weather(),
        groupId: 'g2',
        now: DateTime.utc(2036, 7, 29, 19, 45),
        ride: fixtureRide(
          dateTime: '2036-07-29T19:30:00Z',
          groups: <RideGroupDto>[
            fixtureGroup(id: 'g1', startAt: '2036-07-29T19:30:00Z'),
            fixtureGroup(
              id: 'g2',
              name: 'Cool',
              sortOrder: 1,
              startAt: '2036-07-29T20:30:00Z',
            ),
          ],
        ).copyWith(finished: true),
      );

      expect(find.byKey(keys.rideGroup.joinButton), findsOneWidget);
    });

    testWidgets('une sortie annulée : rien, pas même la météo', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        weather(),
        ride: fixtureRide(
          status: 'CANCELLED',
          registered: true,
          registeredGroupId: 'g1',
          groups: <RideGroupDto>[
            fixtureGroup(id: 'g1', registered: true),
            fixtureGroup(id: 'g2', name: 'Cool', sortOrder: 1),
          ],
        ),
      );

      expect(find.byKey(keys.rideGroup.goingBadge), findsNothing);
      expect(find.byKey(keys.rideGroup.leaveButton), findsNothing);
      expect(find.byKey(keys.rideGroup.weatherSection), findsNothing);
      expect(repository.weatherCalls, 0);
    });
  });

  // ──────────────────────────────────────────── « Personnes inscrites »

  group('« Personnes inscrites »', () {
    testWidgets('le compte, la barre de places, les places restantes', (
      WidgetTester tester,
    ) async {
      await open(tester, weather());

      expect(inParticipants(find.text('Personnes inscrites')), findsOneWidget);
      expect(inParticipants(find.text('3/16')), findsOneWidget);
      expect(inParticipants(find.byType(PdlProgressBar)), findsOneWidget);
      expect(find.text('13 places restantes'), findsOneWidget);
    });

    testWidgets('capitaine nul : rien, et jamais le créateur de la sortie', (
      WidgetTester tester,
    ) async {
      await open(tester, weather());

      expect(find.byKey(keys.rideGroup.leader), findsNothing);
      expect(find.text('CAPITAINE'), findsNothing);
      // Tout le monde dans la grappe.
      expect(
        tester
            .widget<PdlAvatarStack>(
              find.byKey(keys.rideGroup.participantsAvatars),
            )
            .people
            .length,
        3,
      );
    });

    testWidgets('une personne capitaine : son nom, son badge, et la grappe '
        'sans elle', (WidgetTester tester) async {
      await open(
        tester,
        weather(),
        ride: fixtureRide(
          groups: <RideGroupDto>[
            fixtureGroup(
              id: 'g1',
              leader: const PublicUserDto(id: 'u0', displayName: 'Membre 0'),
            ),
            fixtureGroup(id: 'g2', name: 'Cool', sortOrder: 1),
          ],
        ),
      );

      expect(inParticipants(find.byKey(keys.rideGroup.leader)), findsOneWidget);
      expect(find.text('Membre 0'), findsOneWidget);
      expect(find.text('CAPITAINE'), findsOneWidget);
      final PdlAvatarStack stack = tester.widget<PdlAvatarStack>(
        find.byKey(keys.rideGroup.participantsAvatars),
      );
      expect(stack.people.map((PdlAvatarEntry e) => e.name), <String>[
        'Membre 1',
        'Membre 2',
      ]);
      expect(stack.total, 2);
    });

    testWidgets('« Voir toutes les personnes inscrites » ouvre la feuille', (
      WidgetTester tester,
    ) async {
      await open(tester, weather());

      await tester.tap(find.byKey(keys.rideGroup.viewAllParticipants));
      await settle(tester);

      expect(find.byType(ParticipantsSheet), findsOneWidget);
      expect(participants.calls, greaterThan(0));
      expect(find.text('Hélène Ebrard'), findsOneWidget);
    });

    testWidgets('un non-membre ne reçoit que le nombre : ni capitaine, ni '
        'visages, ni liste', (WidgetTester tester) async {
      // Le serveur lui envoie `participants: []` et une capitaine nulle ; la
      // page ne rend pas de nom même si elle en recevait un.
      final RideDto stripped = fixtureRide(
        groups: <RideGroupDto>[
          fixtureGroup(
            id: 'g1',
            leader: const PublicUserDto(id: 'l1', displayName: 'Léa'),
          ).copyWith(participants: const <PublicUserDto>[]),
          fixtureGroup(id: 'g2', name: 'Cool', sortOrder: 1),
        ],
      );
      await open(tester, weather(), ride: stripped, member: false);

      expect(inParticipants(find.text('3/16')), findsOneWidget);
      expect(find.byKey(keys.rideGroup.viewAllParticipants), findsNothing);
      expect(find.byKey(keys.rideGroup.participantsAvatars), findsNothing);
      expect(find.byKey(keys.rideGroup.leader), findsNothing);
      expect(find.text('Léa'), findsNothing);
      expect(participants.calls, 0);
      expect(tester.takeException(), isNull);
    });
  });

  // ──────────────────────────────────────────────────────── section Météo

  group('section Météo', () {
    testWidgets('repliée, comme la sortie solo : départ, alerte, exposition, '
        'puis la frise une fois dépliée', (WidgetTester tester) async {
      await open(tester, weather());

      expect(find.byKey(keys.ride.weatherSection), findsOneWidget);
      expect(find.textContaining('Météo au départ de '), findsOneWidget);
      expect(find.text('14 °C'), findsWidgets);
      expect(find.textContaining('Pluie probable (70 %)'), findsOneWidget);
      expect(find.text('Exposition au vent'), findsOneWidget);
      // Les commentaires de la sortie la suivent : la frise est repliée
      // (ledger `MOB-244`, la page de groupe la dépliait).
      expect(find.text('Météo le long du parcours'), findsOneWidget);
      expect(
        find.descendant(
          of: find.byKey(keys.rideGroup.weatherSection),
          matching: find.byType(PdlDisclosure),
        ),
        findsOneWidget,
      );
      await expandWeather(tester);
      expect(find.byKey(keys.ride.weatherCheckpoint(0)), findsOneWidget);
      expect(find.byKey(keys.ride.weatherCheckpoint(2)), findsOneWidget);
      expect(find.text('FACE'), findsOneWidget);
      expect(find.text('DOS'), findsOneWidget);
      // Le crédit est derrière ⓘ.
      expect(find.byKey(keys.ride.weatherForecastOf), findsOneWidget);
      expect(find.byKey(keys.ride.weatherSourceButton), findsOneWidget);
      expect(find.text('Prévisions : Open-Meteo.com'), findsNothing);
      expect(tester.takeException(), isNull);
    });

    testWidgets('un leg qui porte son départ : l\'heure et les conditions du '
        'groupe', (WidgetTester tester) async {
      AppFormatters.setDisplayTimezone('Europe/Paris');
      addTearDown(() => AppFormatters.setDisplayTimezone(null));
      await open(
        tester,
        weather(
          legs: <WeatherLegDto>[
            fixtureLeg(
              groupId: 'g1',
              departure: DepartureWeatherDto(
                status: 'OK',
                conditions: fixtureConditions(temperature: 9),
              ),
            ).copyWith(startTime: '2036-07-29T20:00:00Z'),
          ],
        ),
        ride: fixtureRide(
          dateTime: '2036-07-29T19:30:00Z',
          groups: <RideGroupDto>[
            fixtureGroup(id: 'g1', startAt: '2036-07-29T20:00:00Z'),
            fixtureGroup(id: 'g2', name: 'Cool', sortOrder: 1),
          ],
        ),
      );

      expect(
        find.descendant(
          of: find.byKey(keys.rideGroup.departureWeatherTitle),
          matching: find.text('Météo au départ de 22:00'),
        ),
        findsOneWidget,
      );
      expect(find.textContaining('de la sortie'), findsNothing);
      expect(find.text('9 °C'), findsOneWidget);
    });

    testWidgets('BRAND-8 : un groupe à heure propre — le titre du départ dit '
        'qu\'il s\'agit de l\'heure de la sortie, celle de la prévision', (
      WidgetTester tester,
    ) async {
      AppFormatters.setDisplayTimezone('Europe/Paris');
      addTearDown(() => AppFormatters.setDisplayTimezone(null));
      await open(
        tester,
        weather(),
        ride: fixtureRide(
          dateTime: '2036-07-29T19:30:00Z',
          groups: <RideGroupDto>[
            fixtureGroup(id: 'g1', startAt: '2036-07-29T20:00:00Z'),
            fixtureGroup(
              id: 'g2',
              name: 'Cool',
              sortOrder: 1,
              startAt: '2036-07-29T19:30:00Z',
            ),
          ],
        ),
      );

      final Finder title = find.byKey(keys.rideGroup.departureWeatherTitle);
      expect(
        find.descendant(
          of: title,
          matching: find.text('Météo au départ de la sortie, 21:30'),
        ),
        findsOneWidget,
      );
      expect(find.textContaining('Météo au départ de 22:00'), findsNothing);
    });

    testWidgets('BRAND-8 : un groupe qui part avec la sortie garde « Météo au '
        'départ de 21:30 »', (WidgetTester tester) async {
      AppFormatters.setDisplayTimezone('Europe/Paris');
      addTearDown(() => AppFormatters.setDisplayTimezone(null));
      await open(
        tester,
        weather(),
        ride: fixtureRide(
          dateTime: '2036-07-29T19:30:00Z',
          groups: <RideGroupDto>[
            fixtureGroup(id: 'g1', startAt: '2036-07-29T19:30:00Z'),
            fixtureGroup(
              id: 'g2',
              name: 'Cool',
              sortOrder: 1,
              startAt: '2036-07-29T19:30:00Z',
            ),
          ],
        ),
      );

      expect(
        find.descendant(
          of: find.byKey(keys.rideGroup.departureWeatherTitle),
          matching: find.text('Météo au départ de 21:30'),
        ),
        findsOneWidget,
      );
    });

    testWidgets('une pastille change de groupe, et le partage avec le détail', (
      WidgetTester tester,
    ) async {
      await open(tester, weather());

      // La page pose son groupe dans la sélection partagée.
      expect(container.read(selectedRideGroupProvider(key)), 'g1');
      expect(find.textContaining('Pluie probable'), findsOneWidget);
      expect(find.textContaining('vitesse par défaut'), findsNothing);

      await tapChip(tester, keys.rideGroup.groupChip('g2'));
      await tester.pump();
      await tester.pump();

      expect(container.read(selectedRideGroupProvider(key)), 'g2');
      expect(
        tester
            .widget<PdlChip>(find.byKey(keys.rideGroup.groupChip('g2')))
            .selected,
        isTrue,
      );
      expect(find.textContaining('Pluie probable'), findsNothing);
      expect(find.textContaining('vitesse par défaut'), findsOneWidget);
      await expandWeather(tester);
      expect(find.text('TRAVERS'), findsOneWidget);
    });

    testWidgets('STALE se signale par un bandeau', (WidgetTester tester) async {
      await open(tester, weather(status: 'STALE'));

      expect(
        find.textContaining('Prévision ancienne', findRichText: true),
        findsOneWidget,
      );
    });

    testWidgets('un leg sans parcours dit qu\'il n\'y a que le départ', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        weather(
          legs: <WeatherLegDto>[
            WeatherLegDto(
              status: 'NO_LOCATION',
              groupId: 'g1',
              startTime: '2099-07-29T19:30:00Z',
              averageSpeed: 25,
              speedIsDefault: true,
              distance: 0,
              arrivalTime: '2099-07-29T19:30:00Z',
              checkpoints: const <WeatherCheckpointDto>[],
              segments: const <WindSegmentDto>[],
              windExposure: const WindExposureDto(head: 0, cross: 0, tail: 0),
            ),
          ],
        ),
      );

      expect(
        find.textContaining('n\'a pas de parcours', findRichText: true),
        findsOneWidget,
      );
      expect(tester.takeException(), isNull);
    });

    for (final String legStatus in <String>[
      'UNAVAILABLE',
      'NOT_YET_AVAILABLE',
      'SOMETHING_NEW',
    ]) {
      testWidgets('un leg $legStatus : un bandeau, pas de frise', (
        WidgetTester tester,
      ) async {
        await open(
          tester,
          weather(legs: <WeatherLegDto>[fixtureLeg(status: legStatus)]),
        );

        expect(find.byKey(keys.ride.weatherLegUnavailable), findsOneWidget);
        expect(find.byKey(keys.ride.weatherCheckpoint(0)), findsNothing);
        expect(find.textContaining('Météo au départ de '), findsOneWidget);
        expect(tester.takeException(), isNull);
      });
    }

    testWidgets('le leg d\'un autre groupe n\'est jamais prêté à celui-ci', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        weather(legs: <WeatherLegDto>[fixtureLeg(groupId: 'g2')]),
      );

      expect(find.textContaining('Météo au départ de '), findsOneWidget);
      expect(find.byKey(keys.ride.weatherCheckpoint(0)), findsNothing);
      expect(tester.takeException(), isNull);
    });

    testWidgets('en impérial, des °F et des mph', (WidgetTester tester) async {
      await open(tester, weather(), units: UnitSystem.imperial);

      expect(find.text('58 °F'), findsWidgets);
      expect(find.textContaining('mph'), findsWidgets);
      expect(find.textContaining('°C'), findsNothing);
    });

    testWidgets('une prévision perdue ramène le mode « Météo » sur la pente', (
      WidgetTester tester,
    ) async {
      await open(tester, weather());
      container.read(rideMapColorModeProvider(key).notifier).state =
          RouteColorBy.wind;

      repository.weather = fixtureWeather(status: 'UNAVAILABLE');
      container.invalidate(rideWeatherProvider(key));
      for (int i = 0; i < 6; i++) {
        await tester.pump(const Duration(milliseconds: 10));
      }
      expect(container.read(rideMapColorModeProvider(key)), RouteColorBy.grade);

      // Revenue, la prévision ne rallume pas le mode toute seule.
      repository.weather = weather();
      container.invalidate(rideWeatherProvider(key));
      for (int i = 0; i < 6; i++) {
        await tester.pump(const Duration(milliseconds: 10));
      }
      expect(container.read(rideMapColorModeProvider(key)), RouteColorBy.grade);
    });

    testWidgets('UNAVAILABLE : un état d\'erreur et « Réessayer »', (
      WidgetTester tester,
    ) async {
      await open(tester, fixtureWeather(status: 'UNAVAILABLE'));

      expect(find.byKey(keys.ride.weatherUnavailable), findsOneWidget);
      expect(find.byKey(keys.ride.weatherRetryButton), findsOneWidget);
    });

    // `NO_LOCATION` ici pour un membre qui n'organise pas.
    // La seule règle de fin : la réponse du serveur (ledger `API-183`).
    testWidgets('OUT_OF_RANGE : plus de section Météo du tout', (
      WidgetTester tester,
    ) async {
      await open(tester, fixtureWeather());

      expect(find.byKey(keys.rideGroup.weatherSection), findsNothing);
      expect(find.byKey(keys.rideGroup.participantsSection), findsOneWidget);
      expect(repository.weatherCalls, greaterThan(0));
      expect(tester.takeException(), isNull);
    });

    for (final String status in <String>['NO_LOCATION', 'SOMETHING_NEW']) {
      testWidgets('$status : le titre « Météo » reste, avec une ligne '
          'd\'explication', (WidgetTester tester) async {
        await open(tester, fixtureWeather(status: status));

        expect(find.byKey(keys.ride.weatherSection), findsOneWidget);
        expect(
          find.descendant(
            of: find.byKey(keys.rideGroup.weatherSection),
            matching: find.text(
              'Aucune prévision n\'est à afficher pour cette sortie.',
            ),
          ),
          findsOneWidget,
        );
        expect(find.byKey(keys.ride.weatherNoLocation), findsNothing);
        expect(find.byKey(keys.rideGroup.departureWeatherTitle), findsNothing);
        expect(find.byKey(keys.rideGroup.participantsSection), findsOneWidget);
        expect(tester.takeException(), isNull);
      });
    }

    // Aucune règle de date dans l'app : passé son arrivée estimée, un groupe
    // que le serveur prévoit encore garde sa météo (ledger `API-183`).
    testWidgets('un groupe arrivé que le serveur prévoit encore la garde', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        weather(),
        ride: fixtureRide(
          dateTime: '2020-07-29T17:30:00Z',
          groups: <RideGroupDto>[
            fixtureGroup(
              id: 'g1',
              name: 'Rapide',
              startAt: '2020-07-29T17:30:00Z',
            ),
            fixtureGroup(
              id: 'g2',
              name: 'Cool',
              sortOrder: 1,
              startAt: '2020-07-29T17:30:00Z',
            ),
          ],
        ),
      );

      expect(find.byKey(keys.rideGroup.weatherSection), findsOneWidget);
      expect(repository.weatherCalls, greaterThan(0));
    });

    testWidgets('NOT_YET_AVAILABLE donne la date d\'ouverture', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        fixtureWeather(
          status: 'NOT_YET_AVAILABLE',
          availableFrom: '2099-07-22T19:30:00Z',
        ),
      );

      expect(find.byKey(keys.ride.weatherNotYetAvailable), findsOneWidget);
    });
  });

  // ─────────────────────────────────────────────────── section « Parcours »

  group('section « Parcours »', () {
    setUp(() => RideGroupsMap.debugSkipNativeMap = true);
    tearDown(() => RideGroupsMap.debugSkipNativeMap = false);

    testWidgets('le titre, une seule carte, « Profil » et sa source, '
        '« Détails »', (WidgetTester tester) async {
      await open(tester, weather(), ride: routed, overrides: mapOverrides());

      final Finder section = find.byKey(keys.rideGroup.routeSection);
      expect(
        find.descendant(of: section, matching: find.text('Parcours')),
        findsOneWidget,
      );
      expect(find.byType(RideGroupsMap), findsOneWidget);
      expect(
        tester.widget<RideGroupsMap>(find.byType(RideGroupsMap)).focusGroup?.id,
        'g1',
      );
      expect(find.text('Profil'), findsOneWidget);
      expect(find.byKey(keys.rideRoute.details), findsOneWidget);
      // La source des altitudes, derrière ⓘ, plus sous le profil.
      expect(
        find.text(
          'Données : IGN LiDAR HD, Mapterhorn et ses sources, © OpenStreetMap',
        ),
        findsNothing,
      );
      await tester.tap(find.byKey(keys.rideRoute.profileSource));
      await settle(tester);
      expect(find.byKey(keys.rideRoute.profileSourceSheet), findsOneWidget);
      expect(
        find.text(
          'Données : IGN LiDAR HD, Mapterhorn et ses sources, © OpenStreetMap',
        ),
        findsOneWidget,
      );
    });

    testWidgets('« Points du parcours », replié', (WidgetTester tester) async {
      await open(
        tester,
        weather(),
        ride: routed,
        overrides: mapOverrides(
          geometry: route(
            waypoints: <WaypointDto>[
              fixtureWaypoint(),
              fixtureWaypoint(id: 'w2', name: 'Col du Roc', type: 'SUMMIT'),
            ],
          ),
        ),
      );

      final Finder waypoints = find.byKey(keys.rideRoute.waypoints);
      expect(waypoints, findsOneWidget);
      expect(
        find.descendant(of: waypoints, matching: find.text('2 points')),
        findsOneWidget,
      );
      // Replié : les lignes ne sont pas construites.
      expect(find.text('Café du Port'), findsNothing);

      await tester.tap(find.text('Points du parcours'));
      await tester.pump();
      expect(find.text('Café du Port'), findsOneWidget);
    });

    testWidgets('un groupe sans parcours : ni section ni carte, la frise ne '
        'se touche pas', (WidgetTester tester) async {
      await open(tester, weather(), overrides: mapOverrides());

      expect(find.byKey(keys.rideGroup.routeSection), findsNothing);
      expect(find.byType(RideGroupsMap), findsNothing);
      await expandWeather(tester);
      expect(find.byKey(keys.ride.weatherCheckpoint(1)), findsOneWidget);
    });

    testWidgets('sans prévision chargée (leg nul) : pas de Météo', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        fixtureWeather(),
        ride: routed,
        overrides: mapOverrides(loading: true),
      );

      expect(find.byType(RideGroupsMap), findsOneWidget);
      expect(find.byKey(keys.routeDetail.colorByMode('wind')), findsNothing);
    });

    testWidgets('NOT_YET_AVAILABLE : pas de Météo', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        weather(
          status: 'NOT_YET_AVAILABLE',
          legs: <WeatherLegDto>[fixtureLeg(status: 'NOT_YET_AVAILABLE')],
        ),
        ride: routed,
        overrides: mapOverrides(loading: true),
      );

      expect(find.byType(RideGroupsMap), findsOneWidget);
      expect(find.byKey(keys.routeDetail.colorByMode('wind')), findsNothing);
    });

    for (final String status in <String>['OK', 'STALE']) {
      testWidgets(
        '$status : l\'interrupteur, sur la pente par défaut ; Météo au toucher',
        (WidgetTester tester) async {
          await open(
            tester,
            weather(
              status: status,
              legs: <WeatherLegDto>[fixtureLeg(status: status)],
            ),
            ride: routed,
            overrides: mapOverrides(loading: true),
          );

          final Finder toggle = find.byKey(keys.rideGroup.mapColorBy);
          expect(toggle, findsOneWidget);
          expect(
            tester.widget<RideMapColorSwitch>(toggle).value,
            RouteColorBy.grade,
          );

          final Finder wind = find.byKey(keys.routeDetail.colorByMode('wind'));
          await tester.ensureVisible(wind);
          await tester.tap(wind);
          await tester.pump();

          expect(
            container.read(rideMapColorModeProvider(key)),
            RouteColorBy.wind,
          );
          expect(
            tester.widget<RideMapColorSwitch>(toggle).value,
            RouteColorBy.wind,
          );
        },
      );
    }

    testWidgets('Difficulté : un segment « Difficulté » à côté de Météo, '
        'choisi au toucher (ledger `WEB-247`)', (WidgetTester tester) async {
      await open(
        tester,
        weather(legs: <WeatherLegDto>[fixtureWindLeg()]),
        ride: routed,
        overrides: mapOverrides(loading: true),
      );

      final Finder toggle = find.byKey(keys.rideGroup.mapColorBy);
      expect(tester.widget<RideMapColorSwitch>(toggle).modes, <RouteColorBy>[
        RouteColorBy.grade,
        RouteColorBy.wind,
        RouteColorBy.difficulty,
      ]);
      final Finder segment = find.byKey(
        keys.routeDetail.colorByMode('difficulty'),
      );
      expect(
        find.descendant(of: segment, matching: find.text('Difficulté')),
        findsOneWidget,
      );
      await tester.ensureVisible(segment);
      await tester.tap(segment);
      await tester.pump();

      expect(
        container.read(rideMapColorModeProvider(key)),
        RouteColorBy.difficulty,
      );
      expect(
        tester.widget<RideMapColorSwitch>(toggle).value,
        RouteColorBy.difficulty,
      );
    });

    testWidgets('une prévision perdue ramène aussi « Difficulté » sur la '
        'pente', (WidgetTester tester) async {
      await open(tester, weather());
      container.read(rideMapColorModeProvider(key).notifier).state =
          RouteColorBy.difficulty;

      repository.weather = fixtureWeather(status: 'UNAVAILABLE');
      container.invalidate(rideWeatherProvider(key));
      for (int i = 0; i < 6; i++) {
        await tester.pump(const Duration(milliseconds: 10));
      }
      expect(container.read(rideMapColorModeProvider(key)), RouteColorBy.grade);
    });

    testWidgets('toucher un point de la frise pose le réticule sur la carte, '
        'à sa distance chaînée ; le retoucher l\'ôte', (
      WidgetTester tester,
    ) async {
      await open(tester, weather(), ride: routed, overrides: mapOverrides());
      expect(probe(tester).cursor, isNull);
      await expandWeather(tester);

      // 15 km chaînés : le 5ᵉ kilomètre de la seconde trace, saut ignoré.
      final Finder enRoute = find.byKey(keys.ride.weatherCheckpoint(1));
      await tester.ensureVisible(enRoute);
      await tester.tap(enRoute);
      await tester.pump();
      expect(
        tester.widget<RideGroupsMap>(find.byType(RideGroupsMap)).cursorDistance,
        15000,
      );
      expect(probe(tester).cursor!.lon, 5.1);
      expect(probe(tester).cursor!.lat, closeTo(45 + 15 * 0.009, 1e-9));
      expect(
        tester.getSemantics(enRoute),
        isSemantics(isButton: true, isSelected: true, hasTapAction: true),
      );

      final Finder finish = find.byKey(keys.ride.weatherCheckpoint(2));
      await tester.tap(finish);
      await tester.pump();
      expect(probe(tester).cursor!.lat, closeTo(45 + 30 * 0.009, 1e-9));

      await tester.tap(finish);
      await tester.pump();
      expect(probe(tester).cursor, isNull);
      // Le réticule ne touche pas au choix de la personne sous la carte.
      expect(container.read(rideMapColorModeProvider(key)), RouteColorBy.grade);
    });

    testWidgets('toucher un point de la frise remonte la page jusqu\'à la '
        'carte, sous les pastilles ; le retoucher ne défile pas', (
      WidgetTester tester,
    ) async {
      // Une page de téléphone : la frise est loin sous la carte.
      await open(
        tester,
        weather(),
        ride: routed,
        overrides: mapOverrides(),
        height: 800,
      );
      await expandWeather(tester);
      final Finder point = find.byKey(
        keys.ride.weatherCheckpoint(1),
        skipOffstage: false,
      );
      await tester.ensureVisible(point);
      await tester.pump();
      final Finder map = find.byType(RideGroupsMap, skipOffstage: false);
      expect(tester.getTopLeft(map).dy, lessThan(0));

      await tester.tap(point);
      for (int i = 0; i < 6; i++) {
        await tester.pump(const Duration(milliseconds: 100));
      }
      expect(probe(tester).cursor, isNotNull);
      final double chipsBottom = tester
          .getBottomLeft(find.byKey(keys.rideGroup.groupChip('g1')))
          .dy;
      final double top = tester.getTopLeft(map).dy;
      expect(top, greaterThanOrEqualTo(chipsBottom - 1));
      expect(top, lessThan(800));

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
      expect(tester.widget<RideGroupsMap>(map).cursorDistance, isNull);
      expect(position.pixels, offset);
    });

    testWidgets(
      '« Réduire les animations » : la page saute jusqu\'à la carte',
      (WidgetTester tester) async {
        await open(
          tester,
          weather(),
          ride: routed,
          overrides: mapOverrides(),
          height: 800,
        );
        await expandWeather(tester);
        tester.platformDispatcher.accessibilityFeaturesTestValue =
            const FakeAccessibilityFeatures(disableAnimations: true);
        addTearDown(
          tester.platformDispatcher.clearAccessibilityFeaturesTestValue,
        );
        await tester.pump();
        final Finder point = find.byKey(
          keys.ride.weatherCheckpoint(1),
          skipOffstage: false,
        );
        await tester.ensureVisible(point);
        await tester.pump();

        await tester.tap(point);
        await tester.pump();
        await tester.pump();
        final double top = tester
            .getTopLeft(find.byType(RideGroupsMap, skipOffstage: false))
            .dy;
        expect(top, greaterThanOrEqualTo(0));
        expect(top, lessThan(800));
      },
    );

    testWidgets('changer de groupe ôte le réticule', (
      WidgetTester tester,
    ) async {
      await open(tester, weather(), ride: routed, overrides: mapOverrides());
      await expandWeather(tester);
      await tester.tap(find.byKey(keys.ride.weatherCheckpoint(1)));
      await tester.pump();
      expect(probe(tester).cursor, isNotNull);

      await tapChip(tester, keys.rideGroup.groupChip('g2'));
      await tester.pump();
      // La rangée amène la pastille du groupe affiché à l'écran (MOB-175) :
      // celle du premier a pu en sortir.
      await tester.ensureVisible(find.byKey(keys.rideGroup.groupChip('g1')));
      await tester.pump();
      await tapChip(tester, keys.rideGroup.groupChip('g1'));
      await tester.pump();
      expect(probe(tester).cursor, isNull);
      await settle(tester);
    });
  });

  // ───────────────────────────────────────────────────────── `?tab=weather`

  group('?tab=', () {
    testWidgets('?tab=weather : la page défile jusqu\'à sa section Météo', (
      WidgetTester tester,
    ) async {
      await open(tester, weather(), height: 800, scrollToWeather: true);
      await settle(tester);

      final ScrollableState scroll = tester.state<ScrollableState>(
        find.byWidgetPredicate(
          (Widget w) =>
              w is Scrollable && w.axisDirection == AxisDirection.down,
        ),
      );
      expect(scroll.position.pixels, greaterThan(0));
      final double top = tester
          .getTopLeft(find.byKey(keys.rideGroup.weatherSection))
          .dy;
      // Calée sous les pastilles épinglées, dans l'écran.
      expect(
        top,
        greaterThanOrEqualTo(
          tester.getBottomLeft(find.byKey(keys.rideGroup.groupChip('g1'))).dy -
              1,
        ),
      );
      expect(top, lessThan(800));
      expect(tester.takeException(), isNull);
    });

    testWidgets('sans ?tab= : la page s\'ouvre en haut', (
      WidgetTester tester,
    ) async {
      await open(tester, weather(), height: 800);
      await settle(tester);

      final ScrollableState scroll = tester.state<ScrollableState>(
        find.byWidgetPredicate(
          (Widget w) =>
              w is Scrollable && w.axisDirection == AxisDirection.down,
        ),
      );
      expect(scroll.position.pixels, 0);
      expect(find.byKey(keys.rideGroup.departureBlock), findsOneWidget);
    });
  });

  testWidgets('un groupe disparu : « Tous » sous un bandeau, jamais une page '
      'vide', (WidgetTester tester) async {
    await open(tester, weather(), groupId: 'gone');

    expect(find.byKey(keys.rideGroup.notFound), findsOneWidget);
    expect(
      find.textContaining('Ce groupe n\'existe plus', findRichText: true),
      findsOneWidget,
    );
    expect(
      tester.widget<PdlChip>(find.byKey(keys.rideGroup.allChip)).selected,
      isTrue,
    );
    expect(find.byKey(keys.ride.departureBlock), findsOneWidget);
    // Un premier choix ôte le bandeau.
    await tapChip(tester, keys.rideGroup.groupChip('g2'));
    await settle(tester);
    expect(find.byKey(keys.rideGroup.notFound), findsNothing);
    expect(tester.takeException(), isNull);
  });

  // ─────────────────── par le routeur : `?tab=`, `?vue=`, sortie solo

  group('par le routeur', () {
    final RideDto solo = fixtureRide(
      groups: <RideGroupDto>[fixtureGroup(id: 'g1', name: 'Rapide')],
    );
    const Key home = Key('home');

    late GoRouter router;

    Future<void> mount(
      WidgetTester tester,
      RideDto ride, {
      String initialLocation = '/',
      bool nested = false,
    }) async {
      repository = _Repository(
        ride,
        weather(),
        permissions: permissionsFor(member: true),
      );
      participants = _Participants();
      container = ProviderContainer(
        retry: (int _, Object _) => null,
        overrides: [
          sharedPreferencesProvider.overrideWithValue(prefs),
          rideRepositoryProvider.overrideWithValue(repository),
          participantRepositoryProvider.overrideWithValue(participants),
          teamRepositoryProvider.overrideWithValue(_Teams(member: true)),
          commentRepositoryProvider.overrideWithValue(_Comments()),
          rideRouteGeometriesProvider.overrideWith(
            (Ref ref, RideKey k) => RideRouteGeometriesController(ref, k),
          ),
        ],
      );
      addTearDown(container.dispose);
      // Comme `router.dart` : le lien d'un groupe construit la page de la
      // sortie, ouverte sur lui ; `?tab=weather` seul compte.
      GoRoute groupRoute(String path) => GoRoute(
        path: path,
        builder: (BuildContext _, GoRouterState state) => RideDetailPage(
          teamSlug: state.pathParameters['teamSlug']!,
          rideSlug: state.pathParameters['rideSlug']!,
          groupId: state.pathParameters['groupId']!,
          scrollToWeather:
              state.uri.queryParameters['tab'] == kRideGroupWeatherTab,
        ),
      );
      router = GoRouter(
        initialLocation: initialLocation,
        routes: <RouteBase>[
          GoRoute(
            path: '/',
            builder: (BuildContext _, GoRouterState _) =>
                const Scaffold(body: Text('Accueil', key: home)),
          ),
          for (final MapEntry<String, String> ridePath in PathVariants.ride(
            ':teamSlug',
            ':rideSlug',
          ).entries)
            GoRoute(
              path: ridePath.value,
              builder: (BuildContext _, GoRouterState state) => RideDetailPage(
                teamSlug: state.pathParameters['teamSlug']!,
                rideSlug: state.pathParameters['rideSlug']!,
                showAll: state.uri.queryParameters['vue'] == kRideAllGroupsView,
              ),
              // Comme `router.dart` : le lien d'un groupe est une route fille
              // de la sortie, qu'un lien profond reconstruit dessous.
              routes: <RouteBase>[
                if (nested)
                  groupRoute(
                    PathVariants.rideGroup(
                      ':teamSlug',
                      ':rideSlug',
                      ':groupId',
                    )[ridePath.key]!.substring(ridePath.value.length + 1),
                  ),
              ],
            ),
          if (!nested)
            for (final String path in PathVariants.rideGroup(
              ':teamSlug',
              ':rideSlug',
              ':groupId',
            ).values)
              groupRoute(path),
        ],
      );
      addTearDown(router.dispose);
      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: MaterialApp.router(
            theme: PedalonsTheme.build(Brightness.light),
            routerConfig: router,
          ),
        ),
      );
      await settle(tester);
    }

    final String ridePath = Paths.ride(key.teamSlug, key.rideSlug);
    String groupPath(String id) =>
        Paths.rideGroup(key.teamSlug, key.rideSlug, id);

    bool chipSelected(WidgetTester tester, Key chip) =>
        tester.widget<PdlChip>(find.byKey(chip)).selected;

    testWidgets('?tab=weather demande le défilement ; ?tab=participants est '
        'ignoré', (WidgetTester tester) async {
      await mount(tester, twoGroups);

      unawaited(router.push('${groupPath('g1')}?tab=weather'));
      await settle(tester);
      expect(
        tester
            .widget<RideDetailPage>(find.byType(RideDetailPage))
            .scrollToWeather,
        isTrue,
      );

      router.pop();
      await settle(tester);
      unawaited(router.push('${groupPath('g1')}?tab=participants'));
      await settle(tester);
      expect(
        tester
            .widget<RideDetailPage>(find.byType(RideDetailPage))
            .scrollToWeather,
        isFalse,
      );
      expect(find.byType(ParticipantsSheet), findsNothing);
      expect(tester.takeException(), isNull);
    });

    testWidgets('le lien d\'un groupe ouvre la sortie sur lui, la sortie '
        'reconstruite dessous ; le retour y ramène', (
      WidgetTester tester,
    ) async {
      await mount(
        tester,
        twoGroups,
        initialLocation: groupPath('g2'),
        nested: true,
      );

      expect(chipSelected(tester, keys.rideGroup.groupChip('g2')), isTrue);
      expect(find.byKey(keys.rideGroup.departureBlock), findsOneWidget);
      expect(router.canPop(), isTrue);

      router.pop();
      await settle(tester);
      expect(router.routerDelegate.currentConfiguration.uri.path, ridePath);
      // La sortie dessous, à personne inscrite nulle part : « Tous ».
      expect(chipSelected(tester, keys.rideGroup.allChip), isTrue);
      expect(tester.takeException(), isNull);
    });

    testWidgets('?vue=tous : « Tous » même inscrite', (
      WidgetTester tester,
    ) async {
      await mount(
        tester,
        fixtureRide(
          registered: true,
          registeredGroupId: 'g2',
          groups: <RideGroupDto>[
            fixtureGroup(id: 'g1', name: 'Rapide'),
            fixtureGroup(
              id: 'g2',
              name: 'Cool',
              sortOrder: 1,
              registered: true,
            ),
          ],
        ),
        initialLocation: '$ridePath?vue=tous',
      );

      expect(chipSelected(tester, keys.rideGroup.allChip), isTrue);
      expect(find.byKey(keys.ride.departureBlock), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('sortie solo, lien d\'un groupe : le détail de la sortie, sans '
        'barre', (WidgetTester tester) async {
      await mount(tester, solo);
      unawaited(router.push('${groupPath('g1')}?tab=weather'));
      await settle(tester);

      expect(find.byType(RideDetailPage), findsOneWidget);
      expect(find.byKey(keys.rideGroup.bar), findsNothing);
      // `?tab=weather` : le détail défile jusqu'à sa météo.
      expect(find.byKey(keys.ride.weatherBlock), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('un groupe disparu d\'une sortie solo : le détail, sans '
        'bandeau', (WidgetTester tester) async {
      await mount(tester, solo, initialLocation: groupPath('gone'));

      expect(find.byKey(keys.rideGroup.notFound), findsNothing);
      expect(find.byType(RideDetailPage), findsOneWidget);
    });

    testWidgets('une sortie sans groupe : le détail', (
      WidgetTester tester,
    ) async {
      await mount(
        tester,
        fixtureRide(groups: const <RideGroupDto>[]),
        initialLocation: groupPath('g1'),
      );

      expect(find.byType(RideDetailPage), findsOneWidget);
      expect(find.byKey(keys.rideGroup.bar), findsNothing);
    });

    testWidgets('deux groupes et un id inconnu : « Tous » et le bandeau', (
      WidgetTester tester,
    ) async {
      await mount(tester, twoGroups, initialLocation: groupPath('gone'));

      expect(find.byKey(keys.rideGroup.notFound), findsOneWidget);
      expect(chipSelected(tester, keys.rideGroup.allChip), isTrue);
    });
  });
  // ───────────────────────────── « Cols et montées » (ledger `MOB-266`)

  group('cols et montées', () {
    setUp(() => RideGroupsMap.debugSkipNativeMap = true);
    tearDown(() => RideGroupsMap.debugSkipNativeMap = false);

    ClimbDto climbOf(int from, {String? name}) => ClimbDto(
      startDistance: from,
      endDistance: from + 1000,
      elevationGain: 80,
      averageGradient: 5,
      maxGradient: 8,
      parts: const <ClimbPartDto>[],
      name: name,
    );

    /// Un parcours de 30 km avec des montées nommées (ou non).
    RouteDetailDto climbRoute(String slug, List<ClimbDto> climbs) =>
        route().copyWith(
          slug: slug,
          id: 'r-$slug',
          name: 'Parcours $slug',
          tracks: <TrackDto>[
            TrackDto(
              line: GeoJsonLineString(
                type: GeoJsonLineStringTypeType.lineString,
                coordinates: <List<double>>[
                  for (int i = 0; i <= 30; i++)
                    <double>[5, 45 + i * 0.009, 300, i * 1000.0],
                ],
              ),
              climbs: climbs,
            ),
          ],
        );

    final Map<String, RouteDetailDto> routes = <String, RouteDetailDto>{
      'a': climbRoute('a', <ClimbDto>[
        climbOf(2000, name: 'Col commun'),
        climbOf(6000, name: 'Col Alpha'),
      ]),
      'b': climbRoute('b', <ClimbDto>[climbOf(3000, name: 'Col commun')]),
      'plat': climbRoute('plat', const <ClimbDto>[]),
    };

    List climbOverrides(Map<String, RouteDetailDto> geometries) => [
      // Le fond et le style de `mapOverrides`, sans son seul parcours.
      ...mapOverrides().take(2),
      rideRouteGeometryProvider.overrideWith(
        (Ref ref, RouteRef r) => geometries[r.routeSlug] == null
            ? const AsyncValue<RouteDetailDto>.loading()
            : AsyncValue<RouteDetailDto>.data(geometries[r.routeSlug]!),
      ),
    ];

    RideDto ride3({String? registeredGroupId}) => fixtureRide(
      registeredGroupId: registeredGroupId,
      groups: <RideGroupDto>[
        fixtureGroup(id: 'g1', name: 'Rapide', routeSlug: 'a'),
        fixtureGroup(id: 'g2', name: 'Cool', sortOrder: 1, routeSlug: 'a'),
        fixtureGroup(
          id: 'g3',
          name: 'Tranquille',
          sortOrder: 2,
          routeSlug: 'b',
        ),
        fixtureGroup(id: 'g4', name: 'Balade', sortOrder: 3),
      ],
    );

    Future<void> expandClimbs(WidgetTester tester) async {
      final Finder disclosure = find.byKey(keys.rideRoute.climbs);
      expect(disclosure, findsOneWidget);
      await tester.tap(
        find.descendant(of: disclosure, matching: find.text('Cols et montées')),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));
    }

    testWidgets('la vue d\'un groupe : liste repliée, une ligne ouvre la '
        'feuille de détail', (WidgetTester tester) async {
      await open(
        tester,
        weather(),
        ride: ride3(),
        groupId: 'g1',
        overrides: climbOverrides(routes),
      );

      final Finder disclosure = find.byKey(keys.rideRoute.climbs);
      expect(disclosure, findsOneWidget);
      expect(
        find.descendant(of: disclosure, matching: find.text('2 montées')),
        findsOneWidget,
      );
      // Repliée : les lignes ne sont pas construites.
      expect(find.byKey(keys.routeDetail.climbRow(1)), findsNothing);

      await expandClimbs(tester);
      expect(find.text('Col Alpha'), findsOneWidget);
      await tester.tap(find.byKey(keys.routeDetail.climbRow(2)));
      await settle(tester);
      expect(find.byKey(keys.routeDetail.climbDetailSheet), findsOneWidget);

      await tester.tap(find.byKey(keys.routeDetail.climbDetailBack));
      await settle(tester);
      expect(find.byKey(keys.routeDetail.climbDetailSheet), findsNothing);
    });

    testWidgets('un groupe sans parcours, ou un parcours sans montée : rien', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        weather(),
        ride: ride3(),
        groupId: 'g4',
        overrides: climbOverrides(routes),
      );
      expect(find.byKey(keys.rideRoute.climbs), findsNothing);
    });

    testWidgets('un parcours sans montée : pas de liste', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        weather(),
        ride: fixtureRide(
          groups: <RideGroupDto>[
            fixtureGroup(id: 'g1', name: 'Rapide', routeSlug: 'plat'),
            fixtureGroup(id: 'g2', name: 'Cool', sortOrder: 1),
          ],
        ),
        groupId: 'g1',
        overrides: climbOverrides(routes),
      );
      expect(find.byKey(keys.rideRoute.climbs), findsNothing);
    });

    testWidgets('?montee=N sur le lien d\'un groupe ouvre la feuille, une '
        'fois : changer de vue ne la rouvre pas', (WidgetTester tester) async {
      await open(
        tester,
        weather(),
        ride: ride3(),
        groupId: 'g1',
        initialClimb: 2,
        overrides: climbOverrides(routes),
      );
      await settle(tester);
      expect(find.byKey(keys.routeDetail.climbDetailSheet), findsOneWidget);

      await tester.tap(find.byKey(keys.routeDetail.climbDetailBack));
      await settle(tester);
      expect(find.byKey(keys.routeDetail.climbDetailSheet), findsNothing);

      await tapChip(tester, keys.rideGroup.groupChip('g3'));
      await settle(tester);
      expect(find.byKey(keys.routeDetail.climbDetailSheet), findsNothing);
      await tapChip(tester, keys.rideGroup.groupChip('g1'));
      await settle(tester);
      expect(find.byKey(keys.routeDetail.climbDetailSheet), findsNothing);
    });

    testWidgets('?montee=N hors de la liste : rien', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        weather(),
        ride: ride3(),
        groupId: 'g1',
        initialClimb: 9,
        overrides: climbOverrides(routes),
      );
      await settle(tester);
      expect(find.byKey(keys.routeDetail.climbDetailSheet), findsNothing);
    });

    testWidgets('?montee=N sur l\'adresse nue d\'une sortie à plusieurs '
        'groupes est ignoré', (WidgetTester tester) async {
      await open(
        tester,
        weather(),
        ride: ride3(),
        groupId: null,
        showAll: true,
        initialClimb: 1,
        overrides: climbOverrides(routes),
      );
      await settle(tester);
      expect(find.byKey(keys.routeDetail.climbDetailSheet), findsNothing);
    });

    testWidgets('sortie solo : la liste et ?montee=N', (
      WidgetTester tester,
    ) async {
      final RideDto solo = fixtureRide(
        groups: <RideGroupDto>[
          fixtureGroup(id: 'g1', name: 'Rapide', routeSlug: 'a'),
        ],
      );
      await open(
        tester,
        weather(legs: <WeatherLegDto>[]),
        ride: solo,
        groupId: null,
        initialClimb: 1,
        overrides: climbOverrides(routes),
      );
      await settle(tester);
      expect(find.byKey(keys.rideRoute.climbs), findsOneWidget);
      expect(find.byKey(keys.routeDetail.climbDetailSheet), findsOneWidget);
    });

    group('« Tous »', () {
      Future<void> openAll(
        WidgetTester tester, {
        RideDto? ride,
        Map<String, RouteDetailDto>? geometries,
      }) => open(
        tester,
        weather(),
        ride: ride ?? ride3(),
        groupId: null,
        showAll: true,
        overrides: climbOverrides(geometries ?? routes),
      );

      testWidgets('une section par parcours : groupes joints, col commun '
          'dans chaque, « Pas de parcours »', (WidgetTester tester) async {
        await openAll(tester);

        final Finder overview = find.byKey(keys.ride.climbsOverview);
        expect(overview, findsOneWidget);
        Finder inOverview(Finder f) =>
            find.descendant(of: overview, matching: f);
        expect(inOverview(find.text('Cols et montées')), findsOneWidget);

        // Deux groupes sur le même parcours : une seule colonne.
        expect(find.byKey(keys.ride.climbsColumn('a')), findsOneWidget);
        expect(inOverview(find.text('Rapide · Cool')), findsOneWidget);
        expect(find.byKey(keys.ride.climbsColumn('b')), findsOneWidget);
        // Le col commun apparaît dans chaque parcours : aucun rapprochement.
        expect(inOverview(find.text('Col commun')), findsNWidgets(2));
        expect(find.byKey(keys.ride.climbsRow('a', 2)), findsOneWidget);
        expect(find.byKey(keys.ride.climbsRow('b', 1)), findsOneWidget);
        // Un groupe sans parcours dit qu'il n'en a pas.
        expect(find.byKey(keys.ride.climbsColumn('g4')), findsOneWidget);
        expect(inOverview(find.text('Pas de parcours')), findsOneWidget);
        // Aucun nom de membre.
        expect(inOverview(find.textContaining('Membre')), findsNothing);
        // Avant la météo, après les groupes.
        expect(
          tester.getTopLeft(overview).dy,
          lessThan(tester.getTopLeft(find.byKey(keys.ride.weatherBlock)).dy),
        );
      });

      testWidgets('un parcours sans montée : « Aucune montée »', (
        WidgetTester tester,
      ) async {
        await openAll(
          tester,
          ride: fixtureRide(
            groups: <RideGroupDto>[
              fixtureGroup(id: 'g1', name: 'Rapide', routeSlug: 'a'),
              fixtureGroup(
                id: 'g2',
                name: 'Cool',
                sortOrder: 1,
                routeSlug: 'plat',
              ),
            ],
          ),
        );
        expect(
          find.descendant(
            of: find.byKey(keys.ride.climbsColumn('plat')),
            matching: find.text('Aucune montée'),
          ),
          findsOneWidget,
        );
      });

      testWidgets('aucune montée nulle part, ou géométries pas chargées : pas '
          'de section', (WidgetTester tester) async {
        await openAll(
          tester,
          geometries: <String, RouteDetailDto>{'a': routes['plat']!},
        );
        expect(find.byKey(keys.ride.climbsOverview), findsNothing);
      });

      testWidgets('un parcours encore en chargement n\'a pas de colonne, ni '
          '« Aucune montée »', (WidgetTester tester) async {
        await openAll(
          tester,
          geometries: <String, RouteDetailDto>{'a': routes['a']!},
        );
        expect(find.byKey(keys.ride.climbsColumn('a')), findsOneWidget);
        expect(find.byKey(keys.ride.climbsColumn('b')), findsNothing);
        expect(find.text('Aucune montée'), findsNothing);
      });

      testWidgets('texte agrandi : les sections empilées ne débordent pas', (
        WidgetTester tester,
      ) async {
        tester.platformDispatcher.textScaleFactorTestValue = 1.3;
        addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
        await openAll(tester);
        expect(find.byKey(keys.ride.climbsRow('a', 2)), findsOneWidget);
        expect(tester.takeException(), isNull);
      });

      testWidgets('toucher une montée ouvre le premier groupe du parcours et '
          'sa feuille', (WidgetTester tester) async {
        await openAll(tester);
        await tester.tap(find.byKey(keys.ride.climbsRow('b', 1)));
        await settle(tester);
        await settle(tester);

        expect(
          tester
              .widget<PdlChip>(find.byKey(keys.rideGroup.groupChip('g3')))
              .selected,
          isTrue,
        );
        expect(find.byKey(keys.routeDetail.climbDetailSheet), findsOneWidget);
      });

      testWidgets(
        'mon groupe, s\'il roule le parcours, plutôt que le premier',
        (WidgetTester tester) async {
          await openAll(tester, ride: ride3(registeredGroupId: 'g2'));
          await tester.tap(find.byKey(keys.ride.climbsRow('a', 1)));
          await settle(tester);
          await settle(tester);

          expect(
            tester
                .widget<PdlChip>(find.byKey(keys.rideGroup.groupChip('g2')))
                .selected,
            isTrue,
          );
          expect(find.byKey(keys.routeDetail.climbDetailSheet), findsOneWidget);
        },
      );
    });
  });
}

const WeatherRainAlertDto _rain70 = WeatherRainAlertDto(
  probability: 70,
  time: '2099-07-29T20:05:00Z',
  condition: 'RAIN',
  distance: 15000,
);
