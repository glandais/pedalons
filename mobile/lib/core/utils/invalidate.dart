import 'package:flutter_riverpod/misc.dart' show ProviderOrFamily;

/// Ce que `WidgetRef.invalidate` et `Ref.invalidate` ont en commun : de quoi
/// écrire une fois la liste de ce qu'un changement invalide (les
/// `notify…Changed`), pour un écran comme pour le canal de changements
/// (ledger `MOB-210`). On passe `ref.invalidate`.
typedef Invalidate = void Function(ProviderOrFamily provider);
