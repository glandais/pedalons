import 'package:material_ui/material_ui.dart';

/// Le sliver d'une section de page, isolée dans son propre calque.
///
/// Le viewport repeint ses slivers à chaque image de défilement, et
/// `SliverToBoxAdapter` — contrairement à `SliverList` — ne pose pas de
/// `RepaintBoundary` : sans celui-ci, chaque section visible est réenregistrée
/// en entier à chaque image, alors que seule sa position change (ledger
/// `MOB-20`, `trip_scroll_repaint_test.dart`).
Widget sectionSliver({required Widget child}) =>
    SliverToBoxAdapter(child: RepaintBoundary(child: child));

/// Le sliver d'une section qui doit survivre à un changement de vue de sa
/// page (la carte d'une sortie de « Tous » à un groupe, ledger `MOB-244` ; celle
/// d'un voyage de « Tous » à une étape, `MOB-261`) : le sliver garde la clé
/// [id] dans toutes les vues, et seule la [KeyedSubtree] intérieure ([key],
/// la clé que les tests cherchent) change. [section] porte la `GlobalKey` qui
/// garde la même instance — la vue native MapLibre n'est pas refaite. La
/// frontière de peinture est celle de [sectionSliver] ; elle est
/// inconditionnelle, sans quoi la section changerait de parent.
Widget stableSectionSliver({
  required String id,
  required Key key,
  required Widget section,
}) => SliverToBoxAdapter(
  key: ValueKey<String>(id),
  child: RepaintBoundary(
    child: KeyedSubtree(key: key, child: section),
  ),
);
