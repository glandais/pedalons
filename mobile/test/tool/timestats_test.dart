import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

import '../../tool/src/timestats.dart';
import 'releve_exemple.dart';

/// Ledger `MOB-20` — la lecture d'un relevé et ses calculs. Les relevés sont
/// écrits d'après la source d'AOSP, pas pris sur un téléphone.
void main() {
  Couche lue(Map<int, int> cases, {int hz = 60}) =>
      lireReleve(releveExemple(cases, hz: hz)).single;

  group('un relevé entier', () {
    late List<Couche> couches;
    setUp(
      () => couches = lireReleve(
        File('test/tool/releves/defilement.txt').readAsStringSync(),
      ),
    );

    test('les blocs de même nom s\'additionnent, la section globale est '
        'laissée', () {
      expect(couches.map((Couche c) => c.images), <int>[400, 107, 4]);
    });

    test('la couche de l\'app qui a le plus d\'images, même si une autre app '
        'en a davantage', () {
      final Couche c = choisirCouche(couches, 'fr.pedalons.mobile');
      expect(c.nom, startsWith('SurfaceView[fr.pedalons.mobile/'));
      expect(
        c.nomStable,
        'SurfaceView[fr.pedalons.mobile/fr.pedalons.mobile.MainActivity]'
        '(BLAST)',
      );
      expect(
        couches.last.nomStable,
        'fr.pedalons.mobile/fr.pedalons.mobile.MainActivity',
      );
    });

    test('les valeurs calculées à la main', () {
      // 16 × 80 + 33 × 20 + 50 × 2 + 200 × 1 = 2240 ms pour 103 images ;
      // 1 × 80 + 2 × 20 + 3 × 2 + 12 × 1 = 138 périodes ;
      // 20 + 2 + 1 = 23 images en retard ; une pause à 250 et trois à 1000.
      final MesureFluidite m = choisirCouche(
        couches,
        'fr.pedalons.mobile',
      ).mesurer();
      expect(m.images, 103);
      expect(m.pauses, 4);
      expect(m.relevees, closeTo(45.982, 0.001));
      expect(m.corrigees, closeTo(44.783, 0.001));
      expect(m.partEnRetard, closeTo(0.2233, 0.0001));
    });
  });

  test('les cases sont les 85 d\'AOSP', () => expect(casesAosp.length, 85));

  test('60 Hz parfait : 62,5 relevées, 60 corrigées', () {
    final MesureFluidite m = lue(<int, int>{16: 600}).mesurer();
    expect(m.relevees, 62.5);
    expect(m.corrigees, 60);
    expect(m.partEnRetard, 0);
  });

  test('en retard à partir de 25 ms, pas à 24', () {
    expect(lue(<int, int>{16: 1, 24: 1}).mesurer().partEnRetard, 0);
    expect(lue(<int, int>{16: 1, 25: 1}).mesurer().partEnRetard, 0.5);
  });

  test('la case de 200 ms compte, celle de 250 est une pause', () {
    final MesureFluidite m = lue(<int, int>{200: 1, 250: 1}).mesurer();
    expect(m.images, 1);
    expect(m.pauses, 1);
    expect(m.relevees, 5);
  });

  test('un écran qui n\'est pas à 60 Hz n\'a pas de chiffre corrigé', () {
    expect(lue(<int, int>{11: 9}, hz: 90).mesurer().corrigees, isNull);
  });

  group('un relevé illisible est une erreur, jamais un zéro', () {
    final Matcher refuse = throwsA(isA<ReleveIllisible>());
    String fichier(String nom) =>
        File('test/tool/releves/$nom').readAsStringSync();

    test('vide', () => expect(() => lireReleve(' \n'), refuse));
    test(
      'sans histogramme de couche',
      () => expect(() => lireReleve(fichier('sans-image.txt')), refuse),
    );
    test('coupé au milieu de l\'histogramme', () {
      final String texte = releveExemple(<int, int>{16: 600});
      expect(
        () => lireReleve(texte.substring(0, texte.indexOf(' 500ms='))),
        refuse,
      );
    });
    test('coupé avant l\'histogramme', () {
      final String texte = releveExemple(<int, int>{16: 600});
      expect(
        () => lireReleve(texte.substring(0, texte.indexOf('0ms='))),
        refuse,
      );
    });
    test('sans couche de l\'app', () {
      expect(
        () => choisirCouche(
          lireReleve(fichier('sans-app.txt')),
          'fr.pedalons.mobile',
        ),
        refuse,
      );
    });
    test('rien que des pauses', () {
      expect(() => lue(<int, int>{1000: 4}).mesurer(), refuse);
    });
  });

  test('médiane et bornes', () {
    final Resume r = Resume(<double>[54, 50, 51]);
    expect((r.min, r.mediane, r.max), (50, 51, 54));
    expect(Resume(<double>[50, 52]).mediane, 51);
    expect(r.recouvre(Resume(<double>[54, 60])), isTrue);
    expect(r.recouvre(Resume(<double>[54.1, 60])), isFalse);
    expect(Resume(<double>[54.1, 60]).recouvre(r), isFalse);
  });
}
