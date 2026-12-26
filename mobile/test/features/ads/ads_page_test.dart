import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/pagination/pagination.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/ads/data/ad_repository.dart';
import 'package:pedalons/features/ads/domain/ad_filters.dart';
import 'package:pedalons/features/ads/presentation/pages/ads_page.dart';
import 'package:pedalons/features/ads/presentation/widgets/ad_card.dart';
import 'package:pedalons/features/ads/providers/ad_list_provider.dart';
import 'package:pedalons/features/ads/providers/ad_providers.dart';
import 'package:pedalons/keys.dart';

import '../../support/content_permissions.dart';
import '../../support/localization.dart';
import 'ad_fixtures.dart';

/// S32-2 — la rubrique Annonces montée en entier.
///
/// Ce qui se vérifie ici est ce que la v1 ne disait pas : **combien d'annonces
/// la liste cache**. Le pied « 20 annonces sur 57 » est le seul endroit qui le
/// porte, et il le tire du `total` de la page, sans appel à `…/count`.
class _StubAdRepository implements AdRepository {
  _StubAdRepository({
    this.total = 57,
    this.emptyWhenFiltered = false,
    this.error,
    this.perPage,
  });

  final int total;

  /// Annonces rendues par page, quand on en veut moins que la taille de page
  /// (un total énorme sans vingt cartes à construire).
  final int? perPage;

  /// Levée à la place de toute page : un refus, une panne.
  final Object? error;

  /// Rend zéro résultat dès qu'un filtre est posé — le cul-de-sac.
  final bool emptyWhenFiltered;

  @override
  Future<PageResult<AdDto>> fetchAds({
    required AdFilters filters,
    int page = 0,
    int size = kDefaultPageSize,
    ListViewMode? view,
  }) async {
    if (error != null) throw error!;
    if (emptyWhenFiltered && filters.isFiltered) {
      return const PageResult<AdDto>(items: <AdDto>[], total: 0);
    }
    final int offset = page * size;
    final int remaining = (total - offset).clamp(0, perPage ?? size);
    return PageResult<AdDto>(
      items: fixtureAds(remaining, from: offset),
      total: total,
    );
  }

  @override
  Future<int> countAds(AdFilters filters) async => total;

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

const TeamDetailDto _team = TeamDetailDto(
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
);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUpAll(loadTestTranslations);

