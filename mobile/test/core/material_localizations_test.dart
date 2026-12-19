import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/app.dart';

/// MOB-149 : les libellés Material viennent des délégués de `material_ui`,
/// passés par [appLocalizationDelegates], jamais de ceux du SDK que rend
/// `context.localizationDelegates` d'easy_localization.
void main() {
  testWidgets('les délégués de l\'app donnent des libellés Material français', (
    tester,
  ) async {
    late BuildContext captured;
    await tester.pumpWidget(
      MaterialApp(
        locale: const Locale('fr'),
        supportedLocales: const <Locale>[Locale('en'), Locale('fr')],
        localizationsDelegates: appLocalizationDelegates(
          const _NoTranslations(),
        ),
        home: Builder(
          builder: (BuildContext context) {
            captured = context;
            return const SizedBox();
          },
        ),
      ),
    );
    await tester.pump();
    expect(MaterialLocalizations.of(captured).cancelButtonLabel, 'Annuler');
    expect(MaterialLocalizations.of(captured).copyButtonLabel, 'Copier');
  });

  test('aucun fichier de lib/ ne lit context.localizationDelegates', () {
    final List<String> offenders = Directory('lib')
        .listSync(recursive: true)
        .whereType<File>()
        .where((File f) => f.path.endsWith('.dart'))
        .where(
          (File f) => RegExp(r'\.localizationDelegates\b')
              .hasMatch(f.readAsStringSync().replaceAll(RegExp(r'//.*'), '')),
        )
        .map((File f) => f.path)
        .toList();
    expect(offenders, isEmpty);
  });
}

/// Tient la place du délégué d'easy_localization, que ce test ne monte pas.
class _NoTranslations extends LocalizationsDelegate<Object> {
  const _NoTranslations();

  @override
  bool isSupported(Locale locale) => true;

  @override
  Future<Object> load(Locale locale) async => Object();

  @override
  bool shouldReload(_NoTranslations old) => false;
}
