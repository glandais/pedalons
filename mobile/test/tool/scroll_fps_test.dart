import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

import '../../tool/scroll_fps.dart';
import 'releve_exemple.dart';

/// Ledger `MOB-20` — la commande, contre un faux adb.
class _FauxAdb {
  final List<String> appels = <String>[];
  String taille = 'Physical size: 1080x2400\n';
  List<String> focus = <String>['fr.pedalons.mobile/.MainActivity'];
  String journal = 'I flutter : PDL_BLUR=blur\n';
  String releve = releveExemple(<int, int>{16: 600});
  String nuit = 'yes';
  String modele = 'Pixel 6a';

  /// Appelé avant chaque commande : pour échouer ou interrompre.
  void Function(String commande)? avant;

  int _focusLus = 0;

  Future<String> call(List<String> arguments) async {
    expect(arguments.take(3), <String>['-s', 'SERIE', 'shell']);
    final String c = arguments.skip(3).join(' ');
    appels.add(c);
    avant?.call(c);
    if (c == 'dumpsys window') {
      final String f =
          focus[_focusLus < focus.length ? _focusLus : focus.length - 1];
      _focusLus++;
      return '  mCurrentFocus=null\n  mCurrentFocus=Window{1a2b3c u0 $f}\r\n';
    }
    return switch (c) {
      'pidof fr.pedalons.mobile' => '4242\n',
      'logcat -d --pid=4242' => journal,
      'wm size' => taille,
      'dumpsys battery' => '  level: 87\n  temperature: 291\n',
      'cmd uimode night' => 'Night mode: $nuit\n',
      'getprop ro.product.model' => '$modele\n',
      'getprop ro.build.version.release' => '17\n',
      'dumpsys SurfaceFlinger --timestats -dump' => releve,
      _ => '',
    };
  }

  List<String> get gestes =>
      appels.where((String c) => c.startsWith('input')).toList();
}

const String _enable = 'dumpsys SurfaceFlinger --timestats -clear -enable';
const String _dump = 'dumpsys SurfaceFlinger --timestats -dump';
const String _disable = 'dumpsys SurfaceFlinger --timestats -disable';
const String _bas = 'input swipe 540 1700 540 700 300';
const String _haut = 'input swipe 540 700 540 1700 300';

