import 'package:flutter_riverpod/legacy.dart';

/// Deux signaux du canal de changements (ledger `MOB-210`) pour les écrans
/// qui se relisent **sur place**, sans repartir d'un état vide : une
/// invalidation reconstruirait le contrôleur (squelette, carte sans tracé,
/// cadrage perdu), alors qu'un signal laisse l'ancien contenu affiché le
/// temps de la relecture.

/// Les listes paginées que le canal relit sur place, chacune avec son époque :
/// un aperçu enregistré ne relit pas le fil (ledger `MOB-236`).
enum ChangeList { feed, routes, previews }

/// Un cran de plus à chaque relecture demandée d'une liste paginée : la liste
/// l'écoute et relit **toutes** les pages qu'elle a chargées en gardant ses
/// éléments à l'écran (`PagedListNotifier.reloadInPlace`, ledger `MOB-236`).
/// Le canal n'incrémente qu'une fois par rafale (`MOB-237`).
final changesEpochProvider = StateProvider.family<int, ChangeList>(
  (ref, ChangeList list) => 0,
);

/// Une relecture demandée des géométries de parcours des cartes de sortie et
/// de voyage : [slug] nomme le parcours, null veut dire tous ceux que la carte
/// détient. [n] change à chaque demande, de sorte que deux demandes
/// identiques se suivent.
typedef RouteRevision = ({int n, String? slug});

final routeRevisionProvider = StateProvider<RouteRevision>(
  (ref) => (n: 0, slug: null),
);
