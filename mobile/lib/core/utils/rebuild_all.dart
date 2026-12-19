import 'package:material_ui/material_ui.dart';

/// Marque tout le sous-arbre de [context] à reconstruire, sans rien démonter :
/// les états sont conservés.
///
/// Pour un changement de langue : `'clé'.tr()` ne s'abonne à rien, et seul ce
/// qui se reconstruit change de langue. Les pages déjà ouvertes, les en-têtes
/// épinglés et tout widget `const` restaient dans l'ancienne (ledger
/// `MOB-175`).
void rebuildAllBelow(BuildContext context) {
  void rebuild(Element element) {
    element.markNeedsBuild();
    element.visitChildren(rebuild);
  }

  (context as Element).visitChildren(rebuild);
}
