import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../config/paths.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/utils/api_error_handler.dart';
import '../../../../keys.dart';
import '../../providers/team_access_probe.dart';
import '../../providers/team_permission_providers.dart';
import '../../providers/team_providers.dart';

/// « Gestion de l'équipe » : le hub d'où partent les écrans d'administration
/// (docs/LEDGER_*.md MOB-165) — une liste, pas des onglets : l'app n'a pas de
/// barre d'onglets imbriquée.
///
/// Les lignes sont celles des onglets du site (`TeamAdminLayout`), dans le
/// même ordre, sans « Programme », que seul le site a (`rideProgram` dans
/// `contracts/routes.yaml`). Ouvert aux organisateurs ; les lignes réservées à
/// l'administration ne sont rendues qu'à un administrateur. Quelqu'un d'autre
/// arrivé ici par un lien lit un refus — rendu par la page, jamais par le
/// routeur, qui ne lit pas l'authentification.
///
/// **Chaque ligne ouvre un écran de l'app** : les lots du plan
/// `docs/plans/archive/2026-11-15-gestion-equipe-mobile.md` les y ont amenés un à un,
/// et plus aucune n'ouvre le site depuis le dernier (ledger `MOB-169`).
class TeamAdminPage extends ConsumerWidget {
  const TeamAdminPage({super.key, required this.teamSlug});

  final String teamSlug;

  /// [teamReadable] faux : l'équipe elle-même s'est refusée, sa page ne
  /// dirait qu'« Équipe indisponible » — le retour mène à « Mes équipes ».
  void _back(BuildContext context, {bool teamReadable = true}) {
    if (context.canPop()) {
      context.pop();
    } else {
      context.go(teamReadable ? Paths.team(teamSlug) : Paths.teams());
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    Widget shell({Widget? body, List<Widget>? slivers}) => PdlScreenScaffold(
      appBar: PdlAppBar(
        title: 'teams.manage.title'.tr(),
        onBack: () => _back(context),
        backSemanticLabel: 'common.back'.tr(),
      ),
      body: body,
      slivers: slivers,
    );

    final AsyncValue<TeamDetailDto> team = ref.watch(
      teamDetailProvider(teamSlug),
    );
    Widget forbidden({required bool teamReadable}) => shell(
      body: PdlEmptyState(
        key: keys.teamAdmin.forbidden,
        variant: PdlEmptyVariant.empty,
        icon: PdlIcons.admin,
        title: 'teams.manage.forbiddenTitle'.tr(),
        message: 'teams.manage.forbiddenMessage'.tr(),
        actions: <Widget>[
          PdlButton(
            key: keys.teamAdmin.forbiddenBack,
            label: 'common.back'.tr(),
            variant: PdlButtonVariant.outline,
            onPressed: () => _back(context, teamReadable: teamReadable),
          ),
        ],
      ),
    );

    final Object? error = team.error;
    // Une équipe que le serveur refuse (403, ou 404 pour une équipe privée
    // dont on n'est pas membre) : un refus, pas une panne à réessayer.
    if (error != null && isTeamAccessRefusal(error)) {
      return forbidden(teamReadable: false);
    }
    // Une fiche déjà lue reste l'écran en cours : une relecture en échec ne le
    // remplace pas par une erreur.
    if (error != null && !team.hasValue) {
      return shell(
        body: PdlEmptyState(
          key: keys.teamAdmin.loadError,
          variant: PdlEmptyVariant.error,
          title: 'common.loadError'.tr(),
          message: getErrorMessage(error),
          actions: <Widget>[
            PdlButton(
              label: 'common.retry'.tr(),
              onPressed: () => ref.invalidate(teamDetailProvider(teamSlug)),
            ),
          ],
        ),
      );
    }

    // `null` tant que la fiche charge : ni lignes, ni refus.
    final bool? organizer = ref.watch(isTeamOrganizerProvider(teamSlug));
    final bool? admin = ref.watch(isTeamAdminProvider(teamSlug));
    if (organizer == null || admin == null) {
      return shell(
        body: const Center(child: CircularProgressIndicator.adaptive()),
      );
    }

    if (!organizer) return forbidden(teamReadable: true);

    final List<_AdminRow> rows = <_AdminRow>[
      if (admin) ...<_AdminRow>[
        _AdminRow(
          key: keys.teamAdmin.settings,
          icon: PdlIcons.settings,
          label: 'teams.manage.settings'.tr(),
          appPath: Paths.teamSettings(teamSlug),
        ),
        _AdminRow(
          key: keys.teamAdmin.members,
          icon: PdlIcons.people,
          label: 'teams.manage.members'.tr(),
          appPath: Paths.teamAdminMembers(teamSlug),
        ),
      ],
      _AdminRow(
        key: keys.teamAdmin.rideTemplates,
        icon: PdlIcons.template,
        label: 'teams.manage.rideTemplates'.tr(),
        appPath: Paths.rideTemplates(teamSlug),
      ),
      _AdminRow(
        key: keys.teamAdmin.places,
        icon: PdlIcons.place,
        label: 'teams.manage.places'.tr(),
        appPath: Paths.teamAdminPlaces(teamSlug),
      ),
      if (admin) ...<_AdminRow>[
        _AdminRow(
          key: keys.teamAdmin.tags,
          icon: PdlIcons.tag,
          label: 'teams.manage.tags'.tr(),
          appPath: Paths.teamAdminTags(teamSlug),
        ),
        _AdminRow(
          key: keys.teamAdmin.pages,
          icon: PdlIcons.page,
          label: 'teams.manage.pages'.tr(),
          appPath: Paths.teamAdminPages(teamSlug),
        ),
      ],
      _AdminRow(
        key: keys.teamAdmin.reports,
        icon: PdlIcons.report,
        label: 'teams.manage.reports'.tr(),
        appPath: Paths.teamAdminReports(teamSlug),
      ),
    ];

    return shell(
      slivers: <Widget>[
        SliverPadding(
          padding: const EdgeInsets.symmetric(vertical: PdlSpacing.chipGap),
          sliver: SliverList.list(
            children: <Widget>[
              for (final _AdminRow row in rows)
                PdlSettingRow(
                  key: row.key,
                  icon: row.icon,
                  title: row.label,
                  showDivider: true,
                  onTap: () => context.push(row.appPath),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

/// Une ligne du hub : un écran de l'app.
class _AdminRow {
  const _AdminRow({
    required this.key,
    required this.icon,
    required this.label,
    required this.appPath,
  });

  final Key key;
  final IconData icon;
  final String label;
  final String appPath;
}
