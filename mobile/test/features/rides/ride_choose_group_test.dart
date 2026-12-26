import 'dart:async';

import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/config/config_provider.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/comments/data/comment_repository.dart';
import 'package:pedalons/features/rides/data/ride_repository.dart';
import 'package:pedalons/features/rides/presentation/pages/ride_detail_page.dart';
import 'package:pedalons/features/rides/presentation/widgets/choose_group_bar.dart';
import 'package:pedalons/features/rides/presentation/widgets/ride_departure_block.dart';
import 'package:pedalons/features/rides/presentation/widgets/ride_groups_map.dart';
import 'package:pedalons/features/rides/presentation/widgets/ride_groups_section.dart';
import 'package:pedalons/features/rides/providers/ride_detail_provider.dart';
import 'package:pedalons/features/rides/providers/ride_group_selection_provider.dart';
import 'package:pedalons/features/teams/data/team_repository.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../dev/support/gallery_fonts.dart';
import '../../support/content_permissions.dart';
import '../../support/localization.dart';
import 'ride_fixtures.dart';

/// « Choisir un groupe », collé en bas de « Tous » (ledger `MOB-309`) : quand
/// il se propose, où il mène, et quand il s'efface.
class _Repository implements RideRepository {
  _Repository(this.ride);

  RideDto ride;

  @override
  Future<RideDto> getRide(String teamSlug, String rideSlug) async => ride;

  @override
  Future<RideWeatherDto> getRideWeather(String t, String r) async =>
      fixtureWeather(status: 'OUT_OF_RANGE');

