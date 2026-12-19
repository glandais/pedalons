import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/config/locale_context.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/rides/data/ride_repository.dart';
import 'package:pedalons/features/rides/presentation/widgets/ride_manage_menu.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/localization.dart';
import 'ride_fixtures.dart';

/// « Supprimer définitivement » une sortie de la corbeille : confirmation
/// d'abord, un seul appel, puis retour à ce qui était dessous.
class _StubRides implements RideRepository {
  final List<String> purged = <String>[];

  @override
  Future<void> purgeRide(String teamSlug, String rideSlug) async =>
      purged.add('$teamSlug/$rideSlug');

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);

  late SharedPreferences prefs;
  late _StubRides rides;

  setUp(() async {
    setCurrentLocale('fr');
    SharedPreferences.setMockInitialValues(<String, Object>{});
    prefs = await SharedPreferences.getInstance();
    rides = _StubRides();
  });

  Future<void> open(WidgetTester tester) async {
    tester.view.physicalSize = const Size(1200, 2400);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);

    final RideDto ride = fixtureRide().copyWith(deleted: true);
    final GoRouter router = GoRouter(
      initialLocation: '/',
      routes: <RouteBase>[
        GoRoute(
          path: '/',
          builder: (BuildContext context, GoRouterState _) => Scaffold(
            body: Column(
              children: <Widget>[
                const Text('accueil'),
                TextButton(
                  onPressed: () => context.push('/fiche'),
                  child: const Text('ouvrir'),
                ),
              ],
            ),
          ),
        ),
        GoRoute(
          path: '/fiche',
          builder: (BuildContext _, GoRouterState _) => Consumer(
            builder: (BuildContext context, WidgetRef ref, Widget? _) =>
                Scaffold(
                  body: TextButton(
                    onPressed: () => runRideManageAction(
                      context,
                      ref,
                      ride,
                      RideManageAction.purge,
                    ),
                    child: const Text('effacer'),
                  ),
                ),
          ),
        ),
      ],
    );
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          sharedPreferencesProvider.overrideWithValue(prefs),
          rideRepositoryProvider.overrideWithValue(rides),
        ],
        child: MaterialApp.router(
          theme: PedalonsTheme.build(Brightness.light),
          routerConfig: router,
        ),
      ),
    );
    await tester.tap(find.text('ouvrir'));
    await settle(tester);
    await tester.tap(find.text('effacer'));
    await settle(tester);
  }

  testWidgets('annuler la confirmation n\'appelle rien', (
    WidgetTester tester,
  ) async {
    await open(tester);

    expect(find.text('Supprimer définitivement la sortie ?'), findsOneWidget);
    await tester.tap(find.text('Annuler'));
    await settle(tester);

    expect(rides.purged, isEmpty);
    expect(find.text('effacer'), findsOneWidget);
  });

  testWidgets('confirmer efface une fois, puis revient en arrière', (
    WidgetTester tester,
  ) async {
    await open(tester);

    await tester.tap(find.byKey(keys.profile.confirmDestructiveButton));
    await settle(tester);

    expect(rides.purged, hasLength(1));
    expect(find.text('accueil'), findsOneWidget);
    expect(find.text('effacer'), findsNothing);
  });
}

Future<void> settle(WidgetTester tester) async {
  for (int i = 0; i < 16; i++) {
    await tester.pump(const Duration(milliseconds: 50));
  }
}
