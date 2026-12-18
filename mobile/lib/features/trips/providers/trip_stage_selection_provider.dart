import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';

import '../../routes/presentation/widgets/waypoint_selection.dart';
import 'trip_detail_provider.dart';

/// L'étape sélectionnée sur l'écran 24, par voyage.
///
/// La sélection est **partagée** par la carte, la légende et la liste : c'est
/// elle qui fait des trois des vues du même objet plutôt que trois listes
/// juxtaposées. Elle vit hors des widgets pour survivre à leur reconstruction,
/// et surtout pour que changer de sélection **ne reconstruise pas la carte** —
/// `PdlMap` reçoit l'identifiant et repeint deux couches.
///
/// `autoDispose` : la sélection n'a de sens que sur l'écran ouvert.
final selectedStageProvider = StateProvider.autoDispose
    .family<String?, TripKey>((Ref ref, TripKey key) => null);

/// Les étapes décochées dans la légende du plein écran, partagées par la carte
/// encastrée (docs/LEDGER_*.md MOB-224).
final hiddenTripStagesProvider = StateProvider.autoDispose
    .family<Set<String>, TripKey>((Ref ref, TripKey key) => const <String>{});

/// Sur la vue d'une étape (ledger `MOB-261`), les **autres** étapes cochées
/// dans la légende du plein écran : masquées par défaut, elles reviennent en
/// bleu neutre une fois cochées. Partagé par la carte encastrée et son plein
/// écran ; distinct de [hiddenTripStagesProvider], qui reste celui de « Tous ».
final shownTripStagesProvider = StateProvider.autoDispose
    .family<Set<String>, TripKey>((Ref ref, TripKey key) => const <String>{});

/// Le point de parcours choisi sur la page d'un voyage (ledgers `MOB-84`,
/// `MOB-261`), partagé par la carte de l'étape montrée, son plein écran et son
/// profil, sans paramètre à se passer — sur le modèle de
/// `rideWaypointSelectionProvider`. La page le vide à chaque changement de
/// vue : la clé d'un point sans id (`'i$index'`) est la même d'une étape à
/// l'autre.
final tripWaypointSelectionProvider = Provider.autoDispose
    .family<WaypointSelectionController, TripKey>((Ref ref, TripKey key) {
      final WaypointSelectionController controller =
          WaypointSelectionController();
      ref.onDispose(controller.dispose);
      return controller;
    });
