import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

/// Une commande posée sur une carte, que les marqueurs évitent : son coin, sa
/// marge depuis les bords, sa taille.
///
/// Comptée depuis les bords et non en rectangle : qui la pose n'a pas à
/// connaître la taille de la carte.
@immutable
class PdlMapObstacle {
  const PdlMapObstacle({
    required this.alignment,
    required this.margin,
    required this.size,
  });

  final Alignment alignment;
  final EdgeInsets margin;
  final Size size;

  /// Le rectangle occupé sur une carte de taille [view].
  Rect rectIn(Size view) =>
      alignment.inscribe(size, margin.deflateRect(Offset.zero & view));

  @override
  bool operator ==(Object other) =>
      other is PdlMapObstacle &&
      other.alignment == alignment &&
      other.margin == margin &&
      other.size == size;

  @override
  int get hashCode => Object.hash(alignment, margin, size);
}

/// Ce que `PdlMapHero` pose sur sa carte — la colonne de boutons, « Fermer »,
/// la pilule —, publié à `PdlMap` pour que ses marqueurs ne passent pas dessous
/// (docs/LEDGER_*.md MOB-201). Ce qui occupe le bas est compté par
/// `PdlMapBottomInset`. Hors d'un hero, rien.
class PdlMapObstacles extends InheritedWidget {
  const PdlMapObstacles({super.key, required this.value, required super.child});

  final List<PdlMapObstacle> value;

  static List<PdlMapObstacle> of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<PdlMapObstacles>()?.value ??
      const <PdlMapObstacle>[];

  @override
  bool updateShouldNotify(PdlMapObstacles oldWidget) =>
      !listEquals(oldWidget.value, value);
}
