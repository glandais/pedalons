// Mesure la fluidité d'un défilement sur un téléphone Android, et compare les
// builds (ledger `MOB-20`, mode d'emploi dans `docs/ledger/MOB/MOB-20.md`).
//
//   dart tool/scroll_fps.dart mesurer --appareil <série> --build blur --ecran agenda
//   dart tool/scroll_fps.dart analyser
//
// `mesurer` fait une seule série : le protocole alterne les builds, pour que
// l'échauffement du téléphone ne passe pas pour l'effet d'une variante.
import 'dart:convert';
import 'dart:io';

import 'src/timestats.dart';

const String paquet = 'fr.pedalons.mobile';

/// Les variantes que l'app annonce au démarrage par la ligne `PDL_BLUR=<nom>`
/// (`lib/main.dart`). Un autre nom de build est libre.
const Set<String> variantes = <String>{'blur', 'opaque', 'grouped'};

/// Le nom réservé au commit d'avant les corrections de `MOB-20`, qui n'annonce
/// aucune variante.
const String buildAvant = 'avant';

const int nombreDeBalayages = 12;
const int seriesRequises = 3;

const String usage =
    '''
Mesurer une série, l'écran à mesurer déjà ouvert en haut de page :
  dart tool/scroll_fps.dart mesurer --appareil <série> --build <nom> --ecran <nom>
    --appareil   numéro de série, colonne de gauche de « adb devices »
    --build      blur, opaque, grouped, avant (vérifiés dans le journal), ou un
                 nom libre
    --ecran      nom libre : agenda, voyage…
    --alterner   un balayage vers le bas, un vers le haut : pour une page courte

Comparer les séries enregistrées :
  dart tool/scroll_fps.dart analyser [--ecran <nom>]

Options communes :
    --couche     texte à chercher dans le nom de la couche ($paquet)
    --dossier    où sont les séries (.dart_tool/mob20/mesures)

Noms : minuscules sans accent, chiffres et tirets.''';

/// Une erreur prévue : un message, pas de pile.
class Refus implements Exception {
  Refus(this.message);

  final String message;

  @override
  String toString() => message;
}

/// Lance adb et rend sa sortie standard ; lève [Refus] s'il échoue.
typedef Adb = Future<String> Function(List<String> arguments);

Future<void> main(List<String> args) async {
  final Interruption interruption = Interruption();
  final List<dynamic> ecoutes = <dynamic>[
    for (final ProcessSignal s in <ProcessSignal>[
      ProcessSignal.sigint,
      if (!Platform.isWindows) ProcessSignal.sigterm,
    ])
      s.watch().listen((_) => interruption.demandee = true),
  ];
  exitCode = await executer(
    args,
    adb: _adb,
    attendre: Future<void>.delayed,
    maintenant: DateTime.now,
    sortie: stdout,
    erreurs: stderr,
    dossierParDefaut: Platform.script
        .resolve('../.dart_tool/mob20/mesures')
        .toFilePath(),
    interruption: interruption,
  );
  for (final dynamic e in ecoutes) {
    await e.cancel();
  }
}

/// Un Ctrl-C ne tue pas le script : il s'arrête à l'étape suivante, après avoir
/// coupé le relevé.
class Interruption {
  bool demandee = false;
}

