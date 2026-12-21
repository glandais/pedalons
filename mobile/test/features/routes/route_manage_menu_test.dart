import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/config/locale_context.dart';
import 'package:pedalons/config/paths.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/routes/data/route_repository.dart';
import 'package:pedalons/features/routes/domain/route_retouch.dart';
import 'package:pedalons/features/routes/presentation/widgets/route_manage_menu.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/content_permissions.dart';
import '../../support/localization.dart';
import '../trips/trip_fixtures.dart';
import 'route_fixtures.dart';

/// Le menu « Gérer le parcours » de la fiche (ledger `MOB-79`).
class _StubRoutes implements RouteRepository {
  final List<String> deleted = <String>[];
  final List<String> restored = <String>[];
  final List<String> purged = <String>[];
  Object? purgeFailure;
  final List<String> duplicated = <String>[];
  int hidden = 0;
  Object? hiddenFailure;

  @override
  Future<int> hiddenUsageCount(String teamSlug, String routeSlug) async {
    if (hiddenFailure != null) throw hiddenFailure!;
    return hidden;
  }

  @override
  Future<RouteDto> duplicateRoute(
    String teamSlug,
    String routeSlug, {
    required String name,
  }) async {
    duplicated.add('$teamSlug/$routeSlug:$name');
    return fixtureStageRoute(slug: 'copie', name: name);
  }

  @override
  Future<void> deleteRoute(String teamSlug, String routeSlug) async =>
      deleted.add('$teamSlug/$routeSlug');

  @override
  Future<RouteDetailDto> undeleteRoute(
    String teamSlug,
    String routeSlug,
  ) async {
    restored.add('$teamSlug/$routeSlug');
    return managedRoute(slug: routeSlug);
  }

  @override
  Future<void> purgeRoute(String teamSlug, String routeSlug) async {
    final Object? failure = purgeFailure;
    if (failure != null) throw failure;
    purged.add('$teamSlug/$routeSlug');
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// Un parcours que l'appelant peut modifier et supprimer : le bloc
/// `permissions` d'un organisateur (docs/LEDGER_*.md MOB-137).
RouteDetailDto managedRoute({String? slug, bool deleted = false}) =>
    fixtureRouteDetail(
      slug: slug ?? 'col-de-la-croix',
      deleted: deleted,
      permissions: permissionsFor(member: true, role: 'ORGANIZER'),
    );

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);

