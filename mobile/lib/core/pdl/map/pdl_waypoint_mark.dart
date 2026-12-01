import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:maplibre/maplibre.dart';

import 'pdl_map_image.dart';

/// Un point de parcours, vu de `core/pdl` : **sans DTO ni traduction**. C'est
/// `features/routes` qui convertit un `WaypointDto` en [PdlMapWaypoint] et en
/// [PdlWaypointMark] (ledger `MOB-84`).

/// Ce qu'il faut pour dessiner le pictogramme d'un point : le glyphe, le
/// disque et l'encre posée dessus.
@immutable
class PdlWaypointMark {
  const PdlWaypointMark({
    required this.glyph,
    required this.disc,
    required this.onDisc,
  });

  final IconData glyph;
  final Color disc;
  final Color onDisc;

  @override
  bool operator ==(Object other) =>
      other is PdlWaypointMark &&
      other.glyph == glyph &&
      other.disc == disc &&
      other.onDisc == onDisc;

  @override
  int get hashCode => Object.hash(glyph, disc, onDisc);
}

/// Un point à poser sur la carte.
@immutable
class PdlMapWaypoint {
  const PdlMapWaypoint({
    required this.key,
    required this.lon,
    required this.lat,
    required this.iconId,
    required this.mark,
    required this.priority,
    this.label,
  });

  /// Identité stable : elle sert à la sélection, au halo et au toucher.
  final String key;
  final double lon;
  final double lat;

  /// Identifiant de l'image du pictogramme (un par type, 12 au plus).
  final String iconId;
  final PdlWaypointMark mark;

  /// Le nom, ou `null` / vide : pas d'étiquette.
  final String? label;

  /// Ordre d'empilement et de collision des étiquettes (le danger en dernier).
  final int priority;

  @override
  bool operator ==(Object other) =>
      other is PdlMapWaypoint &&
      other.key == key &&
      other.lon == lon &&
      other.lat == lat &&
      other.iconId == iconId &&
      other.mark == mark &&
      other.label == label &&
      other.priority == priority;

  @override
  int get hashCode => Object.hash(key, lon, lat, iconId, mark, label, priority);
}

/// Ce que la caméra fait quand un point est choisi ailleurs que sur la carte.
enum PdlWaypointMove {
  /// Rien : le point est allumé (halo), la caméra reste.
  none,

  /// Recentre seulement si le point est hors de la région visible.
  ifHidden,

  /// Recentre toujours (un toucher dans la liste).
  center,
}

/// Le point allumé. [serial] change à chaque choix, pour qu'un point choisi
/// deux fois recentre deux fois.
@immutable
class PdlWaypointFocus {
  const PdlWaypointFocus({
    required this.key,
    this.move = PdlWaypointMove.none,
    this.serial = 0,
  });

  final String key;
  final PdlWaypointMove move;
  final int serial;

  @override
  bool operator ==(Object other) =>
      other is PdlWaypointFocus &&
      other.key == key &&
      other.move == move &&
      other.serial == serial;

  @override
  int get hashCode => Object.hash(key, move, serial);
}

/// Les noms ne s'affichent qu'à partir de ce zoom (comme au site).
const double kPdlWaypointLabelMinZoom = 12;

String pdlWaypointIconImageId(String iconId) => 'pdl-waypoint:$iconId';
String pdlWaypointLabelImageId(String key) => 'pdl-waypoint-label:$key';

/// Les images sont dessinées à trois fois leur taille affichée, puis réduites
/// par `icon-size` : même procédé que les chevrons de sens (`pdl_route_arrow`).
const int _supersample = 3;

/// Côté de l'image d'un pictogramme, en points.
const double _iconSide = 26;

/// Diamètre du disque (anneau compris), en points.
const double _iconDisc = 24;

const double _labelHeight = 22;
const double _labelPadH = 8;
const int _labelMaxGraphemes = 28;

