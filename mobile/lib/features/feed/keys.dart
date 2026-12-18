import 'package:flutter/widgets.dart';

import '../../api/generated/export.dart';
import '../teams/presentation/widgets/team_sections.dart';

class _FeedKey extends ValueKey<String> {
  const _FeedKey(String value) : super('feed_$value');
}

/// Le fil de publications, sur l'accueil comme dans une équipe.
class FeedKeys {
  /// La carte d'une publication du fil, par son slug.
  ValueKey<String> card(String slug) => _FeedKey('card_$slug');

  /// L'état vide d'une recherche ou de filtres qui ne trouvent rien.
  final filteredEmptyState = const _FeedKey('filteredEmptyState');

  /// « Effacer les filtres » de cet état vide, quand plus que la recherche
  /// filtre (type, « Je participe »…).
  final clearFiltersButton = const _FeedKey('clearFiltersButton');

  final searchField = const _FeedKey('searchField');

  /// Le badge « En cours » d'une sortie ou d'un voyage, par son slug.
  ValueKey<String> underWayBadge(String slug) => _FeedKey('underWay_$slug');

  /// La barre de places d'une sortie plafonnée, sur la carte du fil.
  ValueKey<String> seatsBar(String slug) => _FeedKey('seatsBar_$slug');

  /// Le badge « Terminée » d'un voyage, par son slug.
  ValueKey<String> finishedBadge(String slug) => _FeedKey('finished_$slug');

  /// Le badge de visibilité d'une carte, par son slug — posé seulement quand
  /// la visibilité diffère de celle de l'équipe (règle R1).
  ValueKey<String> visibilityBadge(String slug) => _FeedKey('visibility_$slug');

  /// « Groupe B · Place de la Mairie » sous le départ d'une carte de sortie,
  /// par son slug (règle R11).
  ValueKey<String> groupPlaceLine(String slug) => _FeedKey('groupPlace_$slug');

  /// Le compte de personnes d'une carte de voyage, par son slug (règle R4).
  ValueKey<String> tripParticipantCount(String slug) =>
      _FeedKey('tripParticipants_$slug');

  /// L'état vide absolu (« Rien à l'agenda pour le moment »).
  final emptyState = const _FeedKey('emptyState');

  /// La ligne du nombre de résultats (« 5 sorties et voyages à venir »).
  final resultCount = const _FeedKey('resultCount');

  /// La puce « Portée » du fil d'accueil (règle RL2).
  final scopeChip = const _FeedKey('scopeChip');

  /// Un segment de la période : « Tout » / « Toutes les dates »
  /// (`period_all`), « Je participe » (`period_participating`) ou « Plus tôt »
  /// (`period_earlier`) — règles RL3 et RL15.
  ValueKey<String> period(AgendaScope period) =>
      _FeedKey('period_${period.name}');

  /// L'en-tête de la section « À venir » (règle RL15).
  final upcomingSection = const _FeedKey('upcomingSection');

  /// L'en-tête de la section « Plus tôt » (règle RL15).
  final earlierSection = const _FeedKey('earlierSection');

  /// La puce d'un type de publication ; `null` pour « Tout ».
  ValueKey<String> typeChip(PublicationType? type) =>
      _FeedKey('typeChip_${type?.json ?? 'all'}');
}
