import 'package:material_ui/material_ui.dart';

/// Le sliver d'une section qui doit survivre à un changement de vue de sa
/// page (la carte d'une sortie de « Tous » à un groupe, ledger `MOB-244` ; celle
/// d'un voyage de « Tous » à une étape, `MOB-261`) : le sliver garde la clé
/// [id] dans toutes les vues, et seule la [KeyedSubtree] intérieure ([key],
/// la clé que les tests cherchent) change. [section] porte la `GlobalKey` qui
/// garde la même instance — la vue native MapLibre n'est pas refaite.
Widget stableSectionSliver({
  required String id,
  required Key key,
  required Widget section,
}) => SliverToBoxAdapter(
  key: ValueKey<String>(id),
  child: KeyedSubtree(key: key, child: section),
);
