import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/features/routes/domain/route_climbs.dart';

import '../../../support/localization.dart';

/// Le nom d'une montée selon la langue (docs/LEDGER_*.md WEB-367).
ClimbDto climb({String? name, String? place, String? kind}) => ClimbDto(
  startDistance: 0,
  endDistance: 1000,
  elevationGain: 100,
  averageGradient: 6,
  maxGradient: 10,
  parts: const <ClimbPartDto>[],
  name: name,
  namePlace: place,
  nameKind: kind,
);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('en anglais', () {
    setUpAll(() => loadTestTranslations(languageCode: 'en'));
    tearDownAll(loadTestTranslations);

    test('« Climb to X » quand le lieu et le type sont là', () {
      expect(
        climbDisplayName(
          climb(
            name: 'Côte du Moucherotte',
            place: 'Le Moucherotte',
            kind: 'COTE',
          ),
          number: 2,
        ),
        'Climb to Le Moucherotte',
      );
    });

    test('un col, un sommet pris tel quel : le nom tel quel', () {
      expect(
        climbDisplayName(climb(name: 'Col du Galibier'), number: 1),
        'Col du Galibier',
      );
    });

    test('sans nom : « Climb N »', () {
      expect(climbDisplayName(climb(), number: 3), 'Climb 3');
    });
  });

  group('en français', () {
    setUpAll(loadTestTranslations);

    test('le nom tel que l\'API l\'écrit', () {
      expect(
        climbDisplayName(
          climb(name: 'Côte de Meylan', place: 'Meylan', kind: 'COTE'),
          number: 1,
        ),
        'Côte de Meylan',
      );
    });

    test('sans nom : « Montée N »', () {
      expect(climbDisplayName(climb(), number: 3), 'Montée 3');
    });
  });
}