Future<int> executer(
  List<String> args, {
  required Adb adb,
  required Future<void> Function(Duration) attendre,
  required DateTime Function() maintenant,
  required StringSink sortie,
  required StringSink erreurs,
  required String dossierParDefaut,
  Interruption? interruption,
}) async {
  try {
    if (args.isEmpty || args.first == '--help' || args.first == '-h') {
      (args.isEmpty ? erreurs : sortie).writeln(usage);
      return args.isEmpty ? 64 : 0;
    }
    switch (args.first) {
      case 'mesurer':
        final Map<String, String> o = _options(
          args.skip(1),
          avecValeur: const <String>{
            'appareil',
            'build',
            'ecran',
            'couche',
            'dossier',
          },
          sansValeur: const <String>{'alterner'},
        );
        await Mesureur(
          appareil: _exiger(o, 'appareil'),
          build: _nom(o, 'build'),
          ecran: _nom(o, 'ecran'),
          alterner: o.containsKey('alterner'),
          couche: o['couche'],
          dossier: Directory(o['dossier'] ?? dossierParDefaut),
          adb: adb,
          attendre: attendre,
          maintenant: maintenant,
          sortie: sortie,
          interruption: interruption ?? Interruption(),
        ).mesurer();
      case 'analyser':
        final Map<String, String> o = _options(
          args.skip(1),
          avecValeur: const <String>{'ecran', 'couche', 'dossier'},
        );
        analyser(
          Directory(o['dossier'] ?? dossierParDefaut),
          ecran: o['ecran'],
          couche: o['couche'],
          sortie: sortie,
        );
      default:
        throw Refus('Commande inconnue : « ${args.first} ».\n\n$usage');
    }
    return 0;
  } on Refus catch (e) {
    erreurs.writeln(e.message);
  } on ReleveIllisible catch (e) {
    erreurs.writeln(e.message);
  } on FileSystemException catch (e) {
    erreurs.writeln('Fichier inaccessible : ${e.message} (${e.path}).');
  }
  return 1;
}

Map<String, String> _options(
  Iterable<String> args, {
  required Set<String> avecValeur,
  Set<String> sansValeur = const <String>{},
}) {
  final Map<String, String> lues = <String, String>{};
  final Iterator<String> it = args.iterator;
  while (it.moveNext()) {
    final String mot = it.current;
    final int egal = mot.indexOf('=');
    final String nom = !mot.startsWith('--')
        ? ''
        : mot.substring(2, egal < 0 ? mot.length : egal);
    if (sansValeur.contains(nom) && egal < 0) {
      lues[nom] = '';
    } else if (avecValeur.contains(nom)) {
      final String? valeur = egal >= 0
          ? mot.substring(egal + 1)
          : (it.moveNext() ? it.current : null);
      if (valeur == null || valeur.isEmpty || valeur.startsWith('--')) {
        throw Refus('Il manque une valeur à --$nom.');
      }
      lues[nom] = valeur;
    } else {
      throw Refus('Option inconnue : « $mot ».\n\n$usage');
    }
  }
  return lues;
}

String _exiger(Map<String, String> options, String nom) =>
    options[nom] ?? (throw Refus('Il manque --$nom.\n\n$usage'));

String _nom(Map<String, String> options, String option) {
  final String nom = _exiger(options, option);
  if (!RegExp(r'^[a-z0-9]+(-[a-z0-9]+)*$').hasMatch(nom)) {
    throw Refus(
      '--$option « $nom » : minuscules sans accent, chiffres et tirets.',
    );
  }
  return nom;
}

Future<String> _adb(List<String> arguments) async {
  final ProcessResult r;
  try {
    // Le journal peut couper une ligne au milieu d'un caractère accentué.
    const Encoding tolerant = Utf8Codec(allowMalformed: true);
    r = await Process.run(
      'adb',
      arguments,
      stdoutEncoding: tolerant,
      stderrEncoding: tolerant,
    );
  } on ProcessException {
    throw Refus('adb est introuvable : ajoutez platform-tools au PATH.');
  }
  if (r.exitCode != 0) {
    throw Refus(
      'adb ${arguments.join(' ')} a échoué (${r.exitCode}).\n'
      '${'${r.stderr}'.trim()}',
    );
  }
  return r.stdout as String;
}

// ── mesurer ─────────────────────────────────────────────────────────────────

class Mesureur {
  Mesureur({
    required this.appareil,
    required this.build,
    required this.ecran,
    required this.alterner,
    required this.couche,
    required this.dossier,
    required Adb adb,
    required this.attendre,
    required this.maintenant,
    required this.sortie,
    required this.interruption,
  }) : _lancer = adb;

