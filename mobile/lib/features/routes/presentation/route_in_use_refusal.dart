import 'package:easy_localization/easy_localization.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../api/generated/export.dart';
import '../../../config/paths.dart';
import '../../../core/pdl/pdl.dart';
import '../../../core/theme/pdl_icons.dart';
import '../../../core/theme/pdl_tokens.dart';
import '../../../core/theme/pdl_typography.dart';
import '../../../keys.dart';
import '../domain/route_in_use.dart';

/// Effacer pour de bon un parcours qui sert encore à des sorties ou des
/// voyages (même supprimés) est refusé : cette feuille dit combien, et liste
/// ceux que la personne peut lire, chacun ouvrant sa fiche.
Future<void> showRouteInUseRefusal(
  BuildContext context, {
  required String teamSlug,
  required RouteInUse details,
}) async {
  final GoRouter router = GoRouter.of(context);
  final String? location = await PdlSheet.show<String>(
    context: context,
    builder: (BuildContext sheetContext) {
      final PdlTypography t = sheetContext.pdlText;
      return PdlSheet(
        key: keys.routeManage.purgeBlockedSheet,
        title: 'routes.purgeBlocked.title'.tr(),
        body: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(
            PdlSpacing.section,
            PdlSpacing.chipGap,
            PdlSpacing.section,
            0,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              Text('routes.purgeBlocked.message'.tr(), style: t.sub),
              const SizedBox(height: PdlSpacing.chipGap),
              Text(
                'routes.purgeBlocked.counts'.tr(
                  namedArgs: <String, String>{
                    'rides': '${details.rides}',
                    'trips': '${details.trips}',
                    'stages': '${details.stages}',
                  },
                ),
                key: keys.routeManage.purgeBlockedCounts,
                style: t.sub,
              ),
              const SizedBox(height: PdlSpacing.chipGap),
              for (final (int index, RouteInUseUsageDto usage)
                  in details.usages.indexed)
                PdlSettingRow(
                  key: keys.routeManage.purgeBlockedUsage(
                    usage.type,
                    usage.slug,
                    index,
                  ),
                  padding: const EdgeInsets.symmetric(
                    vertical: PdlSpacing.chipGap,
                  ),
                  icon: usage.type == 'TRIP' ? PdlIcons.trip : PdlIcons.ride,
                  title: _label(usage),
                  onTap: () => Navigator.of(sheetContext).pop(
                    usage.type == 'TRIP'
                        ? Paths.trip(teamSlug, usage.slug)
                        : Paths.ride(teamSlug, usage.slug),
                  ),
                ),
              if (details.truncated)
                Padding(
                  padding: const EdgeInsets.only(top: PdlSpacing.chipGap),
                  child: Text('routes.purgeBlocked.more'.tr(), style: t.sub),
                ),
            ],
          ),
        ),
        footer: SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.all(PdlSpacing.section),
            child: PdlButton(
              key: keys.visibility.refusalClose,
              label: 'common.close'.tr(),
              variant: PdlButtonVariant.outline,
              fullWidth: true,
              onPressed: () => Navigator.of(sheetContext).pop(),
            ),
          ),
        ),
      );
    },
  );
  if (location != null) router.push(location);
}

/// « Nom », « Voyage — Étape » pour une étape, suivi de « (supprimé) » dans
/// la corbeille.
String _label(RouteInUseUsageDto usage) {
  final String base = usage.stageName == null
      ? usage.name
      : 'routes.purgeBlocked.stage'.tr(
          namedArgs: <String, String>{
            'trip': usage.name,
            'stage': usage.stageName!,
          },
        );
  return usage.deleted
      ? 'routes.purgeBlocked.deletedUsage'.tr(
          namedArgs: <String, String>{'name': base},
        )
      : base;
}
