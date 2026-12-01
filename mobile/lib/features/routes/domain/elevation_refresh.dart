import '../../../api/generated/export.dart';

/// `elevationState` vaut `PENDING` : le profil affiché est l'altitude rapide,
/// et le recalcul HD est programmé (`API-131`). `FAST` veut dire « abandonné »
/// et `HD` « définitif » : rien à attendre dans les deux cas.
///
/// La fiche ne se relit plus par minuterie : le canal de changements
/// (`ELEVATION_HD`) l'invalide quand le recalcul est écrit (ledger `MOB-210`).
bool isElevationPending(String? state) => state == ElevationState.pending.json;