  @override
  Future<RideParticipationDto> joinGroup(String t, String r, String g) async {
    ride = ride.copyWith(
      registered: true,
      registeredGroupId: g,
      groups: <RideGroupDto>[
        for (final RideGroupDto group in ride.groups)
          group.id == g ? group.copyWith(registered: true) : group,
      ],
    );
    return const RideParticipationDto(id: 'p', userId: 'u');
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Comments implements CommentRepository {
  @override
  Future<CommentListResponse> list(
    CommentTarget target, {
    int page = 0,
    int size = 20,
    String? parentId,
    SortDirection? sort,
  }) async => CommentListResponse(
    // De quoi défiler bien au-delà des cartes.
    items: <CommentDto>[
      for (int i = 0; i < 12; i++)
        CommentDto(
          id: 'c$i',
          content: 'Commentaire $i',
          author: const PublicUserDto(id: 'u1', displayName: 'Membre'),
          createdAt: '2026-01-01T00:00:00Z',
          replies: const <CommentDto>[],
          replyCount: 0,
          deleted: false,
        ),
    ],
    total: 12,
    itemTotal: 12,
    page: page,
    size: size,
  );

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Teams implements TeamRepository {
  @override
  Future<List<TeamDetailDto>> getMyTeams() async => <TeamDetailDto>[];

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

final DateTime _now = DateTime.utc(2026, 1, 1);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(() async {
    await loadTestTranslations();
    // Les vraies polices : « libellé entier » ne se juge pas en Ahem.
    await loadGalleryFonts();
  });

  late SharedPreferences prefs;
  setUp(() async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    prefs = await SharedPreferences.getInstance();
    RideGroupsMap.debugSkipNativeMap = true;
  });
  tearDown(() => RideGroupsMap.debugSkipNativeMap = false);

  const RideKey key = RideKey(teamSlug: 'n-peloton', rideSlug: 'np-665');

  /// Une sortie dont la description pousse les cartes sous l'écran, membre.
  RideDto rideOf({
    List<RideGroupDto>? groups,
    String status = 'PUBLISHED',
    String dateTime = '2099-07-29T19:30:00Z',
    String? registeredGroupId,
    bool member = true,
    bool deleted = false,
    int paragraphs = 30,
  }) =>
      fixtureRide(
        status: status,
        dateTime: dateTime,
        registered: registeredGroupId != null,
        registeredGroupId: registeredGroupId,
        groups:
            groups ??
            <RideGroupDto>[
              fixtureGroup(id: 'g1', name: 'Rapide', startAt: dateTime),
              fixtureGroup(
                id: 'g2',
                name: 'Cool',
                sortOrder: 1,
                startAt: dateTime,
              ),
            ],
      ).copyWith(
        permissions: permissionsFor(member: member),
        commentCount: member ? 12 : null,
        deleted: deleted,
        media: MediaDto(
          markdown: List<String>.generate(
            paragraphs,
            (int i) => 'Paragraphe $i de la description.',
          ).join('\n\n'),
          assets: const AssetsDto(
            images: <AssetDto>[],
            attachments: <AssetDto>[],
          ),
        ),
      );

  late ProviderContainer container;
  late _Repository repository;

  Future<void> settle(WidgetTester tester) async {
    for (int i = 0; i < 16; i++) {
      await tester.pump(const Duration(milliseconds: 50));
    }
  }

  Future<void> open(
    WidgetTester tester, {
    RideDto? ride,
    String? groupId,
    bool showAll = false,
    Size size = const Size(390, 844),
    double bottomInset = 0,
    Brightness brightness = Brightness.light,
    List overrides = const [],
    bool settled = true,
  }) async {
    tester.view.physicalSize = size * 3;
    tester.view.devicePixelRatio = 3;
    tester.view.padding = FakeViewPadding(bottom: bottomInset * 3);
    tester.view.viewPadding = FakeViewPadding(bottom: bottomInset * 3);
    addTearDown(tester.view.reset);

    repository = _Repository(ride ?? rideOf());
    container = ProviderContainer(
      retry: (int _, Object _) => null,
      overrides: [
        sharedPreferencesProvider.overrideWithValue(prefs),
        unitSystemProvider.overrideWithValue(UnitSystem.metric),
        rideRepositoryProvider.overrideWithValue(repository),
        teamRepositoryProvider.overrideWithValue(_Teams()),
        commentRepositoryProvider.overrideWithValue(_Comments()),
        rideRouteGeometriesProvider.overrideWith(
          (Ref ref, RideKey k) => RideRouteGeometriesController(ref, k),
        ),
        appConfigProvider.overrideWith(
          (Ref ref) => Completer<ConfigDto>().future,
        ),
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
        ...overrides,
      ],
    );
    addTearDown(container.dispose);

    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: MaterialApp(
          theme: PedalonsTheme.build(brightness),
          home: RideDetailPage(
            teamSlug: key.teamSlug,
            rideSlug: key.rideSlug,
            groupId: groupId,
            showAll: showAll,
            now: _now,
          ),
        ),
      ),
    );
    if (settled) await settle(tester);
  }

  /// Un parcours de 30 km.
  RouteDetailDto route() => RouteDetailDto(
    permissions: kNoPermissions,
    elevationState: 'HD',
    tags: const [],
    id: 'r-court',
    slug: 'court',
    team: rideOf().team,
    name: 'Court',
    media: rideOf().media,
    distance: 30000,
    elevationGain: 0,
    elevationLoss: 0,
    surfaceType: 'ROAD',
    visibility: 'PUBLIC',
    createdBy: const PublicUserDto(id: 'u9', displayName: 'Créatrice'),
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    tracks: <TrackDto>[
      TrackDto(
        line: GeoJsonLineString(
          type: GeoJsonLineStringTypeType.lineString,
          coordinates: <List<double>>[
            for (int i = 0; i <= 30; i++)
              <double>[5, 45 + i * 0.009, 300.0 + i * 5, i * 1000.0],
          ],
        ),
        climbs: const <ClimbDto>[],
      ),
    ],
    waypoints: const <WaypointDto>[],
    deleted: false,
  );

  Finder button() => find.byKey(keys.ride.chooseGroup);

  /// Le bouton est là **et** se touche.
  bool offered() => button().hitTestable().evaluate().isNotEmpty;

  ScrollPosition position(WidgetTester tester) =>
      tester.state<ScrollableState>(find.byType(Scrollable).first).position;

  Future<void> scrollTo(WidgetTester tester, double offset) async {
    position(tester).jumpTo(offset);
    await settle(tester);
  }

