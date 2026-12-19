import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart' show UnitSystem;
import '../../../../core/preferences/user_preferences_provider.dart';
import '../../../../core/theme/map_colors.generated.dart';
import '../../../../core/theme/map_palette.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../keys.dart';
import '../../domain/climb_sections.dart';

/// Un point du profil d'une montée : la mesure `M` (mètres) et l'altitude.
typedef ClimbElevationPoint = ({double m, double z});

/// L'altitude des points du tracé entre [s] et [e], bornes interpolées ; vide
/// sans altitude sur tout le tracé de la montée.
List<ClimbElevationPoint> climbElevationPoints(
  List<List<double>> line,
  double s,
  double e,
) {
  final List<List<double>> pts = climbPoints(line, s, e);
  if (pts.length < 2 || pts.any((List<double> p) => p.length < 4)) {
    return const <ClimbElevationPoint>[];
  }
  if (line.any((List<double> p) => p.length < 3)) {
    return const <ClimbElevationPoint>[];
  }
  return <ClimbElevationPoint>[
    for (final List<double> p in pts) (m: p[3], z: p[2]),
  ];
}

/// Le profil de la montée seule, tranche par tranche (docs/LEDGER_*.md
/// MOB-264, plan §2) : l'altitude de ses points remplie par tranches de la
/// couleur de leur pente sur la rampe de la palette des tracés, et le
/// **pourcentage écrit** sur chaque tranche assez large pour le porter (28 dp).
/// Un ▲ et un trait sous l'axe marquent les passages raides.
///
/// C'est un graphe : il suit le **thème**, comme le profil du parcours
/// (BRANDING §3.7).
class ClimbProfile extends ConsumerWidget {
  const ClimbProfile({
    super.key,
    required this.start,
    required this.end,
    required this.points,
    required this.sections,
    this.ramps = const <SteepRamp>[],
    this.offset = 0,
    this.height = 160,
  });

  /// Le pied et le sommet, en mètres (mesure `M`).
  final double start;
  final double end;

  /// L'altitude entre les deux ; vide sans altitude : le profil se dessine
  /// alors depuis la pente des tranches.
  final List<ClimbElevationPoint> points;
  final List<ClimbSection> sections;
  final List<SteepRamp> ramps;

  /// De la mesure `M` au km du parcours (`RouteClimbRef.offset`), ajouté aux
  /// distances **écrites** seulement : le tracé reste dans le repère de sa piste.
  final double offset;
  final double height;

  /// Largeur minimale pour écrire un pourcentage dans une tranche.
  static const double minLabelWidth = 28;

  /// Les tranches qui portent leur pourcentage sur [width] dp de tracé.
  @visibleForTesting
  static List<ClimbSection> labelled(
    List<ClimbSection> sections,
    double start,
    double end,
    double width,
  ) {
    final double span = end - start;
    if (span <= 0) return const <ClimbSection>[];
    return <ClimbSection>[
      for (final ClimbSection s in sections)
        if (s.length / span * width >= minLabelWidth) s,
    ];
  }