/// Le nom tel qu'il est écrit sur la carte : tronqué à 28 graphèmes.
String pdlWaypointLabelText(String text) {
  final Characters chars = text.characters;
  if (chars.length <= _labelMaxGraphemes) return text;
  return '${chars.take(_labelMaxGraphemes)}…';
}

/// Dessine le disque d'un point : ombre légère, disque, anneau, glyphe.
///
/// [diameter] est le diamètre **extérieur**, anneau compris.
void paintPdlWaypointDisc(
  Canvas canvas,
  Offset center,
  double diameter,
  PdlWaypointMark mark, {
  required Color ring,
  bool selected = false,
}) {
  final double ringWidth = diameter >= 20 ? 2 : 1.5;
  final double radius = diameter / 2;
  canvas.drawCircle(
    center.translate(0, 1),
    radius,
    Paint()
      ..color = const Color(0x33000000)
      ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 1.5),
  );
  canvas.drawCircle(center, radius, Paint()..color = ring);
  canvas.drawCircle(center, radius - ringWidth, Paint()..color = mark.disc);
  if (selected) {
    canvas.drawCircle(
      center,
      radius + 1.5,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.5
        ..color = mark.disc,
    );
  }
  final double fontSize = diameter * 0.62;
  final TextPainter glyph = TextPainter(
    textDirection: TextDirection.ltr,
    text: TextSpan(
      text: String.fromCharCode(mark.glyph.codePoint),
      style: TextStyle(
        fontFamily: mark.glyph.fontFamily,
        package: mark.glyph.fontPackage,
        fontSize: fontSize,
        height: 1,
        color: mark.onDisc,
      ),
    ),
  )..layout();
  glyph.paint(canvas, center - Offset(glyph.width / 2, glyph.height / 2));
  glyph.dispose();
}

/// Le pictogramme d'un type en PNG : 26 pt × 3 = 78 px de côté.
///
/// Vérifié et mémorisé pour toute l'app par `pdlCheckedMapPng` : les coins
/// sont transparents, l'anneau porte [ring] et le disque `mark.disc` — au bord
/// gauche, là où le glyphe ne va pas.
Future<Uint8List?> pdlWaypointIconPng(
  PdlWaypointMark mark, {
  required Color ring,
}) {
  const int side = 26 * _supersample;
  const double center = _iconSide / 2;
  const double ringWidth = _iconDisc >= 20 ? 2 : 1.5;
  int px(double pt) => (pt * _supersample).floor();
  return pdlCheckedMapPng(
    cacheKey:
        'waypoint-icon|${mark.glyph.codePoint}|${mark.glyph.fontFamily}'
        '|${mark.glyph.fontPackage}|${mark.disc.toARGB32()}'
        '|${mark.onDisc.toARGB32()}|${ring.toARGB32()}',
    draw: () {
      final ui.PictureRecorder recorder = ui.PictureRecorder();
      final Canvas canvas = Canvas(recorder)
        ..scale(_supersample.toDouble(), _supersample.toDouble());
      paintPdlWaypointDisc(
        canvas,
        const Offset(center, center),
        _iconDisc,
        mark,
        ring: ring,
      );
      return recorder.endRecording();
    },
    width: side,
    height: side,
    transparent: pdlImageCorners(side, side),
    probes: <PdlPixelProbe>[
      // Au milieu de l'anneau, à gauche du centre.
      (
        x: px(center - _iconDisc / 2 + ringWidth / 2),
        y: px(center),
        color: ring,
      ),
      // Dans le disque, entre l'anneau et le glyphe (62 % du diamètre).
      (
        x: px(center - _iconDisc / 2 + ringWidth + 1.5),
        y: px(center),
        color: mark.disc,
      ),
    ],
  );
}

