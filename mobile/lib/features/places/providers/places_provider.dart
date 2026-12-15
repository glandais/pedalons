import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';

import '../../../api/generated/export.dart';
import '../../../core/pagination/pagination.dart';
import '../../rides/providers/ride_editor_providers.dart';
import '../../teams/providers/team_providers.dart';
import '../data/places_repository.dart';
import '../domain/place_filters.dart';

/// La recherche courante de l'écran « Lieux » d'une équipe.
final placeFiltersProvider = StateProvider.autoDispose
    .family<PlaceFilters, String>(
      (Ref ref, String teamSlug) => PlaceFilters(teamSlug: teamSlug),
    );

/// Ce qui vient d'arriver à un lieu de [teamSlug].
enum PlaceChangeKind { created, updated, deleted }

/// Un lieu créé, réécrit ou supprimé — ce que [notifyPlacesChanged] annonce
/// aux listes ouvertes.
@immutable
class PlaceChange {
  const PlaceChange.created(this.teamSlug, TeamPlaceDto this.place)
    : kind = PlaceChangeKind.created,
      placeId = null;

  const PlaceChange.updated(this.teamSlug, TeamPlaceDto this.place)
    : kind = PlaceChangeKind.updated,
      placeId = null;

  const PlaceChange.deleted(this.teamSlug, String this.placeId)
    : kind = PlaceChangeKind.deleted,
      place = null;

  final String teamSlug;
  final PlaceChangeKind kind;

  /// Le lieu tel que le serveur l'a rendu (création, modification).
  final TeamPlaceDto? place;

  /// Le lieu supprimé.
  final String? placeId;
}

/// Le dernier changement annoncé : les listes ouvertes l'écoutent
/// ([teamPlacesProvider]) ; une liste ouverte ensuite lit le serveur, à jour.
final _placeChangeProvider = StateProvider<PlaceChange?>((Ref ref) => null);

/// Un lieu de l'équipe, notes internes comprises : la source de l'icône
/// « i » des écrans de détail et des éditeurs, et du lieu que ceux-ci nomment
/// ([editorPlaceProvider]).
final teamPlaceProvider = FutureProvider.autoDispose
    .family<TeamPlaceDto, ({String teamSlug, String id})>(
      (Ref ref, ({String teamSlug, String id}) key) =>
          ref.watch(placesRepositoryProvider).get(key.teamSlug, key.id),
    );

/// Les lieux d'une équipe, page par page (20), pour une recherche donnée.
final teamPlacesProvider = StateNotifierProvider.autoDispose
    .family<TeamPlacesNotifier, PagedListState<TeamPlaceDto>, PlaceFilters>((
      Ref ref,
      PlaceFilters filters,
    ) {
      final TeamPlacesNotifier notifier = TeamPlacesNotifier(
        ref.watch(placesRepositoryProvider),
        filters,
      );
      ref.listen<PlaceChange?>(_placeChangeProvider, (
        PlaceChange? _,
        PlaceChange? change,
      ) {
        if (change != null) notifier.apply(change);
      });
      return notifier;
    });

class TeamPlacesNotifier extends PagedListNotifier<TeamPlaceDto> {
  TeamPlacesNotifier(this._repository, this._filters);

  final PlacesRepository _repository;
  final PlaceFilters _filters;

  @override
  Future<PageResult<TeamPlaceDto>> fetchPage(int page) {
    return _repository.fetchPlaces(
      filters: _filters,
      page: page,
      size: pageSize,
    );
  }

  @override
  Object? itemKey(TeamPlaceDto item) => item.id;

  /// Reporte [change] dans la liste **sans la recharger** quand c'est
  /// possible — la personne garde sa place :
  ///
  /// * un lieu supprimé quitte la liste ;
  /// * un lieu réécrit est remplacé à sa place — sauf sous une recherche, où
  ///   il ne lui correspond peut-être plus, et sauf s'il a **changé de nom**
  ///   alors que des pages restent à lire : la liste est triée par nom, le
  ///   serveur le range ailleurs, et la page suivante, découpée sur le nouvel
  ///   ordre, sauterait un lieu. La liste est alors relue ;
  /// * un lieu créé n'a pas de place connue (l'ordre est celui du serveur) :
  ///   la liste est relue, ses lignes restant à l'écran entre-temps.
  void apply(PlaceChange change) {
    if (change.teamSlug != _filters.teamSlug || !mounted) return;
    switch (change.kind) {
      case PlaceChangeKind.deleted:
        unawaited(removeItem(change.placeId!));
      case PlaceChangeKind.updated:
        final TeamPlaceDto place = change.place!;
        TeamPlaceDto? shown;
        for (final TeamPlaceDto item in state.items) {
          if (item.id == place.id) shown = item;
        }
        // Le tri du serveur : `lower(name)`, puis l'identifiant.
        final bool keepsRank =
            shown != null &&
            (!state.hasMore ||
                shown.name.toLowerCase() == place.name.toLowerCase());
        if (_filters.isFiltered ||
            !keepsRank ||
            !replaceItem(place.id, place)) {
          unawaited(refresh());
        }
      case PlaceChangeKind.created:
        unawaited(refresh());
    }
  }
}

/// **Le** point où l'app dit « un lieu d'une équipe vient de changer » — créé,
/// réécrit ou supprimé (docs/LEDGER_*.md MOB-168).
///
/// Les listes ouvertes de l'écran « Lieux » reportent le changement
/// ([TeamPlacesNotifier.apply]), et le lieu que les éditeurs de sortie et de
/// voyage ont déjà lu pour le nommer et en tirer le fuseau
/// ([editorPlaceProvider]) est relu — un éditeur resté ouvert sous l'écran
/// montrerait sinon l'ancien nom, ou un lieu supprimé. Leur recherche de
/// lieux, elle, n'a pas de cache : elle interroge le serveur à chaque
/// ouverture de la feuille.
///
/// Un lieu **supprimé** fait aussi relire la fiche de l'équipe
/// ([teamDetailProvider], jamais libéré) : elle nomme les lieux par défaut, et
/// une sortie créée ensuite partirait d'un lieu disparu, que le serveur refuse
/// (docs/LEDGER_*.md API-234). Les écrans ouverts dessous gardent la fiche
/// qu'ils montrent pendant la relecture.
///
/// Prend le **conteneur**, comme `notifyTeamChanged` : l'écriture est une
/// requête, et l'écran qui l'a lancée peut être quitté avant sa réponse.
void notifyPlacesChanged(ProviderContainer container, PlaceChange change) {
  container.read(_placeChangeProvider.notifier).state = change;
  container.invalidate(editorPlaceProvider);
  container.invalidate(teamPlaceProvider);
  if (change.kind == PlaceChangeKind.deleted) {
    container.invalidate(teamDetailProvider(change.teamSlug));
  }
}
