import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';

import '../../../api/generated/export.dart';
import '../../../api/pedalons_api_client.dart';
import '../../../core/pagination/pagination.dart';
import '../../../core/utils/invalidate.dart';
import '../../changes/change_signals.dart';
import '../data/gpx_preview_repository.dart';

/// Un aperçu des outils GPX, pour sa fiche (docs/LEDGER_*.md MOB-178).
///
/// Comme `routeDetailProvider` pour un parcours, **la seule source de la
/// fiche** : tracé, profil, points du parcours, départ. La carte et le profil
/// le lisent à travers `shownRouteProvider(GpxPreviewKey(id))`.
final gpxPreviewProvider = FutureProvider.family<GpxPreviewDto, String>((
  Ref ref,
  String previewId,
) {
  return ref.watch(gpxPreviewsClientProvider).getPreview(previewId: previewId);
});

/// La météo d'un aperçu daté : le cache du serveur seulement (le point
/// d'accès n'appelle jamais le fournisseur), que le planificateur remplit en
/// arrière-plan. `autoDispose` comme celle d'une sortie : une prévision
/// vieillit.
final gpxPreviewWeatherProvider = FutureProvider.autoDispose
    .family<RideWeatherDto, String>(
      (Ref ref, String previewId) =>
          ref.watch(gpxPreviewRepositoryProvider).weather(previewId),
    );

/// « Mes fichiers » : les aperçus encore disponibles de la personne, du plus
/// récent au plus ancien, page après page.
final myGpxPreviewsProvider =
    StateNotifierProvider.autoDispose<
      MyGpxPreviewsNotifier,
      PagedListState<GpxPreviewSummaryDto>
    >((Ref ref) {
      final MyGpxPreviewsNotifier notifier = MyGpxPreviewsNotifier(
        ref.watch(gpxPreviewRepositoryProvider),
      );
      // Le canal de changements relit sur place les pages chargées (ledger
      // `MOB-210`, `MOB-236`).
      ref.listen<int>(
        changesEpochProvider(ChangeList.previews),
        (_, _) => unawaited(notifier.reloadInPlace()),
      );
      return notifier;
    });

class MyGpxPreviewsNotifier extends PagedListNotifier<GpxPreviewSummaryDto> {
  MyGpxPreviewsNotifier(this._repository);

  final GpxPreviewRepository _repository;

  @override
  Future<PageResult<GpxPreviewSummaryDto>> fetchPage(int page) =>
      _repository.listMine(page: page, size: pageSize);

  @override
  Object? itemKey(GpxPreviewSummaryDto item) => item.id;
}

/// **Le** point où l'app dit « un aperçu vient de changer » — créé,
/// dupliqué, modifié ou supprimé : « Mes fichiers » se relit, et la fiche de
/// [previewId] et sa météo si elle est nommée. Le pendant de
/// `notifyRouteChanged`.
void notifyGpxPreviewChanged(WidgetRef ref, {String? previewId}) =>
    invalidateGpxPreviewChanged(ref.invalidate, previewId: previewId);

/// [notifyGpxPreviewChanged] pour qui n'a pas de `WidgetRef` (le canal de
/// changements, ledger `MOB-210`).
void invalidateGpxPreviewChanged(Invalidate invalidate, {String? previewId}) {
  invalidate(myGpxPreviewsProvider);
  if (previewId != null) {
    invalidate(gpxPreviewProvider(previewId));
    invalidate(gpxPreviewWeatherProvider(previewId));
  }
}