  Finder join(String id) =>
      find.byKey(keys.ride.groupJoinButton(id), skipOffstage: false);

  group('quand il se propose', () {
    final Map<String, (RideDto Function(), bool)> cases =
        <String, (RideDto Function(), bool)>{
          'membre sans inscription, un groupe ouvert': (() => rideOf(), true),
          'un groupe complet, un autre ouvert': (
            () => rideOf(
              groups: <RideGroupDto>[
                fixtureGroup(id: 'g1', full: true),
                fixtureGroup(id: 'g2', sortOrder: 1),
              ],
            ),
            true,
          ),
          'un groupe parti, un autre ouvert': (
            () => rideOf(
              groups: <RideGroupDto>[
                fixtureGroup(id: 'g1', startAt: '2025-12-31T06:00:00Z'),
                fixtureGroup(id: 'g2', sortOrder: 1),
              ],
            ),
            true,
          ),
          'tous complets': (
            () => rideOf(
              groups: <RideGroupDto>[
                fixtureGroup(id: 'g1', full: true),
                fixtureGroup(id: 'g2', full: true, sortOrder: 1),
              ],
            ),
            false,
          ),
          'tous partis (sortie finie)': (
            () => rideOf(dateTime: '2025-07-29T19:30:00Z'),
            false,
          ),
          'hors équipe': (() => rideOf(member: false), false),
          'brouillon (le serveur refuse l\'inscription)': (
            () => rideOf(status: 'DRAFT', member: false),
            false,
          ),
          'annulée': (() => rideOf(status: 'CANCELLED'), false),
          'supprimée': (() => rideOf(deleted: true), false),
          'un seul groupe': (
            () => rideOf(groups: <RideGroupDto>[fixtureGroup(id: 'g1')]),
            false,
          ),
          'sans groupe': (() => rideOf(groups: const <RideGroupDto>[]), false),
        };
    cases.forEach((String name, (RideDto Function(), bool) c) {
      testWidgets(name, (WidgetTester tester) async {
        await open(tester, ride: c.$1());
        expect(button(), c.$2 ? findsOneWidget : findsNothing);
        expect(offered(), c.$2);
        expect(tester.takeException(), isNull);
      });
    });

    testWidgets('déjà dans un groupe, `?vue=tous` : non', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        showAll: true,
        ride: rideOf(
          registeredGroupId: 'g2',
          groups: <RideGroupDto>[
            fixtureGroup(id: 'g1'),
            fixtureGroup(id: 'g2', registered: true, sortOrder: 1),
          ],
        ),
      );
      expect(find.byKey(keys.rideGroup.allChip), findsOneWidget);
      expect(find.byType(ChooseGroupBar), findsNothing);
    });

