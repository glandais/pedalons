import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/calendar/presentation/pages/calendar_page.dart';
import 'package:pedalons/features/calendar/presentation/widgets/calendar_subscription_card.dart';
import 'package:pedalons/features/calendar/providers/calendar_month_provider.dart';
import 'package:pedalons/features/teams/providers/team_providers.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/localization.dart';

CalendarEventDto _ride(int day) => CalendarEventDto(
  timezone: 'Europe/Paris',
  id: 'ride-$day',
  title: 'Sortie du $day',
  start: '2027-03-${day.toString().padLeft(2, '0')}T08:00:00Z',
  allDay: false,
  type: 'RIDE',
  teamSlug: 'n-peloton',
  teamName: 'N-Peloton',
  entitySlug: 'sortie-$day',
  registered: false,
  status: 'PUBLISHED',
  finished: false,
);

/// Toucher un jour de la grille, sur un téléphone : la liste du jour ne doit
/// pas rester cachée sous la grille dépliée (Agenda d'équipe sur Pixel,
/// ledger `MOB-205`). Le jour qui a des événements replie la grille, épinglée,
/// et amène la liste à lui ; un jour vide ne change rien ; la poignée rouvre.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);

  Future<void> open(WidgetTester tester) async {
    // Un téléphone court : la grille dépliée laisse peu de place à la liste.
    // Le dernier jour du mois qui porte une sortie ne laisse presque rien à
    // défiler, donc le défilement seul ne replie pas la grille : c'est le
    // défaut relevé sur Pixel (sans le repli, ces tests échouent).
    tester.view.physicalSize = const Size(400, 640);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    SharedPreferences.setMockInitialValues(<String, Object>{});
    final SharedPreferences prefs = await SharedPreferences.getInstance();
    final ProviderContainer container = ProviderContainer(
      overrides: [
        sharedPreferencesProvider.overrideWithValue(prefs),
        calendarMonthKeyProvider.overrideWith(
          (ref, teamSlug) =>
              CalendarMonthKey(year: 2027, month: 3, teamSlug: teamSlug),
        ),
        calendarMonthProvider.overrideWith(
          (ref, key) async => CalendarMonth.fromEvents(<CalendarEventDto>[
            for (final int day in <int>[3, 8, 12, 17, 22, 26]) _ride(day),
          ]),
        ),
        calendarNextMonthWithEventsProvider.overrideWith(
          (ref, key) async => null,
        ),
        calendarTokenProvider.overrideWith(
          (ref) => Completer<CalendarTokenDto>().future,
        ),
        myTeamsProvider.overrideWith((ref) async => <TeamDetailDto>[]),
      ],
    );
    addTearDown(container.dispose);
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: const Scaffold(body: CalendarPage(embedded: true)),
        ),
      ),
    );
    await tester.pump();
    await tester.pump();
  }

  Future<void> settle(WidgetTester tester) async {
    for (int i = 0; i < 10; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
  }

  Finder dayCell(int day) => find.descendant(
    of: find.byType(PdlMonthGrid),
    matching: find.text('$day'),
  );

  Finder handle(String key) => find.bySemanticsLabel(key);

  testWidgets('toucher un jour qui porte une sortie replie la grille et '
      'montre la sortie', (WidgetTester tester) async {
    await open(tester);
    expect(handle('Replier le mois'), findsOneWidget);

    await tester.tap(dayCell(26));
    await settle(tester);

    expect(handle('Déplier le mois'), findsOneWidget);
    expect(
      find.byKey(keys.calendar.agendaCard('sortie-26')).hitTestable(),
      findsOneWidget,
    );
  });

  testWidgets('toucher un jour vide laisse la grille dépliée', (
    WidgetTester tester,
  ) async {
    await open(tester);

    await tester.tap(dayCell(10));
    await settle(tester);

    expect(handle('Replier le mois'), findsOneWidget);
    expect(dayCell(10).hitTestable(), findsOneWidget);
  });

  testWidgets('après le repli, la poignée rouvre la grille', (
    WidgetTester tester,
  ) async {
    await open(tester);
    await tester.tap(dayCell(26));
    await settle(tester);
    expect(handle('Déplier le mois'), findsOneWidget);

    await tester.tap(handle('Déplier le mois'));
    await settle(tester);

    expect(handle('Replier le mois'), findsOneWidget);
    expect(dayCell(10).hitTestable(), findsOneWidget);
  });
}
