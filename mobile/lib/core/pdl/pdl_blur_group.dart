import 'package:material_ui/material_ui.dart';

import 'pdl_blur_surface.dart';

/// Les `PdlBlurSurface` de [child] au flou [sigma] partagent une seule capture
/// du fond, sous [PdlBlurVariant.grouped] ; sinon, rend [child] tel quel.
///
/// Un groupe par σ, parce que le moteur ne calcule le flou une seule fois que
/// si tous les filtres du groupe sont égaux. Une surface ne regarde que le
/// groupe **le plus proche** et ne remonte pas plus haut : le fond est capturé
/// au premier filtre peint, et une surface d'une carte qui défile, peinte avant
/// la barre épinglée qui la recouvre, manquerait dans le fond de cette barre.
class PdlBlurGroup extends StatefulWidget {
  const PdlBlurGroup({super.key, required this.sigma, required this.child});

  final double sigma;
  final Widget child;

  /// Le σ du groupe le plus proche ; nul hors d'un groupe.
  static double? sigmaOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<_PdlBlurGroupSigma>()?.sigma;

  @override
  State<PdlBlurGroup> createState() => _PdlBlurGroupState();
}

class _PdlBlurGroupState extends State<PdlBlurGroup> {
  /// Tenue ici : sans clé donnée, `BackdropGroup` en crée une à chaque
  /// reconstruction et tous les filtres du groupe seraient à refaire.
  final BackdropKey _key = BackdropKey();

  @override
  Widget build(BuildContext context) {
    if (PdlBlurVariant.current != PdlBlurVariant.grouped) return widget.child;
    return BackdropGroup(
      backdropKey: _key,
      child: _PdlBlurGroupSigma(sigma: widget.sigma, child: widget.child),
    );
  }
}

class _PdlBlurGroupSigma extends InheritedWidget {
  const _PdlBlurGroupSigma({required this.sigma, required super.child});

  final double sigma;

  @override
  bool updateShouldNotify(_PdlBlurGroupSigma old) => old.sigma != sigma;
}
