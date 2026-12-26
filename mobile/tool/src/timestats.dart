/// Lecture d'un relevé `dumpsys SurfaceFlinger --timestats -dump` et calcul des
/// images par seconde (ledger `MOB-20`). Aucune entrée-sortie ici.
///
/// Format lu dans la source d'AOSP `android-16.0.0_r2`
/// (`TimeStats/timestatsproto/TimeStatsHelper.cpp`) : un bloc par couche, avec
/// `layerName = …`, puis l'histogramme `present2present`, les durées entre deux
/// images affichées, sur une ligne `0ms=0 1ms=0 … 1000ms=0`.
library;

/// Une case de durée va au-dessus de la précédente et jusqu'à sa borne : celle
/// de 200 ms couvre 151 à 200, celle de 250 commence à 201. Exclure à partir de
/// 250 exclut donc les pauses de plus de 200 ms, et elles seules.
const int premierePause = 250;

/// « En retard » : 25 ms ou plus depuis l'image d'avant.
const int premierRetard = 25;

/// La fréquence d'écran pour laquelle le chiffre corrigé est défini.
const int frequenceAttendue = 60;

/// Un relevé qu'on ne sait pas lire. Jamais rendu comme un zéro.
class ReleveIllisible implements Exception {
  ReleveIllisible(this.message);

  final String message;

  @override
  String toString() => message;
}

/// Une couche de l'écran et ses durées entre images.
class Couche {
  Couche(this.nom);

  final String nom;
  final Set<int> frequences = <int>{};

  /// Durée de la case en ms → nombre d'images.
  final Map<int, int> cases = <int, int>{};

  int get images => cases.values.fold(0, (int a, int b) => a + b);

  /// Le nom sans ce qui change d'un lancement à l'autre : l'identifiant de
  /// fenêtre en tête et le numéro de couche.
  String get nomStable => nom
      .replaceAll(RegExp(r'#\d+'), '')
      .replaceAll(RegExp(r'\b[0-9a-f]{5,8} (?=\S)'), '')
      .trim();

  MesureFluidite mesurer() {
    int images = 0;
    int retards = 0;
    int dureeMs = 0;
    int periodes = 0;
    int pauses = 0;
    for (final MapEntry<int, int> c in cases.entries) {
      if (c.key >= premierePause) {
        pauses += c.value;
        continue;
      }
      images += c.value;
      dureeMs += c.key * c.value;
      if (c.key >= premierRetard) retards += c.value;
      // SurfaceFlinger tronque à la milliseconde : 16,67 se range dans 16.
      // Une image dure un nombre entier de périodes de l'écran, une au moins.
      final int n = (c.key * frequenceAttendue / 1000).round();
      periodes += (n < 1 ? 1 : n) * c.value;
    }
    if (images == 0 || dureeMs == 0) {
      throw ReleveIllisible(
        'La couche « $nom » n\'a aucune image hors des pauses : '
        'la page a-t-elle défilé ?',
      );
    }
    final bool a60 =
        frequences.length == 1 && frequences.single == frequenceAttendue;
    return MesureFluidite(
      images: images,
      pauses: pauses,
      relevees: 1000 * images / dureeMs,
      corrigees: a60 ? frequenceAttendue * images / periodes : null,
      partEnRetard: retards / images,
    );
  }
}

/// Ce que vaut une série.
class MesureFluidite {
  const MesureFluidite({
    required this.images,
    required this.pauses,
    required this.relevees,
    required this.corrigees,
    required this.partEnRetard,
  });

  /// Images comptées, pauses exclues.
  final int images;
  final int pauses;

  /// Images/s tirées des durées tronquées. Trop haut (62,5 pour un écran
  /// parfait à 60 Hz) : sert à comparer deux builds.
  final double relevees;

  /// Images/s, chaque durée ramenée au nombre entier de périodes le plus
  /// proche : sert à juger la cible. Nul si l'écran n'était pas à 60 Hz.
  final double? corrigees;

  final double partEnRetard;
}