  Future<void> openAds(
    WidgetTester tester, {
    required _StubAdRepository repository,
    AdFilters? filters,
    Brightness brightness = Brightness.light,
    bool canCreate = false,
  }) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          adRepositoryProvider.overrideWithValue(repository),
          canCreateAdsProvider(_team.slug).overrideWithValue(canCreate),
          if (filters != null)
            adFiltersProvider(_team.slug).overrideWith((ref) => filters),
        ],
        child: MaterialApp(
          theme: PedalonsTheme.build(brightness),
          home: Scaffold(
            body: AdsPage(teamSlug: _team.slug, team: _team),
          ),
        ),
      ),
    );
    for (int i = 0; i < 4; i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }
  }

  testWidgets('le compteur dit le total, pas la page chargée', (
    WidgetTester tester,
  ) async {
    await openAds(tester, repository: _StubAdRepository());

    // La page 0 rend 20 annonces ; l'en-tête en annonce 57. C'est exactement
    // ce que la v1 taisait.
    expect(find.text('57 annonces'), findsOneWidget);
    expect(find.byType(AdCard), findsWidgets);
  });

  testWidgets('le pied compte les annonces chargées sur le total', (
    WidgetTester tester,
  ) async {
    // Un écran assez haut pour que le pied de liste soit construit : un sliver
    // hors du viewport ne l'est pas, et le pied vit après vingt cartes.
    tester.view.physicalSize = const Size(1200, 24000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);

    await openAds(tester, repository: _StubAdRepository());
    await tester.pump(const Duration(milliseconds: 50));
    await tester.pump(const Duration(milliseconds: 50));

    expect(find.textContaining('sur 57'), findsWidgets);
  });

  testWidgets('la barre d\'outils porte le tri en premier, puis les types', (
    WidgetTester tester,
  ) async {
    await openAds(tester, repository: _StubAdRepository());

    expect(find.text('Plus récentes d\'abord'), findsOneWidget);
    for (final String label in <String>[
      'Tout',
      'Vente',
      'Location',
      'Recherche',
    ]) {
      expect(find.text(label), findsOneWidget);
    }
  });

  testWidgets('un vide filtré est un cul-de-sac, sans filtre suggéré', (
    WidgetTester tester,
  ) async {
    await openAds(
      tester,
      repository: _StubAdRepository(emptyWhenFiltered: true),
      filters: const AdFilters(teamSlug: 'n-peloton', search: 'gravel'),
    );

    // RL10 : le titre nomme ce qui manque, le message nomme les filtres.
    expect(find.text('Aucune annonce pour ces filtres'), findsOneWidget);
    expect(find.text('Rien ne correspond à : « gravel ».'), findsOneWidget);
    expect(find.text('Effacer les filtres'), findsOneWidget);
    // La suggestion « Retirer le filtre X » exigerait un compte par filtre
    // levé à chaque frappe, que l'app ne demande pas : elle est absente.
    expect(find.textContaining('Retirer le filtre'), findsNothing);
  });

  testWidgets('un vide absolu explique la rubrique au lieu de la nier', (
    WidgetTester tester,
  ) async {
    await openAds(tester, repository: _StubAdRepository(total: 0));

    expect(find.text('Aucune annonce'), findsOneWidget);
    expect(find.text('Effacer les filtres'), findsNothing);
  });

  testWidgets('le mode sombre rend le même écran', (WidgetTester tester) async {
    await openAds(
      tester,
      repository: _StubAdRepository(),
      brightness: Brightness.dark,
    );

    expect(find.byType(AdCard), findsWidgets);
    expect(tester.takeException(), isNull);
  });

  testWidgets('les nombres passent par le formateur, le pied nomme ce qu\'il '
      'compte', (WidgetTester tester) async {
    tester.view.physicalSize = const Size(1200, 24000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);

    await openAds(
      tester,
      repository: _StubAdRepository(total: 2585, perPage: 1),
    );

    // Milliers en espace insécable normale (U+00A0), comme sur les cartes.
    expect(find.text('2\u00a0585 annonces'), findsOneWidget);
    expect(find.text('2585 annonces'), findsNothing);
    // Le pied nomme ce qu'il compte (« 4 annonces sur 2 585 », selon les
    // pages déjà chargées) ; il ne s'affiche qu'en chargement ou en fin de
    // liste, d'où la lecture de son libellé.
    final PdlPagedListFooter footer = tester.widget<PdlPagedListFooter>(
      find.byType(PdlPagedListFooter),
    );
    expect(
      footer.progressLabel,
      matches(RegExp(r'^\d+ annonces? sur 2\u00a0585$')),
    );
  });

  testWidgets('un refus (403) dit « Réservées aux membres », pas une panne', (
    WidgetTester tester,
  ) async {
    final RequestOptions request = RequestOptions(path: '/api/classifieds');
    await openAds(
      tester,
      repository: _StubAdRepository(
        error: DioException(
          requestOptions: request,
          type: DioExceptionType.badResponse,
          response: Response<Object?>(requestOptions: request, statusCode: 403),
        ),
      ),
    );

    expect(find.text('Réservées aux membres'), findsOneWidget);
    expect(
      find.text(
        "Les annonces de l'équipe ne sont visibles que par ses membres.",
      ),
      findsOneWidget,
    );
    expect(find.text('Chargement impossible'), findsNothing);
    expect(find.text('Réessayer'), findsNothing);
    // RL11 : un refus a une issue.
    expect(find.text('À propos de l\'équipe'), findsOneWidget);
  });

  testWidgets('une panne reste une erreur, avec « Réessayer »', (
    WidgetTester tester,
  ) async {
    final RequestOptions request = RequestOptions(path: '/api/classifieds');
    await openAds(
      tester,
      repository: _StubAdRepository(
        error: DioException(
          requestOptions: request,
          type: DioExceptionType.badResponse,
          response: Response<Object?>(requestOptions: request, statusCode: 500),
        ),
      ),
    );

    // RL11 : la forme commune d'une panne du serveur.
    expect(find.text('Chargement impossible'), findsOneWidget);
    expect(
      find.text('Le serveur n\'a pas pu répondre. Réessayez dans un instant.'),
      findsOneWidget,
    );
    expect(find.text('Réessayer'), findsOneWidget);
    expect(find.text('Signaler un problème'), findsOneWidget);
    expect(find.text('Réservées aux membres'), findsNothing);
  });

  testWidgets('RL11 — une coupure dit « Pas de connexion », sans rubrique '
      'désactivée ni signalement', (WidgetTester tester) async {
    await openAds(
      tester,
      repository: _StubAdRepository(
        error: DioException(
          requestOptions: RequestOptions(path: '/api/classifieds'),
          type: DioExceptionType.connectionError,
        ),
      ),
    );

    expect(find.text('Pas de connexion'), findsOneWidget);
    expect(
      find.text('Vérifiez votre connexion internet, puis réessayez.'),
      findsOneWidget,
    );
    expect(find.text('Réessayer'), findsOneWidget);
    expect(find.text('Signaler un problème'), findsNothing);
    expect(find.textContaining('rubrique'), findsNothing);
  });

  testWidgets('RL7 — l\'invite de recherche finit par « … »', (
    WidgetTester tester,
  ) async {
    await openAds(tester, repository: _StubAdRepository());

    expect(find.text('Rechercher une annonce…'), findsOneWidget);
  });

  group('RL3 — la puce « Prix »', () {
    AdFilters current(WidgetTester tester) =>
        ProviderScope.containerOf(tester.element(find.byType(AdsPage)))
            .read(adFiltersProvider(_team.slug));

    PdlChip priceChip(WidgetTester tester) =>
        tester.widget<PdlChip>(find.byKey(keys.adsList.priceChip));

    testWidgets('après le tri, elle ouvre « Prix min. / Prix max. » et dit '
        'la plage une fois réglée, avec une croix', (
      WidgetTester tester,
    ) async {
      await openAds(tester, repository: _StubAdRepository());

      expect(priceChip(tester).label, 'Prix');
      expect(priceChip(tester).selected, isFalse);
      expect(
        tester.getTopLeft(find.byKey(keys.adsList.priceChip)).dx,
        greaterThan(tester.getTopLeft(find.text('Plus récentes d\'abord')).dx),
      );

      await tester.tap(find.byKey(keys.adsList.priceChip));
      await tester.pumpAndSettle();
      expect(find.text('Prix min.'), findsOneWidget);
      expect(find.text('Prix max.'), findsOneWidget);
      expect(find.text('Indifférent'), findsNWidgets(2));
      expect(
        find.text('Un prix limite écarte les annonces à négocier.'),
        findsOneWidget,
      );

      await tester.enterText(find.byKey(keys.adsList.maxPriceField), '500');
      await tester.pumpAndSettle();
      expect(find.text('Voir 57 annonces'), findsOneWidget);
      await tester.tap(find.byKey(keys.adsList.priceApplyButton));
      await tester.pumpAndSettle();

      expect(current(tester).maxPrice, 500);
      expect(current(tester).minPrice, isNull);
      expect(priceChip(tester).label, 'Jusqu\'à 500\u00a0€');
      expect(priceChip(tester).selected, isTrue);
      expect(priceChip(tester).onRemoved, isNotNull);

      priceChip(tester).onRemoved!();
      await tester.pump();
      expect(current(tester).hasPrice, isFalse);
      expect(priceChip(tester).label, 'Prix');
    });

    testWidgets('« Prix min. … » et la plage entière', (
      WidgetTester tester,
    ) async {
      await openAds(
        tester,
        repository: _StubAdRepository(),
        filters: const AdFilters(teamSlug: 'n-peloton', minPrice: 100),
      );
      expect(priceChip(tester).label, 'Prix min. 100\u00a0€');
    });

    testWidgets('le vide filtré nomme les bornes, comme le site', (
      WidgetTester tester,
    ) async {
      await openAds(
        tester,
        repository: _StubAdRepository(emptyWhenFiltered: true),
        filters: const AdFilters(
          teamSlug: 'n-peloton',
          minPrice: 100,
          maxPrice: 1500,
        ),
      );
      expect(priceChip(tester).label, '100 – 1\u00a0500\u00a0€');
      expect(
        find.text(
          'Rien ne correspond à : Prix min. 100\u00a0€ · '
          'Prix max. 1\u00a0500\u00a0€.',
        ),
        findsOneWidget,
      );
      await tester.tap(find.text('Effacer les filtres'));
      await tester.pump();
      expect(current(tester).hasPrice, isFalse);
    });
  });

  // Ledger `MOB-158` : tout membre publie une annonce.
  group('« Créer »', () {
    testWidgets('absent pour qui n\'est pas membre', (
      WidgetTester tester,
    ) async {
      await openAds(tester, repository: _StubAdRepository());

      expect(find.byKey(keys.adsList.createButton), findsNothing);
    });

    testWidgets('à droite de la recherche pour un membre, lu « Publier une '
        'annonce »', (WidgetTester tester) async {
      await openAds(tester, repository: _StubAdRepository(), canCreate: true);

      expect(find.byKey(keys.adsList.createButton), findsOneWidget);
      expect(find.bySemanticsLabel('Créer une annonce'), findsOneWidget);
    });

    testWidgets('la liste vide le propose aussi', (WidgetTester tester) async {
      await openAds(
        tester,
        repository: _StubAdRepository(total: 0),
        canCreate: true,
      );

      expect(find.byKey(keys.adsList.emptyCreateButton), findsOneWidget);
    });
  });

  testWidgets('RL4 — retoucher une puce de type ne la lève pas', (
    WidgetTester tester,
  ) async {
    await openAds(tester, repository: _StubAdRepository());
    final ProviderContainer container = ProviderScope.containerOf(
      tester.element(find.byType(AdsPage)),
    );

    await tester.tap(find.byKey(keys.adsList.typeChip('SALE')));
    await tester.pump();
    expect(container.read(adFiltersProvider(_team.slug)).adType, AdType.sale);
    await tester.tap(find.byKey(keys.adsList.typeChip('SALE')));
    await tester.pump();
    expect(container.read(adFiltersProvider(_team.slug)).adType, AdType.sale);
  });
}