  /// « 5 % », « −2 % » : le pourcentage écrit d'une tranche.
  static String gradeLabel(double grade) {
    String value = AppFormatters.formatNumber(roundGrade(grade));
    // Le signe moins typographique du français, comme le site (`Intl` JS) :
    // celui d'`intl` pour Dart reste le trait d'union ASCII.
    if (Intl.getCurrentLocale().startsWith('fr')) {
      value = value.replaceFirst('-', '\u2212');
    }
    return 'routes.climbDetail.sectionGrade'.tr(
      namedArgs: <String, String>{'grade': value},
    );
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final UnitSystem units = ref.watch(unitSystemProvider);
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final MapPalette palette = MapPalette.of(
      toneOfBrightness(Theme.of(context).brightness),
    );

    final List<ClimbElevationPoint> profile = points.length >= 2
        ? points
        : _synthetic();
    final bool real = points.length >= 2;

    final String semantic = <String>[
      for (final ClimbSection s in sections)
        'routes.climbDetail.section'.tr(
          namedArgs: <String, String>{
            'from': AppFormatters.formatDistance(s.from + offset, units),
            'to': AppFormatters.formatDistance(s.to + offset, units),
            'grade': gradeLabel(s.grade),
          },
        ),
    ].join(', ');

    return Semantics(
      label: semantic,
      container: true,
      child: ExcludeSemantics(
        child: SizedBox(
          key: keys.routeDetail.climbProfile,
          height: height,
          width: double.infinity,
          child: CustomPaint(
            painter: ClimbProfilePainter(
              start: start,
              end: end,
              points: profile,
              sections: sections,
              ramps: ramps,
              colorOf: palette.slopeColor,
              background: c.surfaceRaised,
              textColor: c.text,
              dimmedColor: c.textDimmed,
              gradeStyle: t.xs.copyWith(
                color: c.text,
                fontWeight: FontWeight.w700,
              ),
              axisStyle: t.xs.copyWith(color: c.textDimmed),
              textScaler: MediaQuery.textScalerOf(context),
              footLabel:
                  '${AppFormatters.formatDistance(start + offset, units)}\n'
                  '${real ? AppFormatters.formatAltitude(profile.first.z, units) : ''}',
              topLabel:
                  '${AppFormatters.formatDistance(end + offset, units)}\n'
                  '${real ? AppFormatters.formatAltitude(profile.last.z, units) : ''}',
              gradeLabels: <ClimbSection, String>{
                for (final ClimbSection s in sections) s: gradeLabel(s.grade),
              },
            ),
          ),
        ),
      ),
    );
  }

  /// Sans altitude : la montée reconstruite depuis la pente des tranches, du
  /// pied à zéro.
  List<ClimbElevationPoint> _synthetic() {
    double z = 0;
    final List<ClimbElevationPoint> out = <ClimbElevationPoint>[
      (m: start, z: z),
    ];
    for (final ClimbSection s in sections) {
      z += s.grade * s.length / 100;
      out.add((m: s.to, z: z));
    }
    return out;
  }
}

class ClimbProfilePainter extends CustomPainter {
  ClimbProfilePainter({
    required this.start,
    required this.end,
    required this.points,
    required this.sections,
    required this.ramps,
    required this.colorOf,
    required this.background,
    required this.textColor,
    required this.dimmedColor,
    required this.gradeStyle,
    required this.axisStyle,
    required this.textScaler,
    required this.footLabel,
    required this.topLabel,
    required this.gradeLabels,
  });

  final double start;
  final double end;
  final List<ClimbElevationPoint> points;
  final List<ClimbSection> sections;
  final List<SteepRamp> ramps;
  final Color Function(double? grade) colorOf;
  final Color background;
  final Color textColor;
  final Color dimmedColor;
  final TextStyle gradeStyle;
  final TextStyle axisStyle;
  final TextScaler textScaler;
  final String footLabel;
  final String topLabel;
  final Map<ClimbSection, String> gradeLabels;

  static const double _side = 8;
  static const double _topPad = 4;
  static const double _barHeight = 4;
  static const double _separator = 1;

  TextPainter _text(String text, TextStyle style, {TextAlign? align}) =>
      TextPainter(
        text: TextSpan(text: text, style: style),
        textDirection: ui.TextDirection.ltr,
        textScaler: textScaler,
        textAlign: align ?? TextAlign.start,
      )..layout();