/// Les couches d'un relevé ; les blocs de même nom, un par fréquence de rendu,
/// sont additionnés.
List<Couche> lireReleve(String texte) {
  if (texte.trim().isEmpty) throw ReleveIllisible('Le relevé est vide.');
  final Map<String, Couche> couches = <String, Couche>{};
  final RegExp frequence = RegExp(r'^displayRefreshRate = (\d+)');
  const String titre = 'present2present histogram is as below:';
  Couche? courante;
  int? frequenceLue;
  bool histogrammeAttendu = false;
  int histogrammes = 0;

  for (final String brute in texte.split('\n')) {
    final String ligne = brute.trim();
    if (histogrammeAttendu) {
      _ajouter(courante!, ligne);
      histogrammeAttendu = false;
      histogrammes++;
      continue;
    }
    final RegExpMatch? f = frequence.firstMatch(ligne);
    if (f != null) {
      // Première ligne d'un bloc : la couche précédente est finie.
      frequenceLue = int.parse(f.group(1)!);
      courante = null;
    } else if (ligne.startsWith('layerName = ')) {
      final String nom = ligne.substring('layerName = '.length);
      courante = couches.putIfAbsent(nom, () => Couche(nom));
      if (frequenceLue != null) courante.frequences.add(frequenceLue);
    } else if (ligne == titre) {
      if (courante == null) {
        throw ReleveIllisible(
          'Un histogramme present2present sans nom de couche : '
          'le format du relevé a changé.',
        );
      }
      histogrammeAttendu = true;
    }
  }
  if (histogrammeAttendu) {
    throw ReleveIllisible('Le relevé est tronqué : un histogramme manque.');
  }
  if (histogrammes == 0) {
    throw ReleveIllisible(
      'Aucun histogramme present2present dans le relevé : rien n\'a été '
      'affiché, ou le format a changé.',
    );
  }
  return couches.values.toList();
}

final RegExp _case = RegExp(r'^(\d+)ms=(\d+)$');

void _ajouter(Couche couche, String ligne) {
  int derniere = -1;
  for (final String mot in ligne.split(RegExp(r'\s+'))) {
    final RegExpMatch? m = _case.firstMatch(mot);
    if (m == null) {
      throw ReleveIllisible('Case illisible dans l\'histogramme : « $mot ».');
    }
    derniere = int.parse(m.group(1)!);
    final int n = int.parse(m.group(2)!);
    couche.cases.update(derniere, (int v) => v + n, ifAbsent: () => n);
  }
  // Toutes les cases sont écrites, même vides : une ligne qui s'arrête avant
  // la dernière est une ligne coupée.
  if (derniere != 1000) {
    throw ReleveIllisible(
      'Histogramme tronqué : dernière case à $derniere ms au lieu de 1000.',
    );
  }
}

/// La couche à mesurer : celle dont le nom contient [filtre] et qui a le plus
/// d'images.
///
/// Sur `layerName` et non `packageName` : `TimeStats.cpp` ne remplit pas ce
/// second champ.
Couche choisirCouche(List<Couche> couches, String filtre) {
  final List<Couche> trouvees = <Couche>[
    for (final Couche c in couches)
      if (c.nom.contains(filtre) && c.images > 0) c,
  ];
  if (trouvees.isEmpty) {
    throw ReleveIllisible(
      'Aucune couche « $filtre » avec des images. Couches du relevé :\n'
      '${couches.map((Couche c) => '  ${c.nom} (${c.images})').join('\n')}',
    );
  }
  return trouvees.reduce((Couche a, Couche b) => b.images > a.images ? b : a);
}

/// Médiane et bornes de plusieurs séries.
class Resume {
  Resume(Iterable<double> valeurs)
    : _triees = valeurs.toList()..sort(),
      assert(valeurs.isNotEmpty);

  final List<double> _triees;

  double get min => _triees.first;
  double get max => _triees.last;
  double get mediane {
    final int m = _triees.length ~/ 2;
    return _triees.length.isOdd
        ? _triees[m]
        : (_triees[m - 1] + _triees[m]) / 2;
  }

  /// Vrai si les intervalles ont un point commun, bornes comprises.
  bool recouvre(Resume autre) => min <= autre.max && autre.min <= max;
}
