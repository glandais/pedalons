import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

import '../theme/pdl_tokens.dart';

/// Fait défiler [controller] pour caler le haut de [anchor] sous [topInset]
/// (une barre épinglée), animé sauf quand le système demande de réduire les
/// animations (`PdlMotion.reducedOf`) — alors d'un saut.
///
/// L'ancre est cherchée telle qu'elle est posée : les slivers d'un
/// `CustomScrollView` hors de l'écran ont leur position même s'ils ne sont
/// pas peints. Sans ancre posée, rien ne bouge.
Future<void> revealInScroll(
  BuildContext context,
  ScrollController controller,
  GlobalKey anchor, {
  double topInset = 0,
}) async {
  if (!controller.hasClients) return;
  final RenderObject? box = anchor.currentContext?.findRenderObject();
  if (box == null || !box.attached) return;
  final double target =
      RenderAbstractViewport.of(box).getOffsetToReveal(box, 0).offset -
      topInset;
  final ScrollPosition position = controller.position;
  final double offset = target.clamp(
    position.minScrollExtent,
    position.maxScrollExtent,
  );
  if (PdlMotion.reducedOf(context)) {
    controller.jumpTo(offset);
    return;
  }
  await controller.animateTo(
    offset,
    duration: PdlMotion.stateChange,
    curve: PdlMotion.stateChangeCurve,
  );
}

/// [revealInScroll] pour une ancre loin dans la page, peut-être pas encore
/// posée : sans elle, on saute d'abord au bas de la page pour qu'elle le soit,
/// puis on la cale en haut — sous [topInset] (une barre épinglée) —, trois
/// essais au plus, un cadre entre chacun. Rien ne bouge une fois [context]
/// démonté.
Future<void> revealFarInScroll(
  BuildContext context,
  ScrollController scroll,
  GlobalKey anchor, {
  double Function()? topInset,
}) async {
  for (int attempt = 0; attempt < 3; attempt++) {
    if (!context.mounted || !scroll.hasClients) return;
    final RenderObject? box = anchor.currentContext?.findRenderObject();
    if (box == null || !box.attached) {
      scroll.jumpTo(scroll.position.maxScrollExtent);
      await WidgetsBinding.instance.endOfFrame;
      continue;
    }
    await revealInScroll(
      context,
      scroll,
      anchor,
      topInset: topInset?.call() ?? 0,
    );
    return;
  }
}

/// Amène le sliver de [sliverKey] — une barre épinglée — en haut de la page.
/// Déjà atteinte ou dépassée, la page ne bouge pas, sauf [always] : changer
/// de vue d'une manière qui refait tout le contenu sous la barre y ramène
/// (plan 2026-12-11-page-sortie-groupes §3). Sans sliver posé, rien ne bouge.
void scrollToPinnedSliver(
  BuildContext context,
  ScrollController scroll,
  GlobalKey sliverKey, {
  required bool always,
}) {
  if (!context.mounted || !scroll.hasClients) return;
  final RenderObject? bar = sliverKey.currentContext?.findRenderObject();
  if (bar is! RenderSliver || !bar.attached) return;
  final double top = bar.constraints.precedingScrollExtent;
  final ScrollPosition position = scroll.position;
  if (position.pixels >= top - 0.5 && !always) return;
  final double target = top.clamp(
    position.minScrollExtent,
    position.maxScrollExtent,
  );
  if ((position.pixels - target).abs() < 0.5) return;
  if (PdlMotion.reducedOf(context)) {
    scroll.jumpTo(target);
  } else {
    scroll.animateTo(
      target,
      duration: PdlMotion.stateChange,
      curve: PdlMotion.stateChangeCurve,
    );
  }
}