  final String appareil;
  final String build;
  final String ecran;
  final bool alterner;
  final String? couche;
  final Directory dossier;
  final Future<void> Function(Duration) attendre;
  final DateTime Function() maintenant;
  final StringSink sortie;
  final Interruption interruption;
  final Adb _lancer;

  static const Duration _entreBalayages = Duration(seconds: 1);

  /// Tirer en haut de liste peut recharger la page : on la laisse finir.
  static const Duration _apresRetour = Duration(seconds: 3);

  Future<String> _shell(List<String> commande) {
    _verifierInterruption();
    return _lancer(<String>['-s', appareil, 'shell', ...commande]);
  }

  void _verifierInterruption() {
    if (interruption.demandee) {
      throw Refus('Interrompu : rien n\'est enregistré.');
    }
  }

  Future<void> _timestats(List<String> drapeaux) =>
      _shell(<String>['dumpsys', 'SurfaceFlinger', '--timestats', ...drapeaux]);

  Future<void> mesurer() async {
    await _exigerPremierPlan();
    final String? variante = await _varianteDuJournal();
    if (variantes.contains(build)) {
      if (variante == null) {
        sortie.writeln(
          'Attention : le journal ne dit pas quelle variante tourne. La série '
          'sera notée « non vérifiée ». Relancer l\'app remet la ligne.',
        );
      } else if (variante != build) {
        throw Refus(
          'L\'app qui tourne est la variante « $variante », pas « $build » : '
          'rien n\'est mesuré.',
        );
      }
    }
    if (variante != null && build == buildAvant) {
      throw Refus(
        'L\'app qui tourne annonce la variante « $variante » : ce n\'est pas le '
        'build « $buildAvant », antérieur aux variantes. Rien n\'est mesuré.',
      );
    }
    if (!variantes.contains(build)) {
      sortie.writeln('Variante lue dans le journal : ${variante ?? 'aucune'}.');
    }
    final Gestes gestes = Gestes.pour(await _tailleEcran(), alterner: alterner);
    final Map<String, Object?> telephone = await _etatTelephone();

    sortie.writeln('Passage à blanc, puis retour en haut…');
    await _balayer(gestes.aller);
    await _balayer(gestes.retour);
    await attendre(_apresRetour);

    sortie.writeln('Mesure…');
    final String brut = await _relever(gestes);
    await _exigerPremierPlan();
    _verifierInterruption();
    _enregistrer(brut, gestes, variante, telephone);
  }

  Future<String> _relever(Gestes gestes) async {
    try {
      await _timestats(<String>['-clear', '-enable']);
      await _balayer(gestes.aller);
      return await _shell(<String>[
        'dumpsys',
        'SurfaceFlinger',
        '--timestats',
        '-dump',
      ]);
    } finally {
      // Sans passer par `_shell`, qui refuse après un Ctrl-C.
      try {
        await _lancer(<String>[
          '-s',
          appareil,
          'shell',
          'dumpsys',
          'SurfaceFlinger',
          '--timestats',
          '-disable',
        ]);
      } on Refus catch (e) {
        sortie.writeln(
          'Le relevé est peut-être resté actif : ${e.message}\n'
          'À la main : adb -s $appareil shell dumpsys SurfaceFlinger '
          '--timestats -disable',
        );
      }
    }
  }

  Future<void> _balayer(List<Balayage> balayages) async {
    for (final Balayage b in balayages) {
      await _shell(<String>['input', 'swipe', ...b.arguments]);
      await attendre(_entreBalayages);
    }
  }

