import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';

import '../domain/track_key.dart';

/// La couche « Cols et montées » d'un parcours (docs/LEDGER_*.md MOB-264) :
/// décochée à l'arrivée, partagée entre la vignette de la fiche et sa carte
/// plein écran — une page à part que l'état de la fiche n'atteint pas. Elle ne
/// se mémorise pas : elle vit le temps de la fiche.
final routeClimbLayerProvider = StateProvider.autoDispose
    .family<bool, TrackKey>((Ref ref, TrackKey key) => false);

/// La montée dont la feuille de détail est ouverte (à partir de 1), `null`
/// sinon : la carte la dessine alors même couche décochée, la vignette de la
/// fiche comme le plein écran (docs/LEDGER_*.md MOB-264). Posée par
/// `showClimbDetail`, quel que soit l'endroit d'où la feuille s'ouvre.
final routeOpenClimbProvider = StateProvider.autoDispose.family<int?, TrackKey>(
  (Ref ref, TrackKey key) => null,
);
