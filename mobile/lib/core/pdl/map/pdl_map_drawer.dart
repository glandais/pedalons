import 'package:material_ui/material_ui.dart';

import '../../theme/pdl_colors.dart';
import '../../theme/pdl_icons.dart';
import '../../theme/pdl_tokens.dart';
import '../../theme/pdl_typography.dart';
import 'pdl_map_buttons.dart';

/// Le tiroir du bas d'une carte plein écran, à passer à
/// `PdlMapHero.bottomLayer`, qui le mesure (docs/LEDGER_*.md MOB-223).
///
/// **Deux positions, pas de crans** : replié à l'arrivée — la poignée [label]
/// et [header] seuls —, ouvert avec [child]. Le glissement ne part que de la
/// poignée : la carte et le réticule du profil gardent le doigt. Le changement
/// de position est immédiat, sans animation : le hero remesure le tiroir et
/// déplace l'échelle, le crédit et les boutons de la carte, une fois et non à
/// chaque image.
///
/// À l'horizontale ([_wide]), [header] se pose à côté de la poignée : la
/// hauteur y manque, la largeur non.
class PdlMapDrawer extends StatefulWidget {
  const PdlMapDrawer({
    super.key,
    required this.label,
    required this.child,
    this.header,
    this.onFolded,
    this.handleKey,
  });

  /// Le mot de la poignée, déjà traduit.
  final String label;

  /// Ce qui reste visible replié : l'interrupteur de mode.
  final Widget? header;

  /// Ce que le tiroir découvre ; pas construit tant qu'il est replié.
  final WidgetBuilder child;

  /// Le tiroir vient de se replier : à l'écran d'effacer de la carte ce que
  /// [child] y montrait.
  final VoidCallback? onFolded;

  final Key? handleKey;

  static const double _wide = 600;

  @override
  State<PdlMapDrawer> createState() => _PdlMapDrawerState();
}

class _PdlMapDrawerState extends State<PdlMapDrawer> {
  bool _open = false;
  double _dragged = 0;

  /// En dessous, un doigt qui a glissé n'a rien demandé.
  static const double _threshold = 16;

  void _set(bool open) {
    if (open == _open) return;
    setState(() => _open = open);
    if (!open) widget.onFolded?.call();
  }

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final Widget? header = widget.header;

    final Widget handle = Semantics(
      button: true,
      expanded: _open,
      label: widget.label,
      onTap: () => _set(!_open),
      child: ExcludeSemantics(
        child: GestureDetector(
          key: widget.handleKey,
          behavior: HitTestBehavior.opaque,
          onTap: () => _set(!_open),
          onVerticalDragStart: (DragStartDetails _) => _dragged = 0,
          onVerticalDragUpdate: (DragUpdateDetails d) =>
              _dragged += d.primaryDelta ?? 0,
          onVerticalDragEnd: (DragEndDetails _) {
            if (_dragged.abs() > _threshold) _set(_dragged < 0);
          },
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: PdlMetrics.tapTarget),
            child: Stack(
              alignment: Alignment.center,
              children: <Widget>[
                Positioned(
                  top: PdlSpacing.badgeGap,
                  child: Container(
                    width: 36,
                    height: 4,
                    decoration: BoxDecoration(
                      color: c.border,
                      borderRadius: PdlRadii.pillAll,
                    ),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.only(top: PdlSpacing.badgeGap),
                  child: Row(
                    children: <Widget>[
                      Expanded(
                        child: Text(
                          widget.label,
                          style: context.pdlText.bodyStrong,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                      Icon(
                        _open ? PdlIcons.chevronDown : PdlIcons.chevronUp,
                        size: 20,
                        color: c.text,
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );

    return PdlMapFloatingCard(
      padding: const EdgeInsets.fromLTRB(
        PdlSpacing.cardTight,
        0,
        PdlSpacing.cardTight,
        PdlSpacing.chipGap,
      ),
      child: LayoutBuilder(
        builder: (BuildContext context, BoxConstraints constraints) {
          final bool beside =
              header != null && constraints.maxWidth >= PdlMapDrawer._wide;
          return Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: <Widget>[
              if (beside)
                Row(
                  children: <Widget>[
                    Expanded(child: handle),
                    const SizedBox(width: PdlSpacing.cardTight),
                    Expanded(
                      flex: 2,
                      child: Padding(
                        padding: const EdgeInsets.only(
                          top: PdlSpacing.badgeGap,
                        ),
                        child: header,
                      ),
                    ),
                  ],
                )
              else ...<Widget>[handle, ?header],
              if (_open)
                Padding(
                  padding: EdgeInsets.only(
                    top: header == null ? 0 : PdlSpacing.chipGap,
                  ),
                  child: Builder(builder: widget.child),
                ),
            ],
          );
        },
      ),
    );
  }
}
