import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/config/locale_context.dart';
import 'package:pedalons/config/paths.dart';
import 'package:pedalons/config/router.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/core/utils/push_location.dart';
import 'package:pedalons/features/auth/providers/auth_provider.dart';
import 'package:pedalons/features/profile/data/profile_repository.dart';
import 'package:pedalons/features/profile/presentation/pages/profile_devices_page.dart';
import 'package:pedalons/features/profile/presentation/widgets/authorized_applications_section.dart';
import 'package:pedalons/features/profile/presentation/widgets/connected_services_section.dart';
import 'package:pedalons/features/profile/presentation/widgets/paired_devices_section.dart';
import 'package:pedalons/features/profile/providers/gps_connect_origin_provider.dart';
import 'package:pedalons/features/teams/providers/team_access_probe.dart';
import 'package:pedalons/keys.dart';

import '../../support/auth_stub.dart';
import '../../support/localization.dart';

/// Ledger `MOB-203` : après « Connecter un compteur » ouvert depuis une sortie,
/// le retour ramène à la sortie, pas au Profil. Le routeur reprend la forme de
/// `config/router.dart` : un shell à onglets, la sortie sur le navigateur
/// racine.
void main() {
  setUpAll(() async {
    await loadTestTranslations();
    setCurrentLocale('fr');
  });

  late GlobalKey<NavigatorState> rootKey;

  GoRouter buildRouter() {
    rootKey = GlobalKey<NavigatorState>();
    Page<void> tab(String label) => NoTransitionPage<void>(child: Text(label));
    return GoRouter(
      navigatorKey: rootKey,
      initialLocation: Paths.home(),
      routes: <RouteBase>[
        StatefulShellRoute.indexedStack(
          builder: (c, s, shell) => Scaffold(body: shell),
          branches: <StatefulShellBranch>[
            StatefulShellBranch(
              routes: <RouteBase>[
                GoRoute(
                  path: Paths.home(),
                  pageBuilder: (c, s) => tab('accueil'),
                ),
              ],
            ),
            StatefulShellBranch(
              routes: <RouteBase>[
                GoRoute(
                  path: PathVariants.teams()['fr']!,
                  pageBuilder: (c, s) => tab('liste des équipes'),
                ),
                GoRoute(
                  path: PathVariants.team(':teamSlug')['fr']!,
                  pageBuilder: (c, s) => tab('équipe'),
                  routes: <RouteBase>[
                    GoRoute(
                      path: 'sorties/:rideSlug',
                      parentNavigatorKey: rootKey,
                      builder: (c, s) => const Scaffold(body: Text('sortie')),
                    ),
                  ],
                ),
              ],
            ),
            StatefulShellBranch(
              routes: <RouteBase>[
                GoRoute(
                  path: Paths.profile(),
                  pageBuilder: (c, s) => tab('profil'),
                ),
                GoRoute(
                  path: Paths.profileDevices(),
                  pageBuilder: (c, s) => NoTransitionPage<void>(
                    key: s.pageKey,
                    child: ProfileDevicesPage(
                      fromAuthorization: s.uri.queryParameters.containsKey(
                        'gps_connected',
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ],
    );
  }

  Future<GoRouter> pump(WidgetTester tester) async {
    final GoRouter router = buildRouter();
    addTearDown(router.dispose);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authProvider.overrideWith(
            (Ref ref) => StubAuthNotifier(ref, memberSignedIn),
          ),
          availableGpsProvider.overrideWith(
            (Ref ref) async => <GpsServiceType>[GpsServiceType.wahoo],
          ),
          profileRepositoryProvider.overrideWithValue(_Profile()),
          // L'équipe se consulte.
          teamAccessProbeProvider.overrideWithValue(
            (String teamSlug) async => true,
          ),
          pairedDevicesProvider.overrideWith(
            (Ref ref) async => <PairedDeviceDto>[],
          ),
          authorizedApplicationsProvider.overrideWith(
            (Ref ref) async => <AuthorizedApplicationDto>[],
          ),
        ],
        child: Consumer(
          builder: (BuildContext c, WidgetRef ref, _) {
            _ref = ref;
            return MaterialApp.router(
              theme: PedalonsTheme.build(Brightness.light),
              routerConfig: router,
            );
          },
        ),
      ),
    );
    await tester.pumpAndSettle();
    return router;
  }

  /// « Connecter un compteur » depuis la sortie, comme `GpsExportRunner`.
  Future<void> connectFromRide(WidgetTester tester, GoRouter router) async {
    router.go(Paths.team('vc'));
    await tester.pumpAndSettle();
    router.push(Paths.ride('vc', 'rando'));
    await tester.pumpAndSettle();
    expect(find.text('sortie').hitTestable(), findsOneWidget);
    pushLocation(
      rootKey.currentContext!,
      Paths.profileDevices(),
      onLeaving: (String left) =>
          _ref.read(gpsConnectOriginProvider.notifier).opening(left),
    );
    await tester.pumpAndSettle();
    expect(find.byKey(keys.profile.backButton), findsOneWidget);
  }

  testWidgets('la flèche de la page ramène à la sortie', (
    WidgetTester tester,
  ) async {
    final GoRouter router = await pump(tester);
    await connectFromRide(tester, router);

    await tester.tap(find.byKey(keys.profile.backButton));
    await tester.pumpAndSettle();

    expect(find.text('sortie').hitTestable(), findsOneWidget);
    expect(find.text('profil').hitTestable(), findsNothing);
    expect(_ref.read(gpsConnectOriginProvider), isNull);
  });

  testWidgets('le retour du système aussi', (WidgetTester tester) async {
    final GoRouter router = await pump(tester);
    await connectFromRide(tester, router);

    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();

    expect(find.text('sortie').hitTestable(), findsOneWidget);
  });

  /// « Connecter » Wahoo : l'autorisation part dans le navigateur.
  Future<void> authorize(WidgetTester tester) async {
    await tester.tap(find.text('Connecter').first);
    // Pas de `pumpAndSettle` : le bouton attend le navigateur, absent d'un test.
    await tester.pump();
    await tester.pump();
  }

  testWidgets('après l\'autorisation du service, qui rouvre une page neuve, '
      'le retour ramène encore à la sortie', (WidgetTester tester) async {
    final GoRouter router = await pump(tester);
    await connectFromRide(tester, router);
    await authorize(tester);

    // Le retour du navigateur, comme `_finishGpsConnection`.
    openWithHierarchy(router, '${Paths.profileDevices()}?gps_connected=wahoo');
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(keys.profile.backButton));
    await tester.pumpAndSettle();

    expect(find.text('sortie').hitTestable(), findsOneWidget);
    expect(_ref.read(gpsConnectOriginProvider), isNull);
  });

  testWidgets('une autorisation abandonnée ne détourne pas une ouverture '
      'depuis le Profil', (WidgetTester tester) async {
    final GoRouter router = await pump(tester);
    await connectFromRide(tester, router);
    await authorize(tester);

    router.go(Paths.profile());
    await tester.pumpAndSettle();
    router.push(Paths.profileDevices());
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(keys.profile.backButton));
    await tester.pumpAndSettle();

    expect(find.text('profil').hitTestable(), findsOneWidget);
    expect(_ref.read(gpsConnectOriginProvider), isNull);
  });

  testWidgets('ouverte depuis le Profil, la page y retourne comme avant', (
    WidgetTester tester,
  ) async {
    final GoRouter router = await pump(tester);
    router.go(Paths.profile());
    await tester.pumpAndSettle();
    router.push(Paths.profileDevices());
    await tester.pumpAndSettle();

    await tester.tap(find.byKey(keys.profile.backButton));
    await tester.pumpAndSettle();

    expect(find.text('profil').hitTestable(), findsOneWidget);
  });

  testWidgets('sans rien à retenir, l\'ouverture ne pose rien', (
    WidgetTester tester,
  ) async {
    final GoRouter router = await pump(tester);
    router.go(Paths.team('vc'));
    await tester.pumpAndSettle();
    // Depuis un onglet : push ordinaire, `onLeaving` n'est pas appelé.
    pushLocation(
      rootKey.currentContext!,
      Paths.profileDevices(),
      onLeaving: (String left) =>
          _ref.read(gpsConnectOriginProvider.notifier).opening(left),
    );
    await tester.pumpAndSettle();
    expect(_ref.read(gpsConnectOriginProvider), isNull);
  });
}

late WidgetRef _ref;

class _Profile implements ProfileRepository {
  @override
  Future<String> gpsConnectUrl(
    GpsServiceType service, {
    GpsConnectReturn returnTo = GpsConnectReturn.profile,
  }) async => 'https://wahoo.test/oauth';

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}
