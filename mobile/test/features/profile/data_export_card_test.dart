import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/profile/presentation/widgets/data_and_account_section.dart';

import '../../support/localization.dart';

/// MOB-32 — la carte « Vos données » lit les statuts du contrat.
///
/// Elle comparait à `COMPLETED`, statut que `UserExportStatus` n'a pas : un
/// export `READY` restait « En préparation… » pour toujours.
void main() {
  setUpAll(loadTestTranslations);

  Future<void> pumpCard(WidgetTester tester, UserExportDto? export) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [latestExportProvider.overrideWith((ref) async => export)],
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: const Scaffold(body: DataExportCard()),
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  UserExportDto exportWith(
    String status, {
    String? expiresAt,
    String? emailStatus,
  }) => UserExportDto(
    id: 'e1',
    status: status,
    requestedAt: '2026-09-01T10:00:00Z',
    expiresAt: expiresAt,
    emailStatus: emailStatus,
  );

  // WEB-399 — ce que la carte dit de l'e-mail qui porte le lien.
  UserExportDto readyWith(String emailStatus) => exportWith(
    'READY',
    expiresAt: '2026-10-08T10:00:00Z',
    emailStatus: emailStatus,
  );

  testWidgets('READY et e-mail parti : la date de validité', (
    WidgetTester tester,
  ) async {
    await pumpCard(tester, readyWith('SENT'));

    expect(find.textContaining('Prêt · valable jusqu'), findsOneWidget);
  });

  testWidgets('READY et e-mail en attente : il n\'est pas encore parti', (
    WidgetTester tester,
  ) async {
    await pumpCard(tester, readyWith('PENDING'));

    expect(find.textContaining('pas encore parti'), findsOneWidget);
    expect(find.textContaining('valable jusqu'), findsNothing);
  });

  testWidgets('READY et e-mail abandonné : le dire, et redemander', (
    WidgetTester tester,
  ) async {
    await pumpCard(tester, readyWith('ABANDONED'));

    expect(find.textContaining('n\'a pas pu être envoyé'), findsOneWidget);
    expect(find.textContaining('valable jusqu'), findsNothing);
    expect(find.textContaining('se trouve dans ce message'), findsNothing);
    final PdlButton button = tester.widget<PdlButton>(find.byType(PdlButton));
    expect(button.label, 'Nouvel export');
    expect(button.onPressed, isNotNull);
    expect(button.loading, isFalse);
  });

  testWidgets('un export READY est prêt, avec sa date de fin', (
    WidgetTester tester,
  ) async {
    await pumpCard(
      tester,
      exportWith('READY', expiresAt: '2026-10-08T10:00:00Z'),
    );

    expect(find.textContaining('Prêt · valable jusqu'), findsOneWidget);
    expect(find.text('En préparation…'), findsNothing);
    expect(find.text('Nouvel export'), findsOneWidget);
  });

  testWidgets('un export EXPIRED le dit, et propose un nouvel export', (
    WidgetTester tester,
  ) async {
    await pumpCard(tester, exportWith('EXPIRED'));

    expect(
      find.text('Expiré · vous pouvez en demander un nouveau'),
      findsOneWidget,
    );
    expect(find.text('Nouvel export'), findsOneWidget);
  });

  testWidgets('un export PROCESSING est en préparation', (
    WidgetTester tester,
  ) async {
    await pumpCard(tester, exportWith('PROCESSING'));

    expect(find.text('En préparation…'), findsOneWidget);
    expect(find.text('Demander mes données'), findsOneWidget);
  });

  testWidgets('sans export, rien n\'a été demandé', (
    WidgetTester tester,
  ) async {
    await pumpCard(tester, null);

    expect(find.text('Jamais demandé'), findsOneWidget);
  });
}
