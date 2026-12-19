import 'package:material_ui/material_ui.dart';

import '../theme/pdl_tokens.dart';

/// Les trois formats du trait de rappel de couleur de tracé.
enum PdlColorTrackShape {
  /// 4 × 20, vertical — devant le titre d'une carte de groupe.
  bar,

  /// 14 × 3, horizontal — dans une légende de tracés.
  legend,

  /// 22 × 6, horizontal — la ligne d'un tracé à cocher, où une rampe doit se
  /// lire (docs/LEDGER_*.md MOB-224).
  sample,
}

/// A9 — Trait de rappel de la couleur d'un tracé.
///
/// C'est le lien visuel entre un groupe (ou une étape) et sa polyligne sur la
/// carte : la couleur vient de `MapPalette.multiTrackStroke`, jamais d'une
/// teinte de rôle. Un rectangle plein de rayon 2.
///
/// Comme le tracé, il porte un liseré ([casing], la couleur `casing` du ton) et
/// passe en tireté ([dashed]) au-delà de la septième couleur (BRAND-12).
class PdlColorTrack extends StatelessWidget {
  const PdlColorTrack({
    super.key,
    required this.color,
    this.shape = PdlColorTrackShape.bar,
    this.casing,
    this.dashed = false,
    this.ramp,
  });

  final Color color;
  final PdlColorTrackShape shape;

  /// La couleur du liseré (`MapPalette.casing`), `null` sans liseré.
  final Color? casing;

  /// Le trait en tireté : l'échantillon d'un tracé tireté sur la carte.
  final bool dashed;

  /// Les couleurs d'un tracé qui en change le long de lui-même (le vent), à la
  /// place de [color] et de [dashed].
  final List<Color>? ramp;

  @override
  Widget build(BuildContext context) {
    final bool vertical = shape == PdlColorTrackShape.bar;
    final (double width, double height) = switch (shape) {
      PdlColorTrackShape.bar => (4, 20),
      PdlColorTrackShape.legend => (14, 3),
      PdlColorTrackShape.sample => (22, 6),
    };
    final Color? rim = casing;
    final List<Color>? colors = ramp;
    final Widget stroke = dashed && colors == null
        ? _DashedStroke(color: color, vertical: vertical)
        : DecoratedBox(
            decoration: BoxDecoration(
              color: colors == null ? color : null,
              gradient: colors == null
                  ? null
                  : LinearGradient(
                      begin: vertical
                          ? Alignment.topCenter
                          : Alignment.centerLeft,
                      end: vertical
                          ? Alignment.bottomCenter
                          : Alignment.centerRight,
                      colors: colors,
                    ),
              borderRadius: PdlRadii.trackAll,
            ),
          );
    return Container(
      width: width,
      height: height,
      decoration: BoxDecoration(
        borderRadius: PdlRadii.trackAll,
        border: rim == null ? null : Border.all(color: rim, width: 0.5),
      ),
      child: stroke,
    );
  }
}

/// Le trait tireté d'un échantillon : trois traits égaux séparés de vides
/// égaux, dans le sens de la forme.
class _DashedStroke extends StatelessWidget {
  const _DashedStroke({required this.color, required this.vertical});

  final Color color;
  final bool vertical;

  @override
  Widget build(BuildContext context) {
    final Widget dash = Expanded(child: ColoredBox(color: color));
    final Widget gap = const Spacer();
    final List<Widget> parts = <Widget>[dash, gap, dash, gap, dash];
    return ClipRRect(
      borderRadius: PdlRadii.trackAll,
      // `stretch` : un `ColoredBox` sans enfant n'a pas d'épaisseur à lui, et
      // centré il serait invisible.
      child: Flex(
        direction: vertical ? Axis.vertical : Axis.horizontal,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: parts,
      ),
    );
  }
}