  @override
  void paint(Canvas canvas, Size size) {
    if (points.length < 2 || end <= start) return;
    final double plotW = size.width - 2 * _side;
    if (plotW <= 0) return;

    final TextPainter foot = _text(footLabel, axisStyle);
    final TextPainter top = _text(topLabel, axisStyle, align: TextAlign.end);
    final double labelsH = math.max(foot.height, top.height);
    final double axisY = size.height - labelsH - _barHeight - 4;
    final TextPainter sample = _text('0 %', gradeStyle);
    final double plotTop = _topPad + sample.height + 2;
    final double plotH = axisY - plotTop;
    if (plotH <= 8) return;

    double minZ = points.first.z;
    double maxZ = points.first.z;
    for (final ClimbElevationPoint p in points) {
      minZ = math.min(minZ, p.z);
      maxZ = math.max(maxZ, p.z);
    }
    final double range = math.max(maxZ - minZ, 10);
    // Un fond de 12 % sous le point le plus bas : l'aire ne s'écrase pas à zéro.
    final double floorZ = minZ - range * 0.12;
    final double scaleZ = plotH / (range * 1.12);

    double x(double m) => _side + (m - start) / (end - start) * plotW;
    double y(double z) => axisY - (z - floorZ) * scaleZ;

    double zAt(double m) {
      if (m <= points.first.m) return points.first.z;
      for (int i = 1; i < points.length; i++) {
        if (m <= points[i].m) {
          final ClimbElevationPoint a = points[i - 1];
          final ClimbElevationPoint b = points[i];
          final double t = b.m > a.m ? (m - a.m) / (b.m - a.m) : 0;
          return a.z + (b.z - a.z) * t;
        }
      }
      return points.last.z;
    }

    // Une aire par tranche, de la couleur de sa pente.
    for (final ClimbSection s in sections) {
      final double a = math.max(s.from, start);
      final double b = math.min(s.to, end);
      if (b <= a) continue;
      final Path path = Path()..moveTo(x(a), axisY);
      path.lineTo(x(a), y(zAt(a)));
      for (final ClimbElevationPoint p in points) {
        if (p.m > a && p.m < b) path.lineTo(x(p.m), y(p.z));
      }
      path
        ..lineTo(x(b), y(zAt(b)))
        ..lineTo(x(b), axisY)
        ..close();
      canvas.drawPath(path, Paint()..color = colorOf(s.grade));
    }

    // Les séparateurs : 1 dp à la couleur du fond.
    final Paint sep = Paint()
      ..color = background
      ..strokeWidth = _separator;
    for (int i = 1; i < sections.length; i++) {
      final double m = sections[i].from;
      canvas.drawLine(Offset(x(m), y(zAt(m))), Offset(x(m), axisY), sep);
    }

    // Le pourcentage, au milieu de la tranche, au-dessus de la courbe.
    for (final ClimbSection s in ClimbProfile.labelled(
      sections,
      start,
      end,
      plotW,
    )) {
      final String? label = gradeLabels[s];
      if (label == null) continue;
      final TextPainter tp = _text(label, gradeStyle);
      final double mid = (math.max(s.from, start) + math.min(s.to, end)) / 2;
      final double cx = x(mid);
      final double ty = math.max(0, y(zAt(mid)) - tp.height - 2);
      tp.paint(canvas, Offset(cx - tp.width / 2, ty));
    }

    // L'axe.
    canvas.drawLine(
      Offset(_side, axisY),
      Offset(size.width - _side, axisY),
      Paint()
        ..color = dimmedColor
        ..strokeWidth = 1,
    );

    // Les passages raides : un trait sous l'axe, un ▲ à leur point le plus raide.
    for (final SteepRamp r in ramps) {
      final double x0 = x(math.max(r.start, start));
      final double x1 = x(math.min(r.end, end));
      canvas.drawRRect(
        RRect.fromRectAndRadius(
          Rect.fromLTRB(
            x0,
            axisY + 2,
            math.max(x1, x0 + 2),
            axisY + 2 + _barHeight,
          ),
          const Radius.circular(2),
        ),
        Paint()..color = colorOf(r.maxGrade),
      );
      final double cx = x(r.at);
      final double cy = y(zAt(r.at)) + 10;
      final Path tri = Path()
        ..moveTo(cx, cy - 6)
        ..lineTo(cx + 5, cy + 3)
        ..lineTo(cx - 5, cy + 3)
        ..close();
      canvas
        ..drawPath(
          tri,
          Paint()
            ..color = background
            ..style = PaintingStyle.stroke
            ..strokeWidth = 3
            ..strokeJoin = StrokeJoin.round,
        )
        ..drawPath(tri, Paint()..color = textColor);
    }

    // Le pied à gauche, le sommet à droite : distance puis altitude.
    final double labelsY = axisY + 2 + _barHeight + 2;
    foot.paint(canvas, Offset(_side, labelsY));
    top.paint(canvas, Offset(size.width - _side - top.width, labelsY));
  }

  @override
  bool shouldRepaint(ClimbProfilePainter old) =>
      old.start != start ||
      old.end != end ||
      !listEquals(old.points, points) ||
      !listEquals(old.sections, sections) ||
      !listEquals(old.ramps, ramps) ||
      old.background != background ||
      old.textColor != textColor ||
      old.footLabel != footLabel ||
      old.topLabel != topLabel ||
      old.textScaler != textScaler;
}
