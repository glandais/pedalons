import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/config/locale_context.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/rides/data/ride_repository.dart';
import 'package:pedalons/features/rides/domain/ride_removal.dart';
import 'package:pedalons/features/rides/presentation/widgets/ride_manage_menu.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/localization.dart';
import 'ride_fixtures.dart';

/// Supprimer ou dépublier une sortie à venir qui a des inscriptions : la
/// confirmation les compte et propose d'annuler plutôt (ledger `NOTIF-32`).
class _StubRides implements RideRepository {
  final List<String> calls = <String>[];

  @override
  Future<RideDto> changeStatus(
    String teamSlug,
    String rideSlug,
    Status status,
  ) async {
    calls.add('status ${status.json}');
    return fixtureRide().copyWith(status: status.json!);
  }

  @override
  Future<void> deleteRide(String teamSlug, String rideSlug) async =>
      calls.add('delete');

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// Une sortie publiée de demain, avec [count] inscriptions.
RideDto _upcoming(int count) {
  final RideDto ride = fixtureRide();
  final String start = DateTime.now()
      .add(const Duration(days: 1))
      .toUtc()
      .toIso8601String();
  return ride.copyWith(
    status: Status.published.json!,
    dateTime: start,
    permissions: ride.permissions.copyWith(canEdit: true, canDelete: true),
    groups: <RideGroupDto>[
      ride.groups.first.copyWith(startAt: start, countParticipants: count),
    ],
  );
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
    WidgetTester tester,
    RideManageAction action,
    int registered,
  ) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);

    final RideDto ride = _upcoming(registered);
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
                    child: const Text('ouvrir'),
                  ),
                ),
          ),
        ),
        GoRoute(
          path: '/:rest(.*)',
          builder: (BuildContext _, GoRouterState _) => const Scaffold(),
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
    await tester.pumpAndSettle();
  }

  for (final RideManageAction action in <RideManageAction>[
    RideManageAction.delete,
    RideManageAction.unpublish,
  ]) {
    testWidgets('${action.name} : compte les inscriptions et propose '
        'd’annuler', (WidgetTester tester) async {
      await open(tester, action, 3);

      expect(
        find.textContaining('3 personnes inscrites seront prévenues'),
        findsOneWidget,
      );
      expect(find.text('Garder la sortie'), findsOneWidget);
      await tester.tap(find.byKey(keys.profile.confirmAlternativeButton));
      await tester.pumpAndSettle();

      expect(rides.calls, <String>['status ${Status.cancelled.json}']);
    });
  }

  test('seuls les groupes pas encore partis comptent (ledger `API-343`)', () {
    final RideDto ride = _upcoming(2);
    final DateTime start = DateTime.parse(ride.dateTime);
    const Duration hour = Duration(hours: 1);
    const Duration half = Duration(minutes: 30);
    final RideDto two = ride.copyWith(
      groups: <RideGroupDto>[
        ride.groups.first.copyWith(
          startAt: start.subtract(hour).toIso8601String(),
          countParticipants: 2,
        ),
        ride.groups.first.copyWith(
          startAt: start.add(hour).toIso8601String(),
          countParticipants: 5,
        ),
      ],
    );
    expect(rideRegisteredToWarn(two, now: start.subtract(half)), 5);
    expect(rideRegisteredToWarn(two, now: start.add(hour)), 0);
    expect(rideRegisteredToWarn(ride.copyWith(status: Status.draft.json!)), 0);
  });

  testWidgets('sans inscription, la confirmation reste la simple', (
    WidgetTester tester,
  ) async {
    await open(tester, RideManageAction.delete, 0);

    expect(find.textContaining('inscrit'), findsNothing);
    expect(find.byKey(keys.profile.confirmAlternativeButton), findsNothing);
    await tester.tap(find.byKey(keys.profile.confirmDestructiveButton));
    await tester.pumpAndSettle();

    expect(rides.calls, <String>['delete']);
  });
}
