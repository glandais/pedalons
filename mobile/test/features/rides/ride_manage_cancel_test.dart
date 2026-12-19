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

/// « Annuler la sortie ? » : le bouton qui ferme dit « Garder la sortie »,
/// jamais « Annuler » à côté de « Annuler la sortie » (ledger `MOB-206`).
class _StubRides implements RideRepository {
  final List<String> statuses = <String>[];

  @override
  Future<RideDto> changeStatus(
    String teamSlug,
    String rideSlug,
    Status status,
  ) async {
    statuses.add('$rideSlug ${status.json}');
    return fixtureRide().copyWith(status: status.json!);
  }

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

  Future<void> open(
    WidgetTester tester, {
    RideManageAction action = RideManageAction.cancel,
  }) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);

    final RideDto ride = fixtureRide();
    final GoRouter router = GoRouter(
      initialLocation: '/',
      routes: <RouteBase>[
        GoRoute(
          path: '/',
          builder: (BuildContext _, GoRouterState _) => Consumer(
            builder: (BuildContext context, WidgetRef ref, Widget? _) =>
                Scaffold(
                  body: TextButton(
                    onPressed: () =>
                        runRideManageAction(context, ref, ride, action),
                    child: const Text('annuler la sortie'),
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
    await tester.tap(find.text('annuler la sortie'));
    await settle(tester);
  }

  testWidgets('« Garder la sortie » ferme sans rien appeler', (
    WidgetTester tester,
  ) async {
    await open(tester);

    expect(find.text('Annuler la sortie ?'), findsOneWidget);
    expect(find.text('Annuler la sortie'), findsOneWidget);
    expect(find.text('Annuler'), findsNothing);
    await tester.tap(find.text('Garder la sortie'));
    await settle(tester);

    expect(find.text('Annuler la sortie ?'), findsNothing);
    expect(rides.statuses, isEmpty);
  });

  testWidgets('« Annuler la sortie » annule une fois', (
    WidgetTester tester,
  ) async {
    await open(tester);

    await tester.tap(find.byKey(keys.profile.confirmDestructiveButton));
    await settle(tester);

    expect(rides.statuses, hasLength(1));
    expect(rides.statuses.single, endsWith('CANCELLED'));
  });

  // Sans republier aussitôt : on relit d'abord (docs/LEDGER_*.md MOB-278).
  testWidgets('« Rétablir » rend un brouillon', (WidgetTester tester) async {
    await open(tester, action: RideManageAction.reinstate);

    expect(rides.statuses.single, endsWith('DRAFT'));
    expect(find.text('Sortie rétablie, en brouillon'), findsOneWidget);
  });
}

Future<void> settle(WidgetTester tester) async {
  for (int i = 0; i < 8; i++) {
    await tester.pump(const Duration(milliseconds: 50));
  }
}
