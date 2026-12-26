import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../api/generated/export.dart';
import '../../../api/pedalons_api_client.dart';
import '../../../core/utils/invalidate.dart';
import '../../auth/domain/auth_state.dart';
import '../../auth/providers/auth_provider.dart';
import '../../rides/providers/ride_detail_provider.dart' show RideKey;
import 'messaging_signals.dart';

/// Le rythme de relecture de la liste quand le canal est coupé.
const Duration kConversationListPoll = Duration(minutes: 1);

/// Les conversations de la personne : la pastille de l'accueil et la page
/// Messages, une seule lecture pour les deux. Nul hors session.
final FutureProvider<ConversationListResponse?> conversationListProvider =
    FutureProvider<ConversationListResponse?>((Ref ref) async {
      if (!ref.watch(authProvider.select((AuthState s) => s.isAuthenticated))) {
        return null;
      }
      final bool live = ref.watch(changeStreamLiveProvider);
      Timer? poll;
      ref.onDispose(() => poll?.cancel());
      final ConversationListResponse list = await ref
          .watch(messagingClientProvider)
          .listMyConversations();
      // Sans messagerie dans aucune de ses équipes, rien à guetter.
      if (!live && list.available && ref.mounted) {
        poll = Timer.periodic(kConversationListPoll, (_) {
          if (appInForeground) ref.invalidateSelf();
        });
      }
      return list;
    });

/// Une conversation : son titre, qui la lit, ce que la personne peut y faire.
final conversationProvider = FutureProvider.autoDispose
    .family<ConversationDto, String>(
      (Ref ref, String id) => ref
          .watch(messagingClientProvider)
          .getConversation(conversationId: id),
    );

/// Les conversations d'une sortie : celle de toute l'équipe et une par groupe.
/// Lu seulement par une fiche dont l'équipe a la messagerie.
final rideConversationsProvider = FutureProvider.autoDispose
    .family<RideConversationsDto, RideKey>(
      (Ref ref, RideKey key) => ref
          .watch(messagingClientProvider)
          .getRideConversations(teamSlug: key.teamSlug, rideSlug: key.rideSlug),
    );

/// Les compteurs et les derniers messages, pas les conversations ouvertes.
void invalidateConversations(Invalidate invalidate) {
  invalidate(conversationListProvider);
  invalidate(rideConversationsProvider);
}
