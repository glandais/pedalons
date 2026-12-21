import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

/// Ledger `MOB-22` : `pdl_icons.dart` est le seul fichier de `lib/` qui nomme
/// `Icons.*` — un écran prend son icône dans `PdlIcons`, pour que changer de
/// jeu d'icônes ne touche qu'un fichier. Le code généré (`lib/api/generated`)
/// est hors de la règle.
void main() {
  test('aucun fichier de lib/ ne nomme Icons.* hors de pdl_icons.dart', () {
    final RegExp named = RegExp(r'(?<![A-Za-z])Icons\.[a-z]');
    final List<String> offenders = <String>[];
    for (final FileSystemEntity entity in Directory(
      'lib',
    ).listSync(recursive: true)) {
      if (entity is! File || !entity.path.endsWith('.dart')) continue;
      final String path = entity.path;
      if (path.startsWith('lib/api/generated') ||
          path.endsWith('core/theme/pdl_icons.dart')) {
        continue;
      }
      final List<String> lines = entity.readAsLinesSync();
      for (int i = 0; i < lines.length; i++) {
        final String line = lines[i].trimLeft();
        if (line.startsWith('//')) continue;
        if (named.hasMatch(line)) offenders.add('$path:${i + 1}');
      }
    }
    expect(
      offenders,
      isEmpty,
      reason: 'Prendre l\'icône dans PdlIcons (core/theme/pdl_icons.dart).',
    );
  });
}