    testWidgets('lien vers un groupe inconnu, donc « Tous » : oui', (
      WidgetTester tester,
    ) async {
      await open(tester, groupId: 'gone');
      expect(offered(), isTrue);
    });
  });

  group('où il mène, et quand il s\'efface', () {
    testWidgets('effacé tant que rien n\'est mesuré : pas de clignotement sur '
        'des cartes déjà à l\'écran', (WidgetTester tester) async {
      final List<bool> seen = <bool>[];
      // Chaque image, dès la première : le bouton ne doit jamais se toucher.
      await open(tester, ride: rideOf(paragraphs: 0), settled: false);
      for (int i = 0; i < 40; i++) {
        await tester.pump(const Duration(milliseconds: 10));
        seen.add(offered());
      }
      expect(find.byType(ChooseGroupBar), findsOneWidget);
      expect(seen, everyElement(isFalse));
    });

    testWidgets('le seul groupe ouvert replié sous les autres : le bouton '
        'déplie la liste', (WidgetTester tester) async {
      await open(
        tester,
        ride: rideOf(
          groups: <RideGroupDto>[
            for (int i = 1; i <= 5; i++)
              fixtureGroup(
                id: 'g$i',
                name: 'Groupe $i',
                sortOrder: i,
                full: i < 5,
              ),
          ],
        ),
      );
      expect(join('g5'), findsNothing);

      await tester.tap(button());
      await settle(tester);

      expect(join('g5'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('un « Rejoindre » déjà montré : la liste reste repliée', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        ride: rideOf(
          groups: <RideGroupDto>[
            for (int i = 1; i <= 5; i++)
              fixtureGroup(id: 'g$i', name: 'Groupe $i', sortOrder: i),
          ],
        ),
      );
      await tester.tap(button());
      await settle(tester);
      expect(join('g5'), findsNothing);
    });

    testWidgets('le clavier ne reconstruit ni la page ni ses cartes', (
      WidgetTester tester,
    ) async {
      await open(tester);
      // La même instance : la page n'en a pas construit une autre. (La
      // coquille, elle, reparente le corps quand le clavier monte, ce qui
      // réveille les éléments sans reconstruire la page.)
      Widget groups() =>
          tester.widget(find.byType(RideGroupsSection, skipOffstage: false));
      Widget departure() =>
          tester.widget(find.byType(RideDepartureBlock, skipOffstage: false));
      final Widget groupsBefore = groups();
      final Widget departureBefore = departure();

      int pageBuilds = 0;
      debugOnRebuildDirtyWidget = (Element element, bool builtOnce) {
        if (element.widget.runtimeType.toString() == '_RideDetailContent') {
          pageBuilds++;
        }
      };
      try {
        for (final double inset in const <double>[100, 200, 300, 150, 0]) {
          tester.view.viewInsets = FakeViewPadding(bottom: inset * 3);
          await tester.pump(const Duration(milliseconds: 16));
          await tester.pump(const Duration(milliseconds: 16));
          expect(groups(), same(groupsBefore));
          expect(departure(), same(departureBefore));
        }
      } finally {
        debugOnRebuildDirtyWidget = null;
      }
      expect(pageBuilds, 0);
    });

    for (final Size size in const <Size>[Size(360, 740), Size(390, 844)]) {
      testWidgets('à ${size.width.toInt()}×${size.height.toInt()} : présent, '
          'puis le premier « Rejoindre » visible et découvert', (
        WidgetTester tester,
      ) async {
        await open(tester, size: size, bottomInset: 34);
        expect(offered(), isTrue);
        final double barTop = tester.getTopLeft(find.byType(PdlActionBar)).dy;
        expect(join('g1').hitTestable(), findsNothing);

        await tester.tap(button());
        await settle(tester);

        expect(join('g1').hitTestable(), findsOneWidget);
        expect(tester.getBottomLeft(join('g1')).dy, lessThan(barTop));
        expect(offered(), isFalse);
        expect(tester.takeException(), isNull);
      });
    }

    testWidgets('il revient en remontant et en dépassant les cartes ; la page '
        'garde sa hauteur', (WidgetTester tester) async {
      await open(tester);
      final double extent = position(tester).maxScrollExtent;

      await tester.tap(button());
      await settle(tester);
      expect(offered(), isFalse);
      expect(position(tester).maxScrollExtent, extent);
      final double atCards = position(tester).pixels;

      await scrollTo(tester, 0);
      expect(offered(), isTrue);
      expect(position(tester).maxScrollExtent, extent);

      await scrollTo(tester, atCards);
      expect(offered(), isFalse);

      await scrollTo(tester, position(tester).maxScrollExtent);
      // En bas de page, les cartes sont passées au-dessus.
      expect(
        tester.getBottomLeft(join('g2')).dy,
        lessThan(tester.getBottomLeft(find.byKey(keys.rideGroup.bar)).dy),
      );
      expect(offered(), isTrue);
    });

    testWidgets('effacé : ni lu ni touché, le toucher atteint la page', (
      WidgetTester tester,
    ) async {
      final SemanticsHandle handle = tester.ensureSemantics();
      await open(tester, bottomInset: 34);
      final Offset at = tester.getCenter(button());
      expect(find.semantics.byLabel('Choisir un groupe'), findsOne);

      await tester.tap(button());
      await settle(tester);

      expect(find.semantics.byLabel('Choisir un groupe'), findsNothing);
      final HitTestResult hit = tester.hitTestOnBinding(at);
      final Iterable<Object> targets = hit.path.map(
        (HitTestEntry e) => e.target,
      );
      expect(
        targets,
        contains(tester.renderObject(find.byType(Scrollable).first)),
      );
      expect(targets, isNot(contains(tester.renderObject(button()))));
      handle.dispose();
    });

    testWidgets('le parcours arrive après coup et pousse les cartes hors de '
        'l\'écran : il réapparaît sans défilement', (
      WidgetTester tester,
    ) async {
      // La géométrie n'est écoutée que par la section « Parcours » : la page
      // ne se reconstruit pas, seule la mesure du défileur voit la poussée.
      final geometry = StateProvider<AsyncValue<RouteDetailDto>>(
        (Ref ref) => const AsyncValue<RouteDetailDto>.loading(),
      );
      await open(
        tester,
        ride: rideOf(
          groups: <RideGroupDto>[
            fixtureGroup(id: 'g1', name: 'Rapide', routeSlug: 'court'),
            fixtureGroup(id: 'g2', name: 'Cool', sortOrder: 1),
          ],
        ),
        overrides: [
          rideRouteGeometryProvider.overrideWith(
            (Ref ref, RouteRef r) => ref.watch(geometry),
          ),
        ],
      );
      await tester.tap(button());
      await settle(tester);
      // La section descend près de la barre du bas, encore « montrée » : à une
      // carte jusqu'à son « Rejoindre » (140) et 20 px au-dessus d'elle.
      final double barTop = tester.getTopLeft(find.byType(PdlActionBar)).dy;
      final double top = tester
          .getTopLeft(find.byKey(keys.ride.groupsSection))
          .dy;
      await scrollTo(tester, position(tester).pixels - (barTop - 160 - top));
      expect(offered(), isFalse);
      final double pixels = position(tester).pixels;
      final double before = tester
          .getTopLeft(find.byKey(keys.ride.groupsSection))
          .dy;

      container.read(geometry.notifier).state = AsyncValue<RouteDetailDto>.data(
        route(),
      );
      await settle(tester);

      expect(position(tester).pixels, pixels);
      expect(
        tester.getTopLeft(find.byKey(keys.ride.groupsSection)).dy,
        greaterThan(before),
      );
      expect(offered(), isTrue);
    });

    testWidgets('choisir un groupe : la barre part, « Rejoindre » est dans le '
        'bloc de départ ; « Tous » : elle revient', (
      WidgetTester tester,
    ) async {
      await open(tester);
      await tester.ensureVisible(find.byKey(keys.rideGroup.groupChip('g2')));
      await settle(tester);
      await tester.tap(find.byKey(keys.rideGroup.groupChip('g2')));
      await settle(tester);
      expect(find.byType(ChooseGroupBar), findsNothing);
      expect(
        find.descendant(
          of: find.byKey(keys.rideGroup.departureBlock),
          matching: find.byKey(keys.rideGroup.joinButton),
        ),
        findsOneWidget,
      );

      await tester.ensureVisible(find.byKey(keys.rideGroup.allChip));
      await settle(tester);
      await tester.tap(find.byKey(keys.rideGroup.allChip));
      await settle(tester);
      await scrollTo(tester, 0);
      expect(offered(), isTrue);
    });

    testWidgets('rejoindre depuis une carte : la barre part, la vue ne bouge '
        'pas', (WidgetTester tester) async {
      await open(tester);
      await tester.tap(button());
      await settle(tester);
      final double pixels = position(tester).pixels;

      await tester.tap(join('g1'));
      await settle(tester);

      expect(find.byType(ChooseGroupBar), findsNothing);
      expect(find.byKey(keys.ride.groupsSection), findsOneWidget);
      expect(position(tester).pixels, pixels);
    });

    testWidgets('la dernière place prise au rechargement : la barre part', (
      WidgetTester tester,
    ) async {
      await open(tester);
      repository.ride = rideOf(
        groups: <RideGroupDto>[
          fixtureGroup(id: 'g1', full: true),
          fixtureGroup(id: 'g2', full: true, sortOrder: 1),
        ],
      );
      container.invalidate(rideDetailProvider(key));
      await settle(tester);
      expect(find.byType(ChooseGroupBar), findsNothing);
    });

    testWidgets('clavier ouvert dans les commentaires : pas de barre', (
      WidgetTester tester,
    ) async {
      await open(tester);
      await scrollTo(tester, position(tester).maxScrollExtent);
      expect(offered(), isTrue);

      tester.view.viewInsets = FakeViewPadding(bottom: 300 * 3);
      await settle(tester);
      expect(find.byType(ChooseGroupBar), findsNothing);

      tester.view.viewInsets = FakeViewPadding.zero;
      await settle(tester);
      expect(find.byType(ChooseGroupBar), findsOneWidget);
    });

    for (final double inset in const <double>[0, 34]) {
      testWidgets(
        'bord bas de ${inset.toInt()}, texte à la plus grande taille, '
        'sombre : libellé entier, aucun débordement',
        (WidgetTester tester) async {
          tester.platformDispatcher.textScaleFactorTestValue = 3.1;
          addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
          await open(
            tester,
            size: const Size(360, 740),
            bottomInset: inset,
            brightness: Brightness.dark,
          );
          final RenderParagraph label = tester.renderObject<RenderParagraph>(
            find.text('Choisir un groupe'),
          );
          expect(label.didExceedMaxLines, isFalse);
          expect(
            label.getMinIntrinsicWidth(double.infinity),
            lessThanOrEqualTo(label.size.width + 0.01),
            reason: 'mot coupé',
          );
          expect(
            tester.getBottomLeft(button()).dy,
            lessThanOrEqualTo(740 - inset),
          );

          final double barTop = tester.getTopLeft(find.byType(PdlActionBar)).dy;
          await tester.tap(button());
          await settle(tester);
          expect(offered(), isFalse);
          expect(join('g1').hitTestable(), findsOneWidget);
          expect(tester.getBottomLeft(join('g1')).dy, lessThan(barTop));
          expect(tester.takeException(), isNull);
        },
      );
    }

    testWidgets('en anglais', (WidgetTester tester) async {
      // Une vraie lecture de fichier : hors du temps simulé.
      await tester.runAsync(() => loadTestTranslations(languageCode: 'en'));
      addTearDown(loadTestTranslations);
      await open(tester);
      expect(find.text('Choose a group'), findsOneWidget);
    });

    testWidgets('« Réduire les animations » : la page saute aux cartes', (
      WidgetTester tester,
    ) async {
      tester.platformDispatcher.accessibilityFeaturesTestValue =
          const FakeAccessibilityFeatures(disableAnimations: true);
      addTearDown(
        tester.platformDispatcher.clearAccessibilityFeaturesTestValue,
      );
      await open(tester);
      await tester.tap(button());
      await tester.pump();
      expect(join('g1').hitTestable(), findsOneWidget);
    });

    testWidgets('le focus d\'accessibilité va au titre « Groupes »', (
      WidgetTester tester,
    ) async {
      final SemanticsHandle handle = tester.ensureSemantics();
      final List<Map<Object?, Object?>> events = <Map<Object?, Object?>>[];
      tester.binding.defaultBinaryMessenger
          .setMockDecodedMessageHandler<Object?>(SystemChannels.accessibility, (
            Object? message,
          ) async {
            events.add(message! as Map<Object?, Object?>);
            return null;
          });
      addTearDown(
        () => tester.binding.defaultBinaryMessenger
            .setMockDecodedMessageHandler<Object?>(
              SystemChannels.accessibility,
              null,
            ),
      );
      await open(tester);
      await tester.tap(button());
      await settle(tester);

      final Map<Object?, Object?> focus = events.singleWhere(
        (Map<Object?, Object?> e) => e['type'] == 'focus',
      );
      final SemanticsNode title = tester.getSemantics(find.text('Groupes'));
      expect(title.flagsCollection.isHeader, isTrue);
      expect(focus['nodeId'], title.id);
      handle.dispose();
    });
  });
}