  /// La fenêtre qui a le focus, et non l'activité reprise : le volet des
  /// notifications et l'écran verrouillé reçoivent les gestes à sa place.
  Future<void> _exigerPremierPlan() async {
    final List<String> fenetres = <String>[
      for (final RegExpMatch m in RegExp(
        r'mCurrentFocus=(.*)',
      ).allMatches(await _shell(<String>['dumpsys', 'window'])))
        if (m.group(1)!.trim() != 'null') m.group(1)!.trim(),
    ];
    if (fenetres.isEmpty) {
      throw Refus('Impossible de savoir quelle app est au premier plan.');
    }
    if (!fenetres.every((String f) => f.contains(' $paquet/'))) {
      throw Refus(
        '$paquet n\'est pas au premier plan (${fenetres.join(', ')}) : '
        'rien n\'est enregistré.',
      );
    }
  }

  /// La variante annoncée par le processus **en cours** : le journal garde
  /// aussi les lignes des builds lancés avant lui.
  Future<String?> _varianteDuJournal() async {
    final String pid = (await _shell(<String>['pidof', paquet])).trim();
    if (!RegExp(r'^\d+$').hasMatch(pid)) {
      throw Refus('Processus de $paquet introuvable (pidof : « $pid »).');
    }
    final String journal = await _shell(<String>['logcat', '-d', '--pid=$pid']);
    return RegExp(r'PDL_BLUR=([a-z]+)')
        .allMatches(journal)
        .lastOrNull
        ?.group(1);
  }

  Future<(int, int)> _tailleEcran() async {
    final String texte = await _shell(<String>['wm', 'size']);
    // « Override size » l'emporte : `input` compte dans la taille imposée.
    final RegExpMatch? m =
        RegExp(r'Override size: (\d+)x(\d+)').firstMatch(texte) ??
        RegExp(r'Physical size: (\d+)x(\d+)').firstMatch(texte);
    if (m == null) throw Refus('Taille d\'écran illisible : « $texte ».');
    return (int.parse(m.group(1)!), int.parse(m.group(2)!));
  }

  Future<Map<String, Object?>> _etatTelephone() async {
    final String batterie = await _shell(<String>['dumpsys', 'battery']);
    int? champ(String nom) => int.tryParse(
      RegExp(
            '^\\s*$nom: (\\d+)',
            multiLine: true,
          ).firstMatch(batterie)?.group(1) ??
          '',
    );
    final int? dixiemes = champ('temperature');
    final String? nuit = RegExp(r'Night mode: (\w+)')
        .firstMatch(await _shell(<String>['cmd', 'uimode', 'night']))
        ?.group(1);
    if (nuit != null && nuit != 'yes' && nuit != 'no') {
      throw Refus(
        'Le thème sombre du téléphone est en « $nuit » : il peut basculer '
        'entre deux séries. Le fixer, puis recommencer.',
      );
    }
    return <String, Object?>{
      'modele': (await _shell(<String>['getprop', 'ro.product.model'])).trim(),
      'android': (await _shell(<String>['getprop', 'ro.build.version.release']))
          .trim(),
      'batterie': champ('level'),
      'temperature': dixiemes == null ? null : dixiemes / 10,
      // Le thème du système : l'app le suit, sauf réglage contraire du profil.
      'theme': nuit,
    };
  }

