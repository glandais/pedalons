import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';

import '../../../api/generated/export.dart';
import '../../../core/pagination/pagination.dart';
import '../data/team_repository.dart';
import 'team_providers.dart';

/// La liste paginée de l'onglet « Mes équipes », pour une recherche (`null`
/// sans recherche).
///
/// [myTeamsProvider] reste le **fait transverse** (rôle, accès d'un lien
/// profond) ; cette liste-ci est celle qu'on lit, page après page, comme
/// Découvrir. Avant elle, l'onglet affichait les vingt premières équipes de
/// [myTeamsProvider] sans dire qu'il en restait, et sa recherche locale ne
/// voyait qu'elles.
///
/// Tout ce qui invalide [myTeamsProvider] — rejoindre, quitter, accepter une
/// invitation, revenir au premier plan — recharge aussi cette liste : elle
/// écoute son rechargement. **Sur place** (`reloadInPlace`) : au-delà de vingt
/// équipes, repartir de la première page à chaque réveil de l'app ferait perdre
/// sa place à la personne (docs/LEDGER_*.md MOB-257).
final myTeamsListProvider = StateNotifierProvider.autoDispose
    .family<MyTeamsListNotifier, PagedListState<TeamDetailDto>, String?>((
      ref,
      search,
    ) {
      final MyTeamsListNotifier notifier = MyTeamsListNotifier(
        ref.watch(teamRepositoryProvider),
        search,
      );
      ref.listen<AsyncValue<List<TeamDetailDto>>>(myTeamsProvider, (
        AsyncValue<List<TeamDetailDto>>? previous,
        AsyncValue<List<TeamDetailDto>> next,
      ) {
        final bool reloading =
            next.isLoading && previous != null && !previous.isLoading;
        if (!reloading) return;
        // Le rechargement de [myTeamsProvider] après une invalidation
        // (`notifyTeamChanged`) se fait souvent pendant le build d'un écran
        // qui l'écoute : modifier cette liste dans la foulée lève « Tried to
        // modify a provider while the widget tree was building ». D'où le
        // report à la micro-tâche suivante, une fois le build fini.
        // Déjà en train de se recharger (le tirer-pour-rafraîchir de l'écran
        // recharge les deux) : pas de second appel.
        unawaited(
          Future<void>.microtask(() async {
            if (notifier.mounted && !notifier.isRefreshing) {
              await notifier.reloadInPlace();
            }
          }),
        );
      });
      return notifier;
    });

class MyTeamsListNotifier extends PagedListNotifier<TeamDetailDto> {
  MyTeamsListNotifier(this._repository, this._search);

  final TeamRepository _repository;
  final String? _search;

  @override
  Future<PageResult<TeamDetailDto>> fetchPage(int page) =>
      _repository.fetchMyTeams(search: _search, page: page, size: pageSize);

  @override
  Object? itemKey(TeamDetailDto item) => item.id;

  /// Vrai pendant un rechargement qui garde la liste à l'écran.
  bool get isRefreshing => state.isRefreshing;
}
