import 'package:easy_localization/easy_localization.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../../api/generated/export.dart';
import '../../../../../core/pdl/pdl.dart';
import '../../../../../core/theme/pdl_icons.dart';
import '../../../../../core/theme/pdl_tokens.dart';
import '../../../../../core/utils/formatters.dart';
import '../../../data/ride_editor_repository.dart';
import 'search_picker_sheet.dart';

/// Le choix du parcours d'un groupe, commun aux éditeurs de sortie et de
/// modèle.
Future<RouteDto?> showTeamRoutePicker(
  BuildContext context, {
  required RideEditorRepository repo,
  required String teamSlug,
  required UnitSystem units,
}) => showSearchPickerSheet<RouteDto>(
  context,
  title: 'rides.editor.routePick'.tr(),
  searchHint: 'rides.editor.routeSearch'.tr(),
  emptyMessage: 'rides.editor.routeEmpty'.tr(),
  idOf: (RouteDto r) => r.slug,
  load: (String? search, int page) async {
    final RouteListResponse r = await repo.searchRoutes(
      teamSlug,
      search: search,
      page: page,
    );
    return (items: r.routes, total: r.total);
  },
  itemBuilder: (BuildContext _, RouteDto r, VoidCallback onTap) =>
      PdlSettingRow(
        icon: PdlIcons.route,
        title: r.name,
        subtitle:
            '${AppFormatters.formatDistance(r.distance, units)} · '
            '${AppFormatters.formatElevationGain(r.elevationGain, units)}',
        onTap: onTap,
      ),
);

/// Le choix de la personne capitaine d'un groupe, parmi les membres.
Future<MemberDto?> showTeamLeaderPicker(
  BuildContext context, {
  required RideEditorRepository repo,
  required String teamSlug,
}) => showSearchPickerSheet<MemberDto>(
  context,
  title: 'rides.editor.groupLeader'.tr(),
  searchHint: 'rides.editor.groupLeaderSearch'.tr(),
  emptyMessage: 'rides.editor.groupLeaderEmpty'.tr(),
  idOf: (MemberDto m) => m.user.id,
  load: (String? search, int page) async {
    final MemberListResponse r = await repo.searchMembers(
      teamSlug,
      search: search,
      page: page,
    );
    return (items: r.members, total: r.total);
  },
  itemBuilder: (BuildContext _, MemberDto m, VoidCallback onTap) => Padding(
    // La rangée n'a pas de marge à elle : l'avatar touchait le bord.
    padding: const EdgeInsets.symmetric(horizontal: PdlSpacing.section),
    child: PdlPersonRow(
      name: m.user.displayName,
      imageUrl: m.user.avatarUrl,
      onTap: onTap,
    ),
  ),
);