  void _enregistrer(
    String brut,
    Gestes gestes,
    String? variante,
    Map<String, Object?> telephone,
  ) {
    dossier.createSync(recursive: true);
    final String debut = '$ecran-$build-';
    final RegExp numerote = RegExp('^${RegExp.escape(debut)}(\\d+)\\b');
    int numero = 1;
    for (final FileSystemEntity f in dossier.listSync()) {
      final RegExpMatch? m = numerote.firstMatch(f.uri.pathSegments.last);
      if (m == null) continue;
      final int n = int.parse(m.group(1)!);
      if (n >= numero) numero = n + 1;
    }
    final String nom = '$debut${numero.toString().padLeft(2, '0')}';

    final Serie serie;
    final MesureFluidite mesure;
    try {
      serie = Serie(
        ecran: ecran,
        build: build,
        numero: numero,
        varianteLue: variante,
        gestes: gestes.toString(),
        theme: telephone['theme'] as String?,
        modele: telephone['modele'] as String?,
        android: telephone['android'] as String?,
        couches: lireReleve(brut),
        filtre: couche ?? paquet,
      );
      mesure = serie.mesure;
    } on ReleveIllisible catch (e) {
      final File garde = File('${dossier.path}/$nom-illisible.txt')
        ..createSync(exclusive: true)
        ..writeAsStringSync(brut);
      throw Refus('${e.message}\nLe relevé brut est gardé : ${garde.path}');
    }

    File('${dossier.path}/$nom.txt')
      ..createSync(exclusive: true)
      ..writeAsStringSync(brut);
    File('${dossier.path}/$nom.json')
      ..createSync(exclusive: true)
      ..writeAsStringSync(
        const JsonEncoder.withIndent('  ').convert(<String, Object?>{
          'ecran': ecran,
          'build': build,
          'numero': numero,
          'date': maintenant().toIso8601String(),
          'variante_lue': variante,
          'gestes': gestes.toString(),
          'taille': '${gestes.taille.$1}x${gestes.taille.$2}',
          'frequence': serie.frequence,
          ...telephone,
          'couche': couche,
          'brut': '$nom.txt',
        }),
      );

    sortie
      ..writeln('$nom : ${_ligneMesure(mesure)}')
      ..writeln('Couche : ${serie.couche.nom} (${serie.couche.images} images)');
    for (final Couche c in serie.couches) {
      if (c != serie.couche && c.images > 0) {
        sortie.writeln('Autre couche : ${c.nom} (${c.images} images)');
      }
    }
    if (mesure.corrigees == null) {
      sortie.writeln(
        'Attention : écran à ${serie.frequence} Hz et non '
        '$frequenceAttendue : pas de chiffre corrigé.',
      );
    }
  }
}

/// Un `input swipe`, en points de l'écran.
class Balayage {
  const Balayage(this.x, this.deY, this.aY, this.dureeMs);

  final int x;
  final int deY;
  final int aY;
  final int dureeMs;

  Balayage get inverse => Balayage(x, aY, deY, dureeMs);

  List<String> get arguments => <String>['$x', '$deY', '$x', '$aY', '$dureeMs'];
}

/// Les gestes d'une série : `540 1700 540 700 300` sur un écran de 1080 × 2400,
/// à l'échelle sur un autre.
class Gestes {
  Gestes._(this.taille, this.vers, {required this.alterner});

  factory Gestes.pour((int, int) taille, {required bool alterner}) => Gestes._(
    taille,
    Balayage(
      (540 * taille.$1 / 1080).round(),
      (1700 * taille.$2 / 2400).round(),
      (700 * taille.$2 / 2400).round(),
      300,
    ),
    alterner: alterner,
  );

  final (int, int) taille;
  final Balayage vers;
  final bool alterner;

  List<Balayage> get aller => <Balayage>[
    for (int i = 0; i < nombreDeBalayages; i++)
      alterner && i.isOdd ? vers.inverse : vers,
  ];

  /// Autant de balayages inverses qu'il y en a eu vers le bas de la page.
  List<Balayage> get retour => <Balayage>[
    for (final Balayage b in aller)
      if (b == vers) vers.inverse,
  ];

  @override
  String toString() =>
      '$nombreDeBalayages × ${vers.arguments.join(' ')}'
      '${alterner ? ', alternés' : ''}';
}

// ── analyser ────────────────────────────────────────────────────────────────

/// Une série relue : ses conditions, et le relevé brut recalculé.
class Serie {
  Serie({
    required this.ecran,
    required this.build,
    required this.numero,
    required this.varianteLue,
    required this.gestes,
    required this.theme,
    required this.modele,
    required this.android,
    required this.couches,
    required String filtre,
  }) : couche = choisirCouche(couches, filtre);