void main() {
  late Directory dossier;
  late _FauxAdb adb;
  late List<Duration> attentes;
  late StringBuffer sortie;
  late StringBuffer erreurs;
  late Interruption interruption;

  setUp(() {
    dossier = Directory.systemTemp.createTempSync('mob20');
    addTearDown(() => dossier.deleteSync(recursive: true));
    adb = _FauxAdb();
    attentes = <Duration>[];
    sortie = StringBuffer();
    erreurs = StringBuffer();
    interruption = Interruption();
  });

  Future<int> lancer(List<String> args) => executer(
    args,
    adb: adb.call,
    attendre: (Duration d) async => attentes.add(d),
    maintenant: () => DateTime(2026, 12, 26, 8),
    sortie: sortie,
    erreurs: erreurs,
    dossierParDefaut: dossier.path,
    interruption: interruption,
  );

  Future<int> mesurer({
    String build = 'blur',
    String ecran = 'agenda',
    List<String> plus = const <String>[],
  }) => lancer(<String>[
    'mesurer',
    '--appareil',
    'SERIE',
    '--build',
    build,
    '--ecran=$ecran',
    ...plus,
  ]);

  List<String> fichiers() =>
      dossier
          .listSync()
          .map((FileSystemEntity f) => f.uri.pathSegments.last)
          .toList()
        ..sort();

  group('mesurer', () {
    test('passage à blanc, retour, puis douze balayages entre -enable et '
        '-dump', () async {
      expect(await mesurer(), 0, reason: '$erreurs');
      final int debut = adb.appels.indexOf(_bas);
      expect(adb.appels.sublist(debut), <String>[
        for (int i = 0; i < 12; i++) _bas,
        for (int i = 0; i < 12; i++) _haut,
        _enable,
        for (int i = 0; i < 12; i++) _bas,
        _dump,
        _disable,
        'dumpsys window',
      ]);
      expect(attentes, <Duration>[
        for (int i = 0; i < 24; i++) const Duration(seconds: 1),
        const Duration(seconds: 3),
        for (int i = 0; i < 12; i++) const Duration(seconds: 1),
      ]);
      expect('$sortie', contains('62,5 images/s relevées, 60,0 corrigées'));
    });

    test('ne change aucun réglage du téléphone', () async {
      await mesurer();
      expect(
        adb.appels.where(
          (String c) => RegExp(
            r'^(settings|svc|am|pm|setprop)\b|wm size .|night (yes|no)',
          ).hasMatch(c),
        ),
        isEmpty,
      );
    });

    test('le relevé brut et les conditions, numérotés sans écraser', () async {
      await mesurer();
      await mesurer();
      expect(fichiers(), <String>[
        'agenda-blur-01.json',
        'agenda-blur-01.txt',
        'agenda-blur-02.json',
        'agenda-blur-02.txt',
      ]);
      expect(
        File('${dossier.path}/agenda-blur-01.txt').readAsStringSync(),
        adb.releve,
      );
      expect(
        jsonDecode(
          File('${dossier.path}/agenda-blur-02.json').readAsStringSync(),
        ),
        <String, Object?>{
          'ecran': 'agenda',
          'build': 'blur',
          'numero': 2,
          'date': '2026-12-26T08:00:00.000',
          'variante_lue': 'blur',
          'gestes': '12 × 540 1700 540 700 300',
          'taille': '1080x2400',
          'frequence': '60',
          'modele': 'Pixel 6a',
          'android': '17',
          'batterie': 87,
          'temperature': 29.1,
          'theme': 'yes',
          'couche': null,
          'brut': 'agenda-blur-02.txt',
        },
      );
    });

    test('gestes à l\'échelle de la taille imposée', () async {
      adb.taille = 'Physical size: 1080x2400\nOverride size: 720x1600\n';
      await mesurer();
      expect(adb.gestes.first, 'input swipe 360 1133 360 467 300');
    });

    test('--alterner : un sur deux vers le haut, retour d\'autant', () async {
      await mesurer(plus: <String>['--alterner']);
      expect(adb.gestes.take(12), <String>[
        for (int i = 0; i < 6; i++) ...<String>[_bas, _haut],
      ]);
      expect(adb.gestes.skip(12).take(6), everyElement(_haut));
      expect(adb.gestes, hasLength(12 + 6 + 12));
    });

    test('sans --appareil : refus avant tout appel', () async {
      expect(
        await lancer(<String>[
          'mesurer',
          '--build',
          'blur',
          '--ecran',
          'agenda',
        ]),
        1,
      );
      expect('$erreurs', contains('--appareil'));
      expect(adb.appels, isEmpty);
    });

    test('un nom qui sortirait du dossier est refusé', () async {
      expect(await mesurer(ecran: '../agenda'), 1);
      expect(adb.appels, isEmpty);
    });

    test('une autre app au premier plan : aucun geste', () async {
      adb.focus = <String>['com.android.launcher/.Launcher'];
      expect(await mesurer(), 1);
      expect(adb.gestes, isEmpty);
      expect('$erreurs', contains('com.android.launcher'));
    });

    test('l\'app perd le premier plan : rien d\'enregistré', () async {
      adb.focus.add('NotificationShade');
      expect(await mesurer(), 1);
      expect(adb.appels, contains(_disable));
      expect(fichiers(), isEmpty);
    });

    test('variante contredite : aucun geste', () async {
      expect(await mesurer(build: 'opaque'), 1);
      expect(adb.gestes, isEmpty);
      expect('$erreurs', contains('« blur », pas « opaque »'));
    });

    test('la dernière ligne du journal compte', () async {
      adb.journal = 'PDL_BLUR=blur\nPDL_BLUR=grouped\n';
      expect(await mesurer(build: 'grouped'), 0);
    });

    test('journal muet : mesuré, averti, noté non vérifié', () async {
      adb.journal = '';
      expect(await mesurer(), 0);
      expect('$sortie', contains('non vérifiée'));
      await lancer(<String>['analyser']);
      expect('$sortie', contains('| blur (non vérifié : 1) |'));
    });

    test(
      '« avant » n\'annonce aucune variante : refus s\'il y en a une',
      () async {
        expect(await mesurer(build: 'avant'), 1);
        expect(adb.gestes, isEmpty);
        adb.journal = '';
        expect(await mesurer(build: 'avant'), 0);
      },
    );

    test('un nom de build libre : la variante lue est affichée', () async {
      expect(await mesurer(build: 'essai'), 0);
      expect('$sortie', contains('Variante lue dans le journal : blur'));
    });

    test('thème sombre automatique : aucun geste', () async {
      adb.nuit = 'auto';
      expect(await mesurer(), 1);
      expect(adb.gestes, isEmpty);
    });

    for (final String etape in <String>[_enable, _bas, _dump]) {
      test('« $etape » échoue pendant la série : relevé coupé', () async {
        bool active = false;
        adb.avant = (String c) {
          if (c == _enable) active = true;
          if (active && c == etape) throw Refus('device offline');
        };
        expect(await mesurer(), 1);
        expect(adb.appels.last, _disable);
        expect(fichiers(), isEmpty);
      });
    }

    test('interrompu pendant la série : relevé coupé, rien d\'enregistré, '
        'plus aucun geste', () async {
      adb.avant = (String c) {
        if (c == _enable) interruption.demandee = true;
      };
      expect(await mesurer(), 1);
      expect(adb.appels.last, _disable);
      expect(adb.gestes, hasLength(24));
      expect(fichiers(), isEmpty);
    });

    test('un relevé illisible est gardé, hors des séries', () async {
      adb.releve = 'format inconnu';
      expect(await mesurer(), 1);
      expect(fichiers(), <String>['agenda-blur-01-illisible.txt']);
      expect(await lancer(<String>['analyser']), 1);
      expect('$erreurs', contains('Aucune série'));
    });
  });

  group('analyser', () {
    /// Une série dont toutes les images durent [ms].
    Future<void> serie(String build, int ms, {String ecran = 'agenda'}) async {
      adb
        ..journal = 'PDL_BLUR=$build'
        ..releve = releveExemple(<int, int>{ms: 100});
      expect(
        await mesurer(build: build, ecran: ecran),
        0,
        reason: '$erreurs',
      );
    }

    test('médiane, bornes, et intervalles séparés', () async {
      // 1000 / 20, 21, 22 = 50 ; 47,6 ; 45,5.
      for (final int ms in <int>[20, 22, 21]) {
        await serie('blur', ms);
      }
      // 1000 / 16, 17, 18 = 62,5 ; 58,8 ; 55,6.
      for (final int ms in <int>[16, 18, 17]) {
        await serie('opaque', ms);
      }
      sortie.clear();
      expect(await lancer(<String>['analyser']), 0, reason: '$erreurs');
      expect('$sortie', contains('| blur | 3 | 47,6 (45,5 – 50,0) |'));
      expect('$sortie', contains('| opaque | 3 | 58,8 (55,6 – 62,5) |'));
      expect(
        '$sortie',
        contains(
          'intervalles séparés, +11,2 images/s relevées de blur à opaque',
        ),
      );
    });

    test('intervalles qui se recouvrent : non concluant', () async {
      for (final int ms in <int>[20, 21, 22]) {
        await serie('blur', ms);
        await serie('grouped', ms - 2);
      }
      await lancer(<String>['analyser']);
      expect('$sortie', contains('les intervalles se recouvrent'));
      expect('$sortie', isNot(contains('intervalles séparés')));
    });

    test('moins de trois séries : non concluant', () async {
      for (final int ms in <int>[20, 21, 22]) {
        await serie('blur', ms);
      }
      await serie('opaque', 16);
      await serie('opaque', 16);
      await lancer(<String>['analyser']);
      expect('$sortie', contains('non concluant, moins de 3 séries'));
    });

    for (final (String quoi, void Function(_FauxAdb) change)
        in <(String, void Function(_FauxAdb))>[
          ('gestes', (_FauxAdb a) => a.taille = 'Physical size: 720x1600'),
          (
            'fréquence',
            (_FauxAdb a) => a.releve = releveExemple(<int, int>{11: 9}, hz: 90),
          ),
          ('thème', (_FauxAdb a) => a.nuit = 'no'),
          ('téléphone', (_FauxAdb a) => a.modele = 'Autre'),
          (
            'couche',
            (_FauxAdb a) => a.releve = releveExemple(<int, int>{
              16: 9,
            }, couche: 'Carte fr.pedalons.mobile#3'),
          ),
        ]) {
      test('conditions différentes ($quoi) : refus, sans tableau', () async {
        await mesurer();
        change(adb);
        await mesurer();
        sortie.clear();
        expect(await lancer(<String>['analyser']), 1);
        expect('$erreurs', contains(quoi));
        expect('$sortie', isEmpty);
      });
    }

    test('un build libre qui mêle deux variantes : refus', () async {
      await mesurer(build: 'essai');
      adb.journal = 'PDL_BLUR=grouped';
      await mesurer(build: 'essai');
      expect(await lancer(<String>['analyser']), 1);
      expect('$erreurs', contains('mêle deux variantes'));
    });

    test('deux écrans, deux tableaux ; --ecran n\'en garde qu\'un', () async {
      await serie('blur', 16);
      adb.taille = 'Physical size: 720x1600';
      await serie('blur', 16, ecran: 'voyage');
      sortie.clear();
      expect(await lancer(<String>['analyser']), 0);
      expect('$sortie', allOf(contains('## agenda'), contains('## voyage')));
      sortie.clear();
      expect(await lancer(<String>['analyser', '--ecran', 'voyage']), 0);
      expect('$sortie', isNot(contains('## agenda')));
    });

    test('aucune série : erreur', () async {
      expect(await lancer(<String>['analyser']), 1);
      expect('$erreurs', contains('Aucune série'));
    });
  });
}
