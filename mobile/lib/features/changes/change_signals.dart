import 'package:flutter_riverpod/legacy.dart';

/// Deux signaux du canal de changements (ledger `MOB-210`) pour les écrans
/// qui se relisent **sur place**, sans repartir d'un état vide : une
/// invalidation reconstruirait le contrôleur (squelette, carte sans tracé,
/// cadrage perdu), alors qu'un signal laisse l'ancien contenu affiché le
/// temps de la relecture.

/// Un cran de plus à chaque relecture demandée des listes paginées (fil,
/// parcours, « Mes fichiers ») : chaque liste l'écoute et se rafraîchit en
/// gardant ses éléments (`loadFirstPage(refreshing: true)`).
final changesEpochProvider = StateProvider<int>((ref) => 0);

/// Une relecture demandée des géométries de parcours des cartes de sortie et
/// de voyage : [slug] nomme le parcours, null veut dire tous ceux que la carte
/// détient. [n] change à chaque demande, de sorte que deux demandes
/// identiques se suivent.
typedef RouteRevision = ({int n, String? slug});

final routeRevisionProvider = StateProvider<RouteRevision>(
  (ref) => (n: 0, slug: null),
);
