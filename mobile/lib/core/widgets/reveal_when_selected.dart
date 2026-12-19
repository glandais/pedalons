import 'package:material_ui/material_ui.dart';

import '../theme/pdl_tokens.dart';

/// Amène la pastille choisie dans la rangée qui défile : sans lui, le
/// troisième groupe d'une sortie s'ouvrait avec sa pastille hors de l'écran,
/// à droite (ledger `MOB-175`). Ne fait défiler que la rangée, pas la page.
///
/// Partagé par les barres de vue des pages de détail — les groupes d'une
/// sortie (`RideGroupBar`), les étapes d'un voyage.
class RevealWhenSelected extends StatefulWidget {
  const RevealWhenSelected({
    super.key,
    required this.selected,
    required this.child,
  });

  final bool selected;
  final Widget child;

  @override
  State<RevealWhenSelected> createState() => _RevealWhenSelectedState();
}

class _RevealWhenSelectedState extends State<RevealWhenSelected> {
  @override
  void initState() {
    super.initState();
    if (widget.selected) _reveal(animate: false);
  }

  @override
  void didUpdateWidget(RevealWhenSelected old) {
    super.didUpdateWidget(old);
    if (widget.selected && !old.selected) _reveal(animate: true);
  }

  void _reveal({required bool animate}) {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final RenderObject? box = context.findRenderObject();
      final ScrollableState? row = Scrollable.maybeOf(context);
      if (box == null || row == null) return;
      // La rangée, pas la page : la page est un autre `Scrollable`, plus haut.
      if (row.position.axis != Axis.horizontal) return;
      row.position.ensureVisible(
        box,
        alignment: 0.5,
        duration: animate && !PdlMotion.reducedOf(context)
            ? PdlMotion.stateChange
            : Duration.zero,
        alignmentPolicy: ScrollPositionAlignmentPolicy.explicit,
      );
    });
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
