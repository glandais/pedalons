import 'dart:ui' as ui;

import 'package:material_ui/material_ui.dart';

import '../theme/pdl_tokens.dart';
import 'pdl_blur_group.dart';

/// Les trois rendus du flou que `MOB-20` compare sur un téléphone, choisis à
/// la compilation : `--dart-define=PDL_BLUR=<nom>`.
///
/// Outillage de mesure : l'app livrée reste sur [blur], et l'interrupteur
/// part avec les variantes écartées une fois le choix fait.
enum PdlBlurVariant {
  /// Un `BackdropFilter` par surface.
  blur,

  /// Aucun `BackdropFilter` : la couleur du voile, pleine.
  opaque,

  /// Les surfaces d'un même [PdlBlurGroup] partagent la capture du fond.
  grouped;

  /// Une valeur inconnue lève une erreur : un repli muet ferait mesurer [blur]
  /// sous une autre étiquette.
  static PdlBlurVariant parse(String name) =>
      values.asNameMap()[name] ??
      (throw ArgumentError.value(
        name,
        'PDL_BLUR',
        'Valeurs admises : ${values.map((v) => v.name).join(', ')}',
      ));

  static final PdlBlurVariant _compiled = parse(
    const String.fromEnvironment('PDL_BLUR', defaultValue: 'blur'),
  );

  /// Impose une variante dans un test, qui la remet à `null` en partant.
  @visibleForTesting
  static PdlBlurVariant? debugOverride;

  static PdlBlurVariant get current => debugOverride ?? _compiled;
}

/// A19 — Surface floutée : `ClipRect` + `BackdropFilter`.
///
/// **Coûteux. Interdit dans une liste défilante.** Un `BackdropFilter`
/// déclenche une passe de rendu hors écran à chaque image ; multiplié par les
/// éléments visibles d'un `ListView`, il fait chuter le défilement sous les
/// 60 fps sur un appareil d'entrée de gamme. Son emploi est réservé aux
/// surfaces **fixes et peu nombreuses** :
///
/// * les barres épinglées — `PdlPinnedToolbar`, `PdlActionBar`, `PdlBottomTabs` ;
/// * les boutons posés sur une carte (σ 6 au lieu de σ 12).
///
/// Le `ClipRect` n'est pas optionnel : sans lui, le filtre s'applique à tout
/// l'arbre au-dessus et non à la seule boîte.
class PdlBlurSurface extends StatelessWidget {
  const PdlBlurSurface({
    super.key,
    required this.child,
    required this.color,
    this.sigma = PdlMotion.blurToolbar,
    this.borderRadius,
    this.border,
  });

  final Widget child;

  /// Voile posé au-dessus du flou : `overlay` (barre d'onglets) ou
  /// `overlaySolid` (barres d'outils et d'action).
  final Color color;

  final double sigma;
  final BorderRadius? borderRadius;
  final BoxBorder? border;

  @override
  Widget build(BuildContext context) {
    final PdlBlurVariant variant = PdlBlurVariant.current;
    final Widget veil = DecoratedBox(
      decoration: BoxDecoration(
        color: variant == PdlBlurVariant.opaque
            ? color.withValues(alpha: 1)
            : color,
        borderRadius: borderRadius,
        border: border,
      ),
      child: child,
    );
    return ClipRRect(
      borderRadius: borderRadius ?? BorderRadius.zero,
      child: variant == PdlBlurVariant.opaque ? veil : _blurred(context, veil),
    );
  }

  Widget _blurred(BuildContext context, Widget veil) {
    final ui.ImageFilter filter = ui.ImageFilter.blur(
      sigmaX: sigma,
      sigmaY: sigma,
    );
    return PdlBlurGroup.sigmaOf(context) == sigma
        ? BackdropFilter.grouped(filter: filter, child: veil)
        : BackdropFilter(filter: filter, child: veil);
  }
}
