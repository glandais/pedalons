import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';

/// Les images que la carte dessine elle-même (chevrons de sens, pictogrammes
/// et noms des points de parcours) : rendues, **vérifiées**, puis mémorisées
/// pour toute l'app.
///
/// Sur Android, un rendu `Picture.toImage` lancé au moment où une seconde carte
/// crée sa surface — le plein écran ouvert par-dessus la carte de la page —
/// revient vide en debug et plein de pixels quelconques en release : chaque
/// chevron devenait un carré de texture étrangère, et le cache par contrôleur
/// le gardait pour de bon. Un rendu qui n'a pas les pixels attendus est donc
/// jeté et refait un peu plus tard ; une fois réussi, il sert à toutes les
/// cartes, et le plein écran reprend celui de la carte de la page.

/// Un pixel attendu d'une couleur donnée, en pixels d'image.
typedef PdlPixelProbe = ({int x, int y, ui.Color color});

/// Essais de rendu avant de renoncer pour cette pose, et l'attente entre deux.
const int _renderAttempts = 6;
const Duration _renderRetryDelay = Duration(milliseconds: 100);

/// Écart toléré, par canal sur 255, entre un pixel lu et la couleur attendue
/// (l'anticrénelage).
const int _tolerance = 24;

final Map<String, Future<Uint8List?>> _pngs = <String, Future<Uint8List?>>{};

/// Le PNG de [draw], rendu à [width] × [height] pixels, ou `null` si aucun des
/// essais n'a donné les pixels attendus : [transparent] sans encre, [probes]
/// de leur couleur.
///
/// Mémorisé sous [cacheKey] pour toute l'app, qui doit donc nommer tout ce qui
/// change l'image (texte, couleurs, style). Un échec n'est pas mémorisé : la
/// pose suivante retente. [draw] est rappelé à chaque essai, une `Picture` ne
/// se rendant qu'une fois.
Future<Uint8List?> pdlCheckedMapPng({
  required String cacheKey,
  required ui.Picture Function() draw,
  required int width,
  required int height,
  required List<(int, int)> transparent,
  required List<PdlPixelProbe> probes,
}) {
  final Future<Uint8List?>? cached = _pngs[cacheKey];
  if (cached != null) return cached;
  final Future<Uint8List?> rendered = _renderChecked(
    draw,
    width,
    height,
    transparent,
    probes,
  );
  _pngs[cacheKey] = rendered;
  rendered.then((Uint8List? png) {
    if (png == null) _pngs.remove(cacheKey);
  });
  return rendered;
}

/// Vide le cache, pour les tests.
@visibleForTesting
void pdlClearMapPngCache() => _pngs.clear();

Future<Uint8List?> _renderChecked(
  ui.Picture Function() draw,
  int width,
  int height,
  List<(int, int)> transparent,
  List<PdlPixelProbe> probes,
) async {
  for (int attempt = 0; attempt < _renderAttempts; attempt++) {
    if (attempt > 0) await Future<void>.delayed(_renderRetryDelay);
    try {
      final ui.Image image = await draw().toImage(width, height);
      try {
        final ByteData? pixels = await image.toByteData();
        if (pixels == null ||
            !pdlMapPixelsMatch(pixels, width, height, transparent, probes)) {
          continue;
        }
        final ByteData? png = await image.toByteData(
          format: ui.ImageByteFormat.png,
        );
        if (png != null) return png.buffer.asUint8List();
      } finally {
        image.dispose();
      }
    } catch (_) {
      // Essai suivant.
    }
  }
  return null;
}

/// Les [pixels] (RGBA prémultiplié, [width] × [height]) ont-ils la forme
/// attendue : [transparent] sans encre, [probes] de leur couleur ? Un rendu
/// vide manque les sondes, des pixels quelconques manquent l'un ou l'autre.
@visibleForTesting
bool pdlMapPixelsMatch(
  ByteData pixels,
  int width,
  int height,
  List<(int, int)> transparent,
  List<PdlPixelProbe> probes,
) {
  if (pixels.lengthInBytes < width * height * 4) return false;
  int offset(int x, int y) => (y * width + x) * 4;
  for (final (int x, int y) in transparent) {
    if (pixels.getUint8(offset(x, y) + 3) > _tolerance) return false;
  }
  for (final PdlPixelProbe p in probes) {
    final int at = offset(p.x, p.y);
    final double a = p.color.a;
    int expected(double c) => (c * a * 255).round();
    bool near(int i, int value) =>
        (pixels.getUint8(at + i) - value).abs() <= _tolerance;
    if (!near(0, expected(p.color.r)) ||
        !near(1, expected(p.color.g)) ||
        !near(2, expected(p.color.b)) ||
        !near(3, (a * 255).round())) {
      return false;
    }
  }
  return true;
}

/// Les quatre coins d'une image de [width] × [height] pixels.
List<(int, int)> pdlImageCorners(int width, int height) => <(int, int)>[
  (0, 0),
  (width - 1, 0),
  (0, height - 1),
  (width - 1, height - 1),
];