  factory Serie.lire(File json, {String? couche}) {
    final Map<String, Object?> j;
    try {
      j = jsonDecode(json.readAsStringSync()) as Map<String, Object?>;
      return Serie(
        ecran: j['ecran']! as String,
        build: j['build']! as String,
        numero: j['numero']! as int,
        varianteLue: j['variante_lue'] as String?,
        gestes: j['gestes']! as String,
        theme: j['theme'] as String?,
        modele: j['modele'] as String?,
        android: j['android'] as String?,
        couches: lireReleve(
          File('${json.parent.path}/${j['brut']}').readAsStringSync(),
        ),
        filtre: couche ?? j['couche'] as String? ?? paquet,
      );
    } on ReleveIllisible catch (e) {
      throw Refus('${json.path} : ${e.message}');
    } on FormatException {
      throw Refus('${json.path} : JSON illisible.');
    } on TypeError {
      throw Refus('${json.path} : il manque un champ.');
    }
  }

  final String ecran;
  final String build;
  final int numero;
  final String? varianteLue;
  final String gestes;
  final String? theme;
  final String? modele;
  final String? android;
  final List<Couche> couches;
  final Couche couche;

  late final MesureFluidite mesure = couche.mesurer();

  String get frequence =>
      (couche.frequences.toList()..sort()).map((int f) => '$f').join(' et ');

  bool get nonVerifiee => variantes.contains(build) && varianteLue == null;

  /// Ce qui doit être le même pour que deux séries se comparent.
  Map<String, String> get conditions => <String, String>{
    'téléphone': '${modele ?? 'inconnu'}, Android ${android ?? 'inconnu'}',
    'gestes': gestes,
    'fréquence': '$frequence Hz',
    'thème sombre du système': theme ?? 'inconnu',
    'couche': couche.nomStable,
  };
}

void analyser(
  Directory dossier, {
  required StringSink sortie,
  String? ecran,
  String? couche,
}) {
  final List<File> fichiers = !dossier.existsSync()
      ? <File>[]
      : (dossier
            .listSync()
            .whereType<File>()
            .where((File f) => f.path.endsWith('.json'))
            .toList()
          ..sort((File a, File b) => a.path.compareTo(b.path)));
  final Map<String, List<Serie>> parEcran = <String, List<Serie>>{};
  for (final File f in fichiers) {
    final Serie s = Serie.lire(f, couche: couche);
    if (ecran == null || s.ecran == ecran) {
      (parEcran[s.ecran] ??= <Serie>[]).add(s);
    }
  }
  if (parEcran.isEmpty) {
    throw Refus(
      'Aucune série${ecran == null ? '' : ' de l\'écran « $ecran »'} dans '
      '${dossier.path}.',
    );
  }
  // Tout vérifier avant d'écrire : un tableau suivi d'un refus se lirait seul.
  parEcran.values.forEach(_exigerMemesConditions);
  parEcran.forEach((String nom, List<Serie> s) => _tableau(nom, s, sortie));
  sortie
    ..writeln('Relevé : pour comparer deux builds ; un écran parfait à 60 Hz')
    ..writeln('s\'y lit 62,5. Corrigé : pour juger la cible de 55 images/s.')
    ..writeln('En retard : 25 ms ou plus depuis l\'image d\'avant.');
}

void _exigerMemesConditions(List<Serie> series) {
  final Serie premiere = series.first;
  for (final Serie s in series.skip(1)) {
    for (final MapEntry<String, String> c in s.conditions.entries) {
      final String attendu = premiere.conditions[c.key]!;
      if (c.value == attendu) continue;
      throw Refus(
        'Écran « ${s.ecran} » : ces séries ne se comparent pas, '
        'leurs conditions diffèrent (${c.key}).\n'
        '  ${premiere.build} n° ${premiere.numero} : $attendu\n'
        '  ${s.build} n° ${s.numero} : ${c.value}\n'
        '${c.key == 'couche' ? 'Choisir la même par --couche.' : 'Refaire la '
                  'série, ou la ranger dans un autre dossier.'}',
      );
    }
  }
  final Map<String, Serie> premiereDuBuild = <String, Serie>{};
  for (final Serie s in series) {
    final Serie p = premiereDuBuild.putIfAbsent(s.build, () => s);
    // Pour les trois variantes, la mesure a déjà refusé une contradiction.
    if (variantes.contains(s.build) || p.varianteLue == s.varianteLue) continue;
    throw Refus(
      'Écran « ${s.ecran} » : le build « ${s.build} » mêle deux variantes, '
      '${p.varianteLue ?? 'aucune'} (n° ${p.numero}) et '
      '${s.varianteLue ?? 'aucune'} (n° ${s.numero}).',
    );
  }
}

