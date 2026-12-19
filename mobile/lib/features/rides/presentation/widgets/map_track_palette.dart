import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/config/config_provider.dart';
import '../../../../core/theme/map_colors.generated.dart';

/// Le ton du fond de carte **rendu** (BRAND-12) : il vient du fond
/// (`ResolvedMapStyle.tone`), jamais du thème. Sans fond résolu, le ton clair.
MapTone watchMapTone(BuildContext context, WidgetRef ref) =>
    ref.watch(mapStyleProvider(Theme.of(context).brightness)).value?.tone ??
    MapTone.light;

/// La palette de ce ton : c'est ce qui garde la barre d'un groupe, la pastille
/// d'une étape et leur tracé sur la même couleur, sur un fond clair comme sur
/// un satellite.
MapPalette watchMapTrackPalette(BuildContext context, WidgetRef ref) =>
    MapPalette.of(watchMapTone(context, ref));
