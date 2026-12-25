import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../features/teams/providers/team_access_probe.dart';
import '../../keys.dart';
import '../pdl/pdl.dart';
import '../utils/api_error_handler.dart';

/// L'échec du dernier geste de relecture d'une fiche (sortie, voyage, équipe),
/// ou `null` (docs/LEDGER_*.md MOB-298). La clé est le provider de détail.
///
/// Seul [RefreshFailureNotifier.reread], le geste de la personne, l'écrit : une
/// relecture de fond reste muette. Toute lecture réussie l'efface.
final refreshFailureProvider = NotifierProvider.autoDispose
    .family<RefreshFailureNotifier, ApiError?, FutureProvider<Object?>>(
      RefreshFailureNotifier.new,
    );

class RefreshFailureNotifier extends Notifier<ApiError?> {
  RefreshFailureNotifier(this.detail);

  final FutureProvider<Object?> detail;

  @override
  ApiError? build() {
    // Écoute faible : elle ne déclenche aucune lecture et ne retient pas le
    // détail, qui appartient à la page.
    ref.listen<AsyncValue<Object?>>(detail, weak: true, (
      _,
      AsyncValue<Object?> next,
    ) {
      // Un rechargement en cours n'efface rien, sans quoi le bandeau
      // clignoterait ; un refus remplace la fiche, et n'a plus rien à dire.
      if (next.isLoading) return;
      final Object? error = next.error;
      if (error == null || isTeamAccessRefusal(error)) state = null;
    });
    return null;
  }

  /// Relit le détail et note l'échec, une fois le dernier essai passé. Ne lève
  /// jamais.
  Future<void> reread() async {
    try {
      // `asReload` : sans lui, Riverpod ne remet jamais à zéro son compte de
      // nouveaux essais, et une panne passée priverait ce geste des siens.
      ref.invalidate(detail, asReload: true);
      await ref.read(detail.future);
    } catch (error, stackTrace) {
      // Page quittée : rien à dire.
      if (!ref.mounted) return;
      if (isTeamAccessRefusal(error)) {
        state = null;
        return;
      }
      // Une lecture a réussi entre-temps : la fiche est à jour.
      final AsyncValue<Object?> current = ref.read(detail);
      if (!current.isLoading && !current.hasError) return;
      state = resolveApiError(error, stackTrace);
    }
  }
}

/// Le bandeau « cette page n'a pas pu être actualisée ». Une boîte vide sans
/// échec : il reste en place, pour que ses voisins (la carte native) ne changent
/// pas de rang (docs/LEDGER_*.md MOB-298).
class RefreshFailureBanner extends ConsumerStatefulWidget {
  const RefreshFailureBanner({
    super.key,
    required this.detail,
    required this.onRetry,
  });

  /// Le provider de détail de la page.
  final FutureProvider<Object?> detail;

  /// Répète le geste entier de la page.
  final Future<void> Function() onRetry;

  @override
  ConsumerState<RefreshFailureBanner> createState() =>
      _RefreshFailureBannerState();
}

class _RefreshFailureBannerState extends ConsumerState<RefreshFailureBanner> {
  bool _retrying = false;

  Future<void> _retry() async {
    setState(() => _retrying = true);
    try {
      await widget.onRetry();
    } finally {
      if (mounted) setState(() => _retrying = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final ApiError? failure = ref.watch(refreshFailureProvider(widget.detail));
    if (failure == null) return const SizedBox.shrink();

    return Semantics(
      liveRegion: true,
      child: PdlBanner(
        key: keys.refreshFailure.banner,
        tone: PdlBannerTone.warn,
        fullBleed: true,
        title: 'common.refreshFailed.title'.tr(),
        message: failure.isOffline
            ? 'common.refreshFailed.offline'.tr()
            : 'common.refreshFailed.failed'.tr(),
        action: PdlButton(
          key: keys.refreshFailure.retryButton,
          label: 'common.retry'.tr(),
          variant: PdlButtonVariant.text,
          size: PdlButtonSize.sm,
          loading: _retrying,
          onPressed: _retry,
        ),
      ),
    );
  }
}