  group('routeManageActions', () {
    test("selon l'état, comme le menu du site", () {
      expect(
        routeManageActions(managedRoute(), canReport: true),
        <RouteManageAction>[
          RouteManageAction.edit,
          RouteManageAction.replaceGpx,
          RouteManageAction.duplicate,
          RouteManageAction.delete,
          RouteManageAction.report,
        ],
      );
    });

    test('qui lit sans modifier : la retouche en nouveau parcours et une '
        'copie, comme au site (MOB-190)', () {
      final RouteDetailDto base = fixtureRouteDetail(
        permissions: permissionsFor(member: true, role: 'MEMBER'),
      );
      final RouteDetailDto withGpx = base.copyWith(
        media: base.media.copyWith(
          assets: base.media.assets.copyWith(
            gpx: const AssetDto(
              id: 'a1',
              url: '/api/download/team/x.gpx',
              fileName: 'x.gpx',
              contentType: 'application/gpx+xml',
            ),
          ),
        ),
      );
      expect(
        routeManageActions(
          withGpx,
          canReport: true,
          retouch: RetouchEntry.available,
          operations: const <RouteRetouchOperation>[
            RouteRetouchOperation.resize,
          ],
          signedIn: true,
        ),
        <RouteManageAction>[
          RouteManageAction.resize,
          RouteManageAction.editCopy,
          RouteManageAction.report,
        ],
      );
      // Sans GPX, pas de copie ; sans session, rien que le signalement.
      expect(
        routeManageActions(base, canReport: true, signedIn: true),
        <RouteManageAction>[RouteManageAction.report],
      );
      expect(routeManageActions(withGpx, canReport: false), isEmpty);
    });

    test("pas de signalement de son propre parcours", () {
      expect(
        routeManageActions(managedRoute(), canReport: false),
        <RouteManageAction>[
          RouteManageAction.edit,
          RouteManageAction.replaceGpx,
          RouteManageAction.duplicate,
          RouteManageAction.delete,
        ],
      );
    });

    test("un parcours supprimé n'offre que sa restauration ou sa suppression définitive", () {
      for (final bool canReport in <bool>[true, false]) {
        expect(
          routeManageActions(managedRoute(deleted: true), canReport: canReport),
          <RouteManageAction>[
            RouteManageAction.restore,
            RouteManageAction.purge,
          ],
        );
      }
    });

    // Les droits viennent du bloc `permissions` du parcours, pas du rôle
    // (docs/LEDGER_*.md MOB-137).
    test('sans aucun droit : le signalement seul, et pas de « Gérer »', () {
      final RouteDetailDto route = fixtureRouteDetail(
        permissions: kNoPermissions,
      );
      expect(routeManageActions(route, canReport: true), <RouteManageAction>[
        RouteManageAction.report,
      ]);
      expect(routeHasManageActions(route), isFalse);
    });

    test('supprimé, sans canDelete : rien à restaurer', () {
      expect(
        routeManageActions(
          fixtureRouteDetail(
            deleted: true,
            permissions: kNoPermissions.copyWith(canEdit: true),
          ),
          canReport: true,
        ),
        isEmpty,
      );
    });

    // docs/LEDGER_*.md MOB-185 : la retouche juste après « Modifier », pour
    // qui peut modifier — une ligne par opération offerte, comme le site ;
    // la ligne grisée « Retoucher » tant que l'analyse n'est pas finie.
    test('la retouche offerte : après « Modifier »', () {
      expect(
        routeManageActions(
          managedRoute(),
          canReport: false,
          retouch: RetouchEntry.available,
          operations: const <RouteRetouchOperation>[
            RouteRetouchOperation.resize,
            RouteRetouchOperation.moveEnd,
          ],
        ),
        <RouteManageAction>[
          RouteManageAction.edit,
          RouteManageAction.resize,
          RouteManageAction.moveEnd,
          RouteManageAction.replaceGpx,
          RouteManageAction.duplicate,
          RouteManageAction.delete,
        ],
      );
      expect(
        routeManageActions(
          managedRoute(),
          canReport: false,
          retouch: RetouchEntry.notReady,
        ),
        <RouteManageAction>[
          RouteManageAction.edit,
          RouteManageAction.retouch,
          RouteManageAction.replaceGpx,
          RouteManageAction.duplicate,
          RouteManageAction.delete,
        ],
      );
      expect(
        routeManageActions(
          fixtureRouteDetail(permissions: kNoPermissions),
          canReport: true,
          retouch: RetouchEntry.available,
        ),
        <RouteManageAction>[RouteManageAction.report],
      );
    });

    test('canEdit sans canDelete : modifier et remplacer, pas supprimer', () {
      final RouteDetailDto route = fixtureRouteDetail(
        permissions: kNoPermissions.copyWith(canEdit: true),
      );
      expect(routeManageActions(route, canReport: true), <RouteManageAction>[
        RouteManageAction.edit,
        RouteManageAction.replaceGpx,
        RouteManageAction.duplicate,
        RouteManageAction.report,
      ]);
      expect(routeHasManageActions(route), isTrue);
    });
  });

