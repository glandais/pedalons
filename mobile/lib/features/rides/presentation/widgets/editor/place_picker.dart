import 'package:easy_localization/easy_localization.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../../api/generated/export.dart';
import '../../../../../core/pdl/pdl.dart';
import '../../../../../core/theme/pdl_icons.dart';
import '../../../../../core/theme/pdl_tokens.dart';
import '../../../../../keys.dart';
import '../../../../places/domain/place_form.dart';
import '../../../../places/presentation/widgets/place_form_sheet.dart';
import '../../../../places/presentation/widgets/place_notes_button.dart';
import '../../../data/ride_editor_repository.dart';
import 'ride_group_editor.dart';
import 'search_picker_sheet.dart';

/// Ouvre le choix d'un lieu de l'équipe, de départ ([start]) ou d'arrivée :
/// la feuille liste les lieux dès l'ouverture, avant toute saisie, et la
/// recherche part au serveur ; « Créer un lieu » en pied ouvre le formulaire
/// d'un lieu (départ ou arrivée selon [start]) et rend le lieu créé (ledger
/// `API-234`). Le seul sélecteur de lieu de l'app — éditeurs de
/// sortie, de modèle et de voyage. Rend le lieu choisi, ou `null`.
Future<PlaceDetailDto?> showTeamPlacePicker(
  BuildContext context, {
  required RideEditorRepository repo,
  required String teamSlug,
  required bool start,
}) {
  return showSearchPickerSheet<PlaceDetailDto>(
    context,
    title: start
        ? 'rides.editor.startPlace'.tr()
        : 'rides.editor.endPlace'.tr(),
    searchHint: 'rides.editor.placeSearch'.tr(),
    emptyMessage: 'rides.editor.placeEmpty'.tr(),
    idOf: (PlaceDetailDto p) => p.id,
    load: (String? search, int page) async {
      final PlaceListResponse r = await repo.searchPlaces(
        teamSlug,
        start: start,
        search: search,
        page: page,
      );
      return (
        items: r.places.map((TeamPlaceDto p) => p.toDetail()).toList(),
        total: r.total,
      );
    },
    footerBuilder: (BuildContext sheetContext) => SafeArea(
      top: false,
      child: Padding(
        padding: const EdgeInsets.all(PdlSpacing.section),
        child: PdlButton(
          key: keys.rideEditor.createPlaceButton,
          label: 'places.add'.tr(),
          icon: PdlIcons.add,
          variant: PdlButtonVariant.outline,
          fullWidth: true,
          onPressed: () async {
            final TeamPlaceDto? saved = await showPlaceFormSheet(
              sheetContext,
              teamSlug,
              startPlace: start ? true : null,
              endPlace: start ? null : true,
            );
            if (saved == null || !sheetContext.mounted) return;
            Navigator.of(sheetContext).pop(saved.toDetail());
          },
        ),
      ),
    ),
    itemBuilder: (BuildContext _, PlaceDetailDto p, VoidCallback onTap) =>
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: PdlSpacing.section),
          child: PdlPlaceRow(
            kind: start ? PdlPlaceKind.start : PdlPlaceKind.end,
            name: p.name,
            address: p.address,
            onTap: onTap,
          ),
        ),
  );
}

/// La ligne « Lieu de départ » / « Lieu d'arrivée » d'un éditeur : le nom du
/// lieu choisi (ou « Aucun »), une croix pour le retirer, le choix au toucher
/// — [onTap] ouvre [showTeamPlacePicker] ; nul (enregistrement en cours), la
/// ligne est inerte.
///
/// [placeId] dit s'il y a un lieu ; [placeName] est son nom quand on le
/// connaît déjà (sinon « … », le temps de le charger).
class EditorPlaceRow extends StatelessWidget {
  const EditorPlaceRow({
    super.key,
    this.teamSlug,
    required this.start,
    required this.placeId,
    required this.placeName,
    required this.onTap,
    required this.onCleared,
  });

  /// L'équipe du lieu : avec elle, une icône « i » ouvre les notes internes
  /// du lieu ([PlaceNotesButton]) — un éditeur est réservé aux organisateurs.
  final String? teamSlug;
  final bool start;
  final String? placeId;
  final String? placeName;
  final VoidCallback? onTap;
  final VoidCallback onCleared;

  @override
  Widget build(BuildContext context) {
    return PdlSettingRow(
      padding: EdgeInsets.zero,
      icon: start ? PdlIcons.placeStart : PdlIcons.placeEnd,
      title: start
          ? 'rides.editor.startPlace'.tr()
          : 'rides.editor.endPlace'.tr(),
      subtitle: placeId == null
          ? 'rides.editor.placeNone'.tr()
          : (placeName ?? '…'),
      trailing: placeId == null
          ? null
          : Row(
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                if (teamSlug != null)
                  PlaceNotesButton(
                    teamSlug: teamSlug!,
                    placeId: placeId!,
                    placeName: placeName ?? '',
                    kind: start ? PdlPlaceKind.start : PdlPlaceKind.end,
                    enabled: true,
                  ),
                EditorClearButton(onTap: onCleared),
              ],
            ),
      onTap: onTap,
    );
  }
}
