import 'package:flutter/rendering.dart';
import 'package:material_ui/material_ui.dart';

import '../theme/pdl_tokens.dart';

/// A widget that adds a gentle floating animation to empty state icons.
///
/// Creates a subtle up/down movement that makes empty states feel more
/// alive and inviting rather than static.
class AnimatedEmptyState extends StatefulWidget {
  /// The child widget (typically an icon) to animate.
  final Widget child;

  /// The vertical movement range in pixels.
  final double floatOffset;

  /// The duration of one complete float cycle (up and down).
  final Duration duration;

  /// Whether to enable the animation (default: true).
  final bool animate;

  const AnimatedEmptyState({
    super.key,
    required this.child,
    this.floatOffset = 8.0,
    this.duration = const Duration(seconds: 2),
    this.animate = true,
  });

  @override
  State<AnimatedEmptyState> createState() => _AnimatedEmptyStateState();
}

class _AnimatedEmptyStateState extends State<AnimatedEmptyState>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final Animation<double> _animation;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(duration: widget.duration, vsync: this);

    _animation = Tween<double>(
      begin: 0,
      end: widget.floatOffset,
    ).animate(CurvedAnimation(parent: _controller, curve: Curves.easeInOut));

    if (widget.animate) {
      _controller.repeat(reverse: true);
    }
  }

  @override
  void didUpdateWidget(AnimatedEmptyState oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.animate && !_controller.isAnimating) {
      _controller.repeat(reverse: true);
    } else if (!widget.animate && _controller.isAnimating) {
      _controller.stop();
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    // Respect user's motion preferences
    final reduceMotion = PdlMotion.reducedOf(context);

    if (reduceMotion || !widget.animate) {
      return widget.child;
    }

    return _Floating(offset: _animation, child: widget.child);
  }
}

/// Remonte son enfant de [offset] points **à la peinture seulement**.
///
/// Pas un `AnimatedBuilder` : l'animation ne s'arrête jamais, et chaque
/// reconstruction salissait le `LayoutBuilder` qui entoure le corps d'un
/// `Scaffold` en `extendBody` — toute la page se remettait en place à chaque
/// image, l'icône fût-elle hors de l'écran (ledger `MOB-20`).
class _Floating extends SingleChildRenderObjectWidget {
  const _Floating({required this.offset, required super.child});

  final Animation<double> offset;

  @override
  RenderObject createRenderObject(BuildContext context) =>
      _RenderFloating(offset);

  @override
  void updateRenderObject(BuildContext context, _RenderFloating renderObject) {
    renderObject.offset = offset;
  }
}

class _RenderFloating extends RenderProxyBox {
  _RenderFloating(this._offset);

  Animation<double> _offset;
  set offset(Animation<double> value) {
    if (value == _offset) return;
    if (attached) {
      _offset.removeListener(markNeedsPaint);
      value.addListener(markNeedsPaint);
    }
    _offset = value;
    markNeedsPaint();
  }

  /// Seule l'icône se repeint.
  @override
  bool get isRepaintBoundary => true;

  @override
  void attach(PipelineOwner owner) {
    super.attach(owner);
    _offset.addListener(markNeedsPaint);
  }

  @override
  void detach() {
    _offset.removeListener(markNeedsPaint);
    super.detach();
  }

  Offset get _shift => Offset(0, -_offset.value);

  @override
  void paint(PaintingContext context, Offset offset) =>
      super.paint(context, offset + _shift);

  @override
  bool hitTestChildren(BoxHitTestResult result, {required Offset position}) =>
      result.addWithPaintOffset(
        offset: _shift,
        position: position,
        hitTest: (BoxHitTestResult result, Offset transformed) =>
            super.hitTestChildren(result, position: transformed),
      );

  @override
  void applyPaintTransform(RenderBox child, Matrix4 transform) =>
      transform.translateByDouble(0, _shift.dy, 0, 1);
}
