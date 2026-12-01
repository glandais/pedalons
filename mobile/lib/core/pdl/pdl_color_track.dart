import '../material.dart';

import '../theme/pdl_tokens.dart';

/// Les deux formats du trait de rappel de couleur de tracé.
enum PdlColorTrackShape {
  /// 4 × 20, vertical — devant le titre d'une carte de groupe.
  bar,

  /// 14 × 3, horizontal — dans une légende de tracés.
  legend,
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
  });

  final Color color;
  final PdlColorTrackShape shape;

  /// La couleur du liseré (`MapPalette.casing`), `null` sans liseré.
  final Color? casing;

  /// Le trait en tireté : l'échantillon d'un tracé tireté sur la carte.
  final bool dashed;

  @override
  Widget build(BuildContext context) {
    final bool vertical = shape == PdlColorTrackShape.bar;
    final double width = vertical ? 4 : 14;
    final double height = vertical ? 20 : 3;
    final Color? rim = casing;
    final Widget stroke = dashed
        ? _DashedStroke(color: color, vertical: vertical)
        : DecoratedBox(
            decoration: BoxDecoration(
              color: color,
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
      child: vertical ? Column(children: parts) : Row(children: parts),
    );
  }
}
