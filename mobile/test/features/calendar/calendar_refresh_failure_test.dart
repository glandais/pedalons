import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/calendar/presentation/pages/calendar_page.dart';
import 'package:pedalons/features/calendar/presentation/widgets/calendar_subscription_card.dart';
import 'package:pedalons/features/calendar/providers/calendar_month_provider.dart';
import 'package:pedalons/features/teams/providers/team_providers.dart';
import 'package:pedalons/keys.dart';

import '../../support/localization.dart';

/// Le calendrier global : un rafraîchissement raté garde le mois déjà lu et le
/// dit par un bandeau (docs/LEDGER_*.md MOB-298) ; un refus le remplace.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);

  Object? failWith;
  setUp(() => failWith = null);

  DioException status(int code) => DioException(
    requestOptions: RequestOptions(path: '/api/calendar/events'),
    type: DioExceptionType.badResponse,
    response: Response<Object?>(
      requestOptions: RequestOptions(path: '/api/calendar/events'),
      statusCode: code,
    ),
  );

  Future<void> settle(WidgetTester tester) async {
    for (int i = 0; i < 8; i++) {
      await tester.pump(const Duration(milliseconds: 50));
    }
  }

  Future<void> open(WidgetTester tester) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      SystemChannels.platform,
      (MethodCall call) async => null,
    );
    addTearDown(
      () => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform,
        null,
      ),
    );
    await tester.pumpWidget(
      ProviderScope(
        retry: (int _, Object _) => null,
        overrides: [
          calendarMonthProvider.overrideWith((ref, key) async {
            if (failWith case final Object error) throw error;
            return CalendarMonth.empty;
          }),
          calendarNextMonthWithEventsProvider.overrideWith(
            (ref, key) async => null,
          ),
          calendarTokenProvider.overrideWith(
            (ref) => Completer<CalendarTokenDto>().future,
          ),
          myTeamsProvider.overrideWith((ref) async => const <TeamDetailDto>[]),
        ],
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: const CalendarPage(),
        ),
      ),
    );
    await settle(tester);
  }

  void pull(WidgetTester tester) =>
      unawaited(tester.widget<PdlRefresh>(find.byType(PdlRefresh)).onRefresh());

  testWidgets('le mois reste, le bandeau part quand « Réessayer » aboutit', (
    WidgetTester tester,
  ) async {
    await open(tester);
    failWith = status(500);
    pull(tester);
    await settle(tester);
    expect(tester.takeException(), isNull);
    expect(find.byType(PdlMonthGrid), findsOneWidget);
    expect(find.byKey(keys.refreshFailure.banner), findsOneWidget);

    failWith = null;
    await tester.tap(find.byKey(keys.refreshFailure.retryButton));
    await settle(tester);
    expect(find.byType(PdlMonthGrid), findsOneWidget);
    expect(find.byKey(keys.refreshFailure.banner), findsNothing);
  });

  testWidgets('un refus remplace le mois, sans bandeau', (
    WidgetTester tester,
  ) async {
    await open(tester);
    failWith = status(403);
    pull(tester);
    await settle(tester);
    expect(find.byType(PdlMonthGrid), findsNothing);
    expect(find.byKey(keys.refreshFailure.banner), findsNothing);
  });
}