  group('la feuille', () {
    late SharedPreferences prefs;
    late _StubRoutes routes;
    late GoRouter router;

    setUp(() async {
      setCurrentLocale('fr');
      SharedPreferences.setMockInitialValues(<String, Object>{});
      prefs = await SharedPreferences.getInstance();
      routes = _StubRoutes();
    });

    Future<void> pump(
      WidgetTester tester, {
      required RouteDetailDto route,
      bool canReport = true,
      RouteRetouchOfferDto? retouchOffer,
    }) async {
      tester.view.physicalSize = const Size(1200, 2400);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);

      router = GoRouter(
        initialLocation: '/',
        routes: <RouteBase>[
          GoRoute(
            path: '/',
            builder: (BuildContext _, GoRouterState _) => Consumer(
              builder: (BuildContext context, WidgetRef ref, Widget? _) =>
                  Scaffold(
                    body: TextButton(
                      onPressed: () => showRouteManageMenu(
                        context,
                        ref,
                        route,
                        canReport: canReport,
                        retouchOffer: retouchOffer,
                      ),
                      child: const Text('ouvrir'),
                    ),
                  ),
            ),
          ),
          GoRoute(
            path: PathVariants.routes(':teamSlug')['fr']!,
            builder: (BuildContext _, GoRouterState _) =>
                const Text('liste des parcours'),
          ),
          GoRoute(
            path: PathVariants.route(':teamSlug', ':routeSlug')['fr']!,
            builder: (BuildContext _, GoRouterState state) =>
                Text('fiche ${state.pathParameters['routeSlug']}'),
          ),
          GoRoute(
            path: PathVariants.routeEdit(':teamSlug', ':routeSlug')['fr']!,
            builder: (BuildContext _, GoRouterState state) => Text(
              'éditeur ${state.pathParameters['routeSlug']} '
              '${state.uri.queryParameters['gpx'] ?? '-'}',
            ),
          ),
        ],
      );
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            sharedPreferencesProvider.overrideWithValue(prefs),
            routeRepositoryProvider.overrideWithValue(routes),
          ],
          child: MaterialApp.router(
            theme: PedalonsTheme.build(Brightness.light),
            routerConfig: router,
          ),
        ),
      );
      await tester.tap(find.text('ouvrir'));
      for (int i = 0; i < 6; i++) {
        await tester.pump(const Duration(milliseconds: 50));
      }
    }

    Future<void> settle(WidgetTester tester) async {
      for (int i = 0; i < 8; i++) {
        await tester.pump(const Duration(milliseconds: 50));
      }
    }

    testWidgets('retouche en cours d\'analyse : la ligne, sa raison, inerte', (
      WidgetTester tester,
    ) async {
      await pump(
        tester,
        route: managedRoute(),
        retouchOffer: const RouteRetouchOfferDto(
          available: false,
          operations: <RouteRetouchOperation>[],
          unavailableReason: 'NOT_READY',
        ),
      );
      expect(find.byKey(keys.routeManage.retouch), findsOneWidget);
      expect(
        find.text(
          'Ce parcours est en cours d\'analyse : la retouche sera possible ensuite.',
        ),
        findsOneWidget,
      );
      await tester.tap(find.byKey(keys.routeManage.retouch));
      await settle(tester);
      // La feuille reste ouverte : la ligne ne mène nulle part.
      expect(find.byKey(keys.routeManage.retouch), findsOneWidget);
    });

    testWidgets('sans offre : pas de ligne « Retoucher »', (
      WidgetTester tester,
    ) async {
      await pump(
        tester,
        route: managedRoute(),
        retouchOffer: const RouteRetouchOfferDto(
          available: false,
          operations: <RouteRetouchOperation>[],
          unavailableReason: 'ENGINE_UNAVAILABLE',
        ),
      );
      expect(find.byKey(keys.routeManage.edit), findsOneWidget);
      expect(find.byKey(keys.routeManage.retouch), findsNothing);
    });

    testWidgets('liste les gestes, destructif avant « Signaler »', (
      WidgetTester tester,
    ) async {
      await pump(tester, route: managedRoute());

      expect(find.text('Gérer le parcours'), findsOneWidget);
      expect(find.byKey(keys.routeManage.edit), findsOneWidget);
      expect(find.byKey(keys.routeManage.replaceGpx), findsOneWidget);
      expect(find.byKey(keys.routeManage.delete), findsOneWidget);
      expect(find.byKey(keys.routeManage.report), findsOneWidget);
      expect(find.byKey(keys.routeManage.restore), findsNothing);
      // Les libellés et les groupes du « Modifier ▾ » du site.
      expect(find.text('Modifier'), findsOneWidget);
      expect(find.text('Tracé'), findsOneWidget);
      expect(find.text('Remplacer le fichier GPX'), findsOneWidget);
      expect(find.text('Dupliquer'), findsOneWidget);
      expect(find.text('Supprimer'), findsOneWidget);
      expect(find.text('Signaler'), findsOneWidget);
    });

    testWidgets('sans signalement pour son propre parcours', (
      WidgetTester tester,
    ) async {
      await pump(tester, route: managedRoute(), canReport: false);

      expect(find.byKey(keys.routeManage.delete), findsOneWidget);
      expect(find.byKey(keys.routeManage.report), findsNothing);
    });

    testWidgets('un parcours supprimé : « Restaurer » seulement', (
      WidgetTester tester,
    ) async {
      await pump(tester, route: managedRoute(deleted: true));

      expect(find.byKey(keys.routeManage.restore), findsOneWidget);
      expect(find.byKey(keys.routeManage.edit), findsNothing);
      expect(find.byKey(keys.routeManage.delete), findsNothing);

      await tester.tap(find.byKey(keys.routeManage.restore));
      await settle(tester);

      expect(routes.restored, <String>['n-peloton/col-de-la-croix']);
      expect(find.text('Parcours restauré'), findsOneWidget);
    });

    testWidgets('« Supprimer définitivement » demande confirmation', (
      WidgetTester tester,
    ) async {
      await pump(tester, route: managedRoute(deleted: true));

      await tester.tap(find.byKey(keys.routeManage.purge));
      await settle(tester);
      expect(routes.purged, isEmpty);
      await tester.tap(find.text('Annuler'));
      await settle(tester);
      expect(routes.purged, isEmpty);

      await pump(tester, route: managedRoute(deleted: true));
      await tester.tap(find.byKey(keys.routeManage.purge));
      await settle(tester);
      await tester.tap(find.byKey(keys.profile.confirmDestructiveButton));
      await settle(tester);
      expect(routes.purged, <String>['n-peloton/col-de-la-croix']);
    });

    testWidgets('un parcours encore utilisé : la feuille liste où il sert', (
      WidgetTester tester,
    ) async {
      routes.purgeFailure = DioException(
        requestOptions: RequestOptions(path: '/'),
        response: Response<Object>(
          requestOptions: RequestOptions(path: '/'),
          statusCode: 409,
          data: <String, Object?>{
            'code': 'ROUTE_IN_USE',
            'errorDetails': <String, Object?>{
              'type': 'ROUTE_IN_USE',
              'rides': 1,
              'trips': 0,
              'stages': 2,
              'truncated': false,
              'usages': <Map<String, Object?>>[
                <String, Object?>{
                  'type': 'RIDE',
                  'slug': 'sortie-du-dimanche',
                  'name': 'Sortie du dimanche',
                  'deleted': true,
                  'dateTime': '2026-12-01T09:00:00Z',
                },
                <String, Object?>{
                  'type': 'TRIP',
                  'slug': 'gtmc',
                  'name': 'GTMC',
                  'stageName': 'Étape 2',
                  'deleted': false,
                  'dateTime': '2026-11-01T09:00:00Z',
                },
                <String, Object?>{
                  'type': 'TRIP',
                  'slug': 'gtmc',
                  'name': 'GTMC',
                  'stageName': 'Étape 3',
                  'deleted': false,
                  'dateTime': '2026-11-01T09:00:00Z',
                },
              ],
            },
          },
        ),
      );
      await pump(tester, route: managedRoute(deleted: true));

      await tester.tap(find.byKey(keys.routeManage.purge));
      await settle(tester);
      await tester.tap(find.byKey(keys.profile.confirmDestructiveButton));
      await settle(tester);

      expect(routes.purged, isEmpty);
      expect(find.byKey(keys.routeManage.purgeBlockedSheet), findsOneWidget);
      expect(
        find.byKey(
          keys.routeManage.purgeBlockedUsage('RIDE', 'sortie-du-dimanche', 0),
        ),
        findsOneWidget,
      );
      expect(
        find.byKey(keys.routeManage.purgeBlockedUsage('TRIP', 'gtmc', 1)),
        findsOneWidget,
      );
      // Deux étapes du même voyage portent le même slug : leurs lignes ne
      // doivent pas partager de clé.
      expect(
        find.byKey(keys.routeManage.purgeBlockedUsage('TRIP', 'gtmc', 2)),
        findsOneWidget,
      );
      expect(find.text('Sortie du dimanche (supprimé)'), findsOneWidget);
      expect(find.text('GTMC — Étape 2'), findsOneWidget);
      expect(
        tester
            .widget<Text>(find.byKey(keys.routeManage.purgeBlockedCounts))
            .data,
        'Sorties : 1, voyages : 0, étapes : 2',
      );
    });

    testWidgets('« Modifier » ouvre l\'éditeur', (WidgetTester tester) async {
      await pump(tester, route: managedRoute());

      await tester.tap(find.byKey(keys.routeManage.edit));
      await settle(tester);

      expect(find.text('éditeur col-de-la-croix -'), findsOneWidget);
    });

    testWidgets(
      '« Remplacer le fichier GPX » ouvre l\'éditeur sur le sélecteur',
      (WidgetTester tester) async {
        await pump(tester, route: managedRoute());

        await tester.tap(find.byKey(keys.routeManage.replaceGpx));
        await settle(tester);

        expect(find.text('éditeur col-de-la-croix replace'), findsOneWidget);
        // Rien n'a été supprimé ni envoyé.
        expect(routes.deleted, isEmpty);
      },
    );

    testWidgets(
      '« Dupliquer » demande le nom de la copie, puis ouvre son éditeur',
      (WidgetTester tester) async {
        await pump(tester, route: managedRoute());

        await tester.tap(find.byKey(keys.routeManage.duplicate));
        await settle(tester);
        final TextField field = tester.widget(
          find.byKey(keys.routeManage.duplicateName),
        );
        expect(field.controller!.text, startsWith('Copie de '));

        await tester.enterText(
          find.byKey(keys.routeManage.duplicateName),
          'Col, variante',
        );
        await tester.tap(find.byKey(keys.routeManage.duplicateSubmit));
        await settle(tester);

        expect(routes.duplicated, <String>[
          'n-peloton/col-de-la-croix:Col, variante',
        ]);
        expect(find.text('éditeur copie -'), findsOneWidget);

        // Le formulaire refermé, on est sur la fiche de la copie, pas sur
        // celle de l'original (docs/LEDGER_*.md MOB-186).
        router.pop();
        await settle(tester);
        expect(find.text('fiche copie'), findsOneWidget);
        expect(find.text('ouvrir'), findsNothing);
      },
    );

    testWidgets('la suppression demande confirmation, puis supprime', (
      WidgetTester tester,
    ) async {
      await pump(tester, route: managedRoute());

      await tester.tap(find.byKey(keys.routeManage.delete));
      await settle(tester);

      expect(find.text('Supprimer le parcours ?'), findsOneWidget);
      expect(
        find.textContaining('« Col de la Croix » disparaîtra des listes'),
        findsOneWidget,
      );
      expect(routes.deleted, isEmpty);

      await tester.tap(find.byKey(keys.profile.confirmDestructiveButton));
      await settle(tester);

      expect(routes.deleted, <String>['n-peloton/col-de-la-croix']);
      // Rien dessous : retour à la liste des parcours de l'équipe.
      expect(find.text('liste des parcours'), findsOneWidget);
    });

    testWidgets('la confirmation dit combien de sorties ou voyages invisibles '
        'utilisent le parcours, sans les nommer ; la suppression reste possible '
        '(API-250)', (WidgetTester tester) async {
      routes.hidden = 3;
      await pump(tester, route: managedRoute());

      await tester.tap(find.byKey(keys.routeManage.delete));
      await settle(tester);

      expect(
        find.textContaining('3 sorties ou voyages que vous ne voyez pas'),
        findsOneWidget,
      );

      await tester.tap(find.byKey(keys.profile.confirmDestructiveButton));
      await settle(tester);
      expect(routes.deleted, <String>['n-peloton/col-de-la-croix']);
    });

    testWidgets('un seul usage invisible : le singulier (API-250)', (
      WidgetTester tester,
    ) async {
      routes.hidden = 1;
      await pump(tester, route: managedRoute());
      await tester.tap(find.byKey(keys.routeManage.delete));
      await settle(tester);
      expect(
        find.textContaining('1 sortie ou voyage que vous ne voyez pas utilise'),
        findsOneWidget,
      );
    });

    testWidgets('usages illisibles : la suppression reste possible (API-250)', (
      WidgetTester tester,
    ) async {
      routes.hiddenFailure = StateError('réseau');
      await pump(tester, route: managedRoute());
      await tester.tap(find.byKey(keys.routeManage.delete));
      await settle(tester);
      expect(find.textContaining('que vous ne voyez pas'), findsNothing);
      await tester.tap(find.byKey(keys.profile.confirmDestructiveButton));
      await settle(tester);
      expect(routes.deleted, <String>['n-peloton/col-de-la-croix']);
    });

    testWidgets('aucun usage invisible : rien de plus (API-250)', (
      WidgetTester tester,
    ) async {
      await pump(tester, route: managedRoute());
      await tester.tap(find.byKey(keys.routeManage.delete));
      await settle(tester);
      expect(find.textContaining('que vous ne voyez pas'), findsNothing);
    });

    testWidgets('annuler la confirmation ne supprime rien', (
      WidgetTester tester,
    ) async {
      await pump(tester, route: managedRoute());

      await tester.tap(find.byKey(keys.routeManage.delete));
      await settle(tester);
      await tester.tap(find.text('Annuler'));
      await settle(tester);

      expect(routes.deleted, isEmpty);
      expect(find.text('liste des parcours'), findsNothing);
    });
  });
}
