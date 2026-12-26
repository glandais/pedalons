import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

/// Relève la taille de son enfant et la remonte **après** l'image : la mise
/// en page ne dépend jamais de la valeur qu'elle produit, donc pas de boucle.
/// Rien n'est remonté tant que la taille ne change pas.
///
/// Ce que le hero et le crédit posent sur la carte, et dont elle doit connaître
/// la taille ; la légende d'une page, qui lui prend sa place.
class PdlMeasureSize extends SingleChildRenderObjectWidget {
  const PdlMeasureSize({super.key, required this.onSize, super.child});

  final ValueChanged<Size> onSize;

  @override
  RenderObject createRenderObject(BuildContext context) =>
      _RenderMeasureSize(onSize);

  @override
  void updateRenderObject(BuildContext context, RenderObject renderObject) =>
      (renderObject as _RenderMeasureSize).onSize = onSize;
}

class _RenderMeasureSize extends RenderProxyBox {
  _RenderMeasureSize(this.onSize);

  ValueChanged<Size> onSize;
  Size? _reported;

  @override
  void performLayout() {
    super.performLayout();
    // Copiée : `size` d'un enfant est liée à son objet de rendu.
    final Size measured = Size.copy(size);
    if (measured == _reported) return;
    _reported = measured;
    WidgetsBinding.instance.addPostFrameCallback((Duration _) {
      if (attached) onSize(measured);
    });
  }
}
