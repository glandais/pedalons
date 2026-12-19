import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../keys.dart';
import '../../providers/places_provider.dart';

/// L'icône « i » d'un lieu : elle ouvre ses **notes internes**, que seuls les
/// organisateurs et les admins de l'équipe lisent (`TeamPlaceDto`, jamais
/// `PlaceDetailDto`).
///
/// [enabled] dit si la personne peut les lire — `permissions.canEdit` de la
/// sortie ou du voyage, calculé par le serveur ; un éditeur le passe à vrai.
/// Désactivé, le widget **ne lit pas** le fournisseur : aucune requête. Sans
/// notes, en chargement ou en erreur (un refus, le réseau), il ne montre rien.
///
/// À réserver aux écrans de détail et aux formulaires, jamais aux lignes d'une
/// liste (une requête par ligne).
class PlaceNotesButton extends ConsumerWidget {
  const PlaceNotesButton({
    super.key,
    required this.teamSlug,
    required this.placeId,
    required this.placeName,
    required this.kind,
    required this.enabled,
  });

  final String teamSlug;
  final String placeId;
  final String placeName;
  final PdlPlaceKind kind;
  final bool enabled;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (!enabled) return const SizedBox.shrink();
    final TeamPlaceDto? place = ref
        .watch(teamPlaceProvider((teamSlug: teamSlug, id: placeId)))
        .value;
    final String? notes = place?.notes;
    if (place == null || notes == null || notes.trim().isEmpty) {
      return const SizedBox.shrink();
    }
    // Un éditeur peut ne pas encore connaître le nom : celui du lieu lu fait foi.
    final String name = placeName.trim().isEmpty ? place.name : placeName;
    final String label = 'places.notes.open'.tr(
      namedArgs: <String, String>{'name': name},
    );
    return IconButton(
      key: keys.teamPlaces.notesButton(kind, placeId),
      tooltip: label,
      icon: Icon(PdlIcons.info, size: 20, color: context.pdl.textDimmed),
      constraints: const BoxConstraints(
        minWidth: PdlMetrics.tapTarget,
        minHeight: PdlMetrics.tapTarget,
      ),
      onPressed: () =>
          showPlaceNotesSheet(context, placeName: name, notes: notes),
    );
  }
}

/// Les notes internes de [placeName], dans une feuille.
Future<void> showPlaceNotesSheet(
  BuildContext context, {
  required String placeName,
  required String notes,
}) {
  return PdlSheet.show<void>(
    context: context,
    builder: (BuildContext sheetContext) {
      final PdlTypography t = sheetContext.pdlText;
      return PdlSheet(
        key: keys.teamPlaces.notesSheet,
        title: 'places.notes.title'.tr(
          namedArgs: <String, String>{'name': placeName},
        ),
        bodyPadding: const EdgeInsets.fromLTRB(
          PdlSpacing.section,
          0,
          PdlSpacing.section,
          PdlSpacing.section,
        ),
        children: <Widget>[
          Text(
            'places.notes.visibility'.tr(),
            style: t.xs.copyWith(color: sheetContext.pdl.textDimmed),
          ),
          const SizedBox(height: PdlSpacing.chipGap),
          SelectableText(notes, key: keys.teamPlaces.notesText, style: t.body),
        ],
      );
    },
  );
}
