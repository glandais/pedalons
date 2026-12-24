import 'package:material_ui/material_ui.dart';

import '../theme/enum_colors.dart' show PdlTone;
import '../theme/pdl_colors.dart';
import '../theme/pdl_typography.dart';
import 'pdl_badge.dart';

/// Une colonne chiffrée d'une ligne de montée : longueur, dénivelé, pente
/// moyenne. La valeur est déjà **formatée par l'appelant** (unités comprises).
@immutable
class PdlClimbFigure {
  const PdlClimbFigure({required this.value, required this.label});

  final String value;
  final String label;
}

/// B13 — Ligne de montée répertoriée.
///
/// Badge **plein** de catégorie (seule série de la charte rendue en aplat), nom
/// de la montée, plage kilométrique, puis trois colonnes chiffrées.
///
/// Au-delà de `textScaler.scale(14) > 17`, les trois colonnes ne tiennent plus
/// à droite d'un nom : elles passent en [Wrap] sous le nom. Une pente moyenne
/// tronquée ne veut rien dire.
class PdlClimbRow extends StatelessWidget {
  const PdlClimbRow({
    super.key,
    this.categoryLabel,
    required this.categoryTone,
    required this.name,
    this.range,
    this.figures = const <PdlClimbFigure>[],
    this.onTap,
    this.showDivider = true,
  });

  /// Libellé de catégorie — « HC », « Cat. 1 ». Traduit par l'écran. Nul :
  /// montée sans catégorie, sans badge.
  final String? categoryLabel;

  /// Teinte de la catégorie, dont le [PdlTone.filledStyle] vaut vrai.
  final PdlTone categoryTone;

  final String name;

  /// « 12,4 → 18,1 km », déjà formaté.
  final String? range;

  final List<PdlClimbFigure> figures;
  final VoidCallback? onTap;
  final bool showDivider;

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final bool scaled = MediaQuery.textScalerOf(context).scale(14) > 17;

    final Widget identity = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        Text(
          name,
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
          style: t.bodyStrong,
        ),
        if (range != null) ...<Widget>[
          const SizedBox(height: 2),
          Text(range!, style: t.mono),
        ],
      ],
    );

    final List<Widget> columns = <Widget>[
      for (final PdlClimbFigure f in figures)
        Column(
          crossAxisAlignment: CrossAxisAlignment.end,
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            Text(f.value, style: t.statValue),
            Text(f.label, style: t.xs),
          ],
        ),
    ];

    final Widget content = Padding(
      padding: const EdgeInsets.symmetric(vertical: 10),
      child: LayoutBuilder(
        builder: (BuildContext context, BoxConstraints box) => Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            Row(
              crossAxisAlignment: CrossAxisAlignment.center,
              children: <Widget>[
                if (categoryLabel case final String label) ...<Widget>[
                  PdlBadge(
                    label: label,
                    tone: categoryTone,
                    filled: true,
                    size: PdlBadgeSize.lg,
                  ),
                  const SizedBox(width: 10),
                ],
                Expanded(child: identity),
                if (!scaled && columns.isNotEmpty) ...<Widget>[
                  const SizedBox(width: 10),
                  // Dans une carte étroite, les chiffres se réduisent plutôt que de
                  // déborder : jamais plus de 60 % de la ligne.
                  ConstrainedBox(
                    constraints: BoxConstraints(maxWidth: box.maxWidth * 0.6),
                    child: FittedBox(
                      fit: BoxFit.scaleDown,
                      alignment: AlignmentDirectional.centerEnd,
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: <Widget>[
                          for (int i = 0; i < columns.length; i++) ...<Widget>[
                            if (i > 0) const SizedBox(width: 12),
                            columns[i],
                          ],
                        ],
                      ),
                    ),
                  ),
                ],
              ],
            ),
            if (scaled && columns.isNotEmpty) ...<Widget>[
              const SizedBox(height: 8),
              Wrap(spacing: 16, runSpacing: 4, children: columns),
            ],
          ],
        ),
      ),
    );

    final Widget body = onTap == null
        ? content
        : Semantics(
            button: true,
            child: Material(
              type: MaterialType.transparency,
              child: InkWell(onTap: onTap, child: content),
            ),
          );

    if (!showDivider) return body;
    return DecoratedBox(
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: c.borderSubtle)),
      ),
      child: body,
    );
  }
}