void _tableau(String ecran, List<Serie> series, StringSink sortie) {
  final Map<String, List<Serie>> parBuild = <String, List<Serie>>{};
  for (final Serie s in series) {
    (parBuild[s.build] ??= <Serie>[]).add(s);
  }
  final Map<String, Resume> relevees = <String, Resume>{
    for (final MapEntry<String, List<Serie>> e in parBuild.entries)
      e.key: Resume(e.value.map((Serie s) => s.mesure.relevees)),
  };

  sortie
    ..writeln('## $ecran')
    ..writeln()
    ..writeln(
      series.first.conditions.entries
          .map((MapEntry<String, String> c) => '${c.key} : ${c.value}')
          .join(' ; '),
    )
    ..writeln()
    ..writeln('Médiane (minimum – maximum), pauses de plus de 200 ms exclues.')
    ..writeln()
    ..writeln(
      '| Build | Séries | Relevé, images/s | Corrigé, images/s | En retard |',
    )
    ..writeln('|---|---|---|---|---|');
  parBuild.forEach((String build, List<Serie> s) {
    final List<double> corrigees = <double>[
      for (final Serie x in s) ?x.mesure.corrigees,
    ];
    final int nonVerifiees = s.where((Serie x) => x.nonVerifiee).length;
    sortie.writeln(
      '| $build${nonVerifiees == 0 ? '' : ' (non vérifié : $nonVerifiees)'} '
      '| ${s.length} '
      '| ${_resume(relevees[build]!)} '
      '| ${corrigees.length < s.length ? '—' : _resume(Resume(corrigees))} '
      '| ${_resume(Resume(s.map((Serie x) => 100 * x.mesure.partEnRetard)))} % |',
    );
  });
  sortie.writeln();

  final List<String> builds = parBuild.keys.toList();
  for (int i = 0; i < builds.length; i++) {
    for (int k = i + 1; k < builds.length; k++) {
      final (String a, String b) = (builds[i], builds[k]);
      final String verdict;
      if (parBuild[a]!.length < seriesRequises ||
          parBuild[b]!.length < seriesRequises) {
        verdict = 'non concluant, moins de $seriesRequises séries';
      } else if (relevees[a]!.recouvre(relevees[b]!)) {
        verdict = 'non concluant, les intervalles se recouvrent';
      } else {
        final double ecart = relevees[b]!.mediane - relevees[a]!.mediane;
        verdict =
            'intervalles séparés, ${ecart > 0 ? '+' : ''}${_nombre(ecart)} '
            'images/s relevées de $a à $b';
      }
      sortie.writeln('- $a et $b : $verdict.');
    }
  }
  if (builds.length > 1) sortie.writeln();
}

String _nombre(double v) =>
    v.toStringAsFixed(1).replaceAll('.', ',').replaceAll('-', '−');

String _resume(Resume r) =>
    '${_nombre(r.mediane)} (${_nombre(r.min)} – ${_nombre(r.max)})';

String _ligneMesure(MesureFluidite m) =>
    '${_nombre(m.relevees)} images/s relevées, '
    '${m.corrigees == null ? '—' : _nombre(m.corrigees!)} corrigées, '
    '${_nombre(100 * m.partEnRetard)} % en retard '
    '(${m.images} images, ${m.pauses} pauses exclues)';