/// Le nom d'un point en PNG : une pastille de 22 pt de haut × 3, à coins de
/// 4 pt, tronquée à 28 graphèmes.
///
/// Vérifié et mémorisé pour toute l'app par `pdlCheckedMapPng` : les coins
/// arrondis sont transparents, et les marges à gauche et à droite du texte
/// portent [background].
Future<Uint8List?> pdlWaypointLabelPng(
  String text, {
  required TextStyle style,
  required Color background,
  required Color foreground,
}) {
  final String shown = pdlWaypointLabelText(text);
  TextPainter layout() => TextPainter(
    textDirection: TextDirection.ltr,
    maxLines: 1,
    text: TextSpan(
      text: shown,
      style: style.copyWith(color: foreground),
    ),
  )..layout();
  final TextPainter measure = layout();
  final double width = (measure.width + 2 * _labelPadH).ceilToDouble();
  measure.dispose();
  final int w = (width * _supersample).toInt();
  final int h = (_labelHeight * _supersample).toInt();
  final int marginX = (_labelPadH / 2 * _supersample).floor();
  return pdlCheckedMapPng(
    cacheKey:
        'waypoint-label|$shown|${style.hashCode}|${background.toARGB32()}'
        '|${foreground.toARGB32()}',
    draw: () {
      final ui.PictureRecorder recorder = ui.PictureRecorder();
      final Canvas canvas = Canvas(recorder)
        ..scale(_supersample.toDouble(), _supersample.toDouble());
      canvas.drawRRect(
        RRect.fromRectAndRadius(
          Rect.fromLTWH(0, 0, width, _labelHeight),
          const Radius.circular(4),
        ),
        Paint()..color = background,
      );
      final TextPainter painter = layout();
      painter.paint(
        canvas,
        Offset(_labelPadH, (_labelHeight - painter.height) / 2),
      );
      painter.dispose();
      return recorder.endRecording();
    },
    width: w,
    height: h,
    transparent: pdlImageCorners(w, h),
    probes: <PdlPixelProbe>[
      (x: marginX, y: h ~/ 2, color: background),
      (x: w - 1 - marginX, y: h ~/ 2, color: background),
    ],
  );
}

/// La couche des pictogrammes. L'image vient de la propriété `icon` de
/// l'entité ; la taille grandit du zoom 8 au zoom 12.
SymbolStyleLayer pdlWaypointIconLayer({
  required String id,
  required String sourceId,
}) => SymbolStyleLayer(
  id: id,
  sourceId: sourceId,
  iconImage: Expression.get('icon').cast<String>(),
  iconSize: Expression.interpolate<num>(
    const Interpolation.linear(),
    Expression.zoom(),
    <num, Expression<num>>{
      8: const Expression.literal(0.7 / _supersample),
      12: const Expression.literal(1 / _supersample),
    },
  ),
  iconAllowOverlap: const .literal(true),
  iconIgnorePlacement: const .literal(false),
  sortKey: Expression.get('priority').cast<num>(),
);

/// La couche des noms : à droite du pictogramme, sans recouvrement (la
/// collision donne la priorité au plus important), à partir du zoom
/// [kPdlWaypointLabelMinZoom], et seulement pour les points nommés.
SymbolStyleLayer pdlWaypointLabelLayer({
  required String id,
  required String sourceId,
}) => SymbolStyleLayer(
  id: id,
  sourceId: sourceId,
  minZoom: kPdlWaypointLabelMinZoom,
  filter: Expression.notEqual(
    Expression.get('label'),
    const Expression.literal(''),
  ),
  iconImage: Expression.get('label').cast<String>(),
  iconSize: const .literal(1 / _supersample),
  iconAnchor: const .literal(IconAnchor.left),
  // En pixels d'image : 45 × 1/3 = 15 pt, le rayon du pictogramme plus 2 pt.
  iconOffset: const .literal(Offset(45, 0)),
  iconAllowOverlap: const .literal(false),
  sortKey:
      const Expression<num>.literal(0) - Expression.get('priority').cast<num>(),
);
