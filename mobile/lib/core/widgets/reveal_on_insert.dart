import 'dart:math' as math;

import 'package:flutter/rendering.dart';
import 'package:material_ui/material_ui.dart';

import '../theme/pdl_tokens.dart';

/// Amène [child] à l'écran quand il s'insère dans une page qui défile : un
/// refus affiché au-dessus ou au-dessous de l'écran ne se voit pas (ledger
/// `MOB-280`). Ne bouge rien si [child] est déjà entièrement visible.
///
/// La page doit construire tous ses enfants (`SingleChildScrollView`) : une
/// `ListView` ne monte pas un enfant éloigné, qui ne pourrait donc pas se
/// montrer. Une `key` différente à chaque insertion le remontre quand un même
/// bloc en remplace un autre.
class RevealOnInsert extends StatefulWidget {
  const RevealOnInsert({super.key, required this.child});

  final Widget child;

  @override
  State<RevealOnInsert> createState() => _RevealOnInsertState();
}

class _RevealOnInsertState extends State<RevealOnInsert> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _reveal());
  }

  void _reveal() {
    if (!mounted) return;
    final RenderObject? box = context.findRenderObject();
    final ScrollPosition? position = Scrollable.maybeOf(context)?.position;
    if (box == null || position == null) return;
    final RenderAbstractViewport viewport = RenderAbstractViewport.of(box);
    // Les deux défilements où le bloc touche le haut, puis le bas de l'écran :
    // entre les deux, il est visible en entier.
    final double atTop = viewport.getOffsetToReveal(box, 0).offset;
    final double atBottom = viewport.getOffsetToReveal(box, 1).offset;
    final double target;
    if (position.pixels > atTop) {
      target = atTop;
    } else if (position.pixels < atBottom) {
      // Plus haut que l'écran : son début d'abord.
      target = math.min(atBottom, atTop);
    } else {
      return;
    }
    final double offset = target.clamp(
      position.minScrollExtent,
      position.maxScrollExtent,
    );
    if (PdlMotion.reducedOf(context)) {
      position.jumpTo(offset);
    } else {
      position.animateTo(
        offset,
        duration: PdlMotion.stateChange,
        curve: PdlMotion.stateChangeCurve,
      );
    }
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
