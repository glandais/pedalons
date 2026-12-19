import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../../api/generated/export.dart';
import '../../../../../config/paths.dart';
import '../../../../../core/pdl/pdl.dart';
import '../../../../../core/theme/enum_colors.dart';
import '../../../../../core/theme/pdl_colors.dart';
import '../../../../../core/theme/pdl_icons.dart';
import '../../../../../core/theme/pdl_tokens.dart';
import '../../../../../core/theme/pdl_typography.dart';
import '../../../../../core/utils/formatters.dart';
import '../../../../../keys.dart';
import '../../../../auth/domain/auth_state.dart';
import '../../../../auth/providers/auth_provider.dart';
import '../../../../rides/presentation/ride_editor_location.dart';
import '../../../../rides/presentation/widgets/templates/ride_template_summary.dart';
import '../../../domain/team_member_limit.dart';
import '../../pages/team_admin_members_page.dart';
import '../team_full_banner.dart';
import 'dashboard_section.dart';

// ─────────────────────────────────────────────────── créer depuis un modèle

/// « Créer depuis un modèle » : les modèles de sortie de l'équipe, leur nombre
/// de groupes et leur prochain numéro. Une ligne ouvre l'éditeur de sortie
/// partant du modèle ; « Gérer les modèles » ouvre leur liste dans l'app
/// (ledger `MOB-78`). Sans modèle, « Créer un modèle » ouvre son formulaire
/// (docs/LEDGER_*.md MOB-242).
class DashboardTemplates extends StatelessWidget {
  const DashboardTemplates({
    super.key,
    required this.teamSlug,
    required this.list,
  });

  final String teamSlug;
  final RideTemplateListResponse list;

  @override
  Widget build(BuildContext context) {
    return DashboardSection(
      key: keys.teamDashboard.templates,
      title: 'teams.dashboard.templates.title'.tr(),
      onViewAll: () => context.push(Paths.rideTemplates(teamSlug)),
      actionLabel: 'teams.dashboard.templates.manage'.tr(),
      actionKey: keys.teamDashboard.templatesManageButton,
      child: list.templates.isEmpty
          ? PdlCard(
              flat: true,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: <Widget>[
                  Text(
                    'teams.dashboard.templates.empty'.tr(),
                    style: context.pdlText.sub.copyWith(
                      color: context.pdl.textDimmed,
                    ),
                  ),
                  const SizedBox(height: PdlSpacing.chipGap),
                  PdlButton(
                    key: keys.teamDashboard.templateCreateButton,
                    label: 'lists.createLabel.template'.tr(),
                    icon: PdlIcons.add,
                    variant: PdlButtonVariant.outline,
                    size: PdlButtonSize.sm,
                    onPressed: () =>
                        context.push(Paths.rideTemplateNew(teamSlug)),
                  ),
                ],
              ),
            )
          : PdlCard(
              padding: PdlCardPadding.none,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: <Widget>[
                  for (int i = 0; i < list.templates.length; i++)
                    Padding(
                      padding: const EdgeInsets.symmetric(
                        horizontal: PdlSpacing.cardTight,
                      ),
                      child: PdlSettingRow(
                        key: keys.teamDashboard.templateRow(
                          list.templates[i].slug,
                        ),
                        title: list.templates[i].name,
                        icon: PdlIcons.template,
                        subtitle: rideTemplateSummary(list.templates[i]),
                        onTap: () => context.push(
                          rideNewLocation(
                            teamSlug,
                            templateSlug: list.templates[i].slug,
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ),
    );
  }
}

// ──────────────────────────────────────────────────────────── administration

/// « Administration » : membres par rôle, nouveaux membres, fonctionnalités
/// activées, état du webhook, et les gestes d'un administrateur.
///
/// La répartition par rôle est `team.memberCountByRole` et les fonctionnalités
/// sont les `enable*` de l'équipe : l'API ne les répète pas dans le bloc
/// `admin`, l'écran les lit là où elles sont.
class DashboardAdmin extends ConsumerWidget {
  const DashboardAdmin({super.key, required this.team, required this.data});

  final TeamDetailDto team;
  final TeamDashboardAdminDto data;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final MemberCountByRoleDto? split = team.memberCountByRole;
    // Plafond de l'offre Essentielle (docs/LEDGER_*.md BILL-10) : nul pour une
    // équipe en offre Illimitée. À la limite, l'invitation serait refusée — le bouton
    // le dit d'avance, le texte dit pourquoi. L'administration de la plateforme
    // n'y est pas tenue : le serveur accepte son invitation.
    final bool platformAdmin = ref.watch(
      authProvider.select(
        (AuthState s) => s.user?.platformRole == 'PLATFORM_ADMIN',
      ),
    );
    final int? limit = team.memberLimit;
    final bool full = isTeamFull(team) && !platformAdmin;
    // Ce que l'équipe a vraiment : sorties et voyages exigent les parcours
    // (docs/LEDGER_*.md WEB-365).
    final List<String> features = <String>[
      if (team.enableRides && team.enableRoutes) 'rides',
      if (team.enableRoutes) 'routes',
      if (team.enableTrips && team.enableRoutes) 'trips',
      if (team.enablePosts) 'posts',
      if (team.enableAds) 'ads',
      if (team.enableMemberDirectory) 'directory',
    ];

    return DashboardSection(
      key: keys.teamDashboard.admin,
      title: 'teams.dashboard.admin.title'.tr(),
      child: PdlCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            Text(
              limit == null
                  ? 'teams.membersList.count'.plural(team.memberCount)
                  : 'teams.dashboard.admin.memberCountOfLimit'.tr(
                      namedArgs: <String, String>{
                        'count': '${team.memberCount}',
                        'limit': '$limit',
                      },
                    ),
              key: keys.teamDashboard.memberCount,
              style: t.sectionTitle,
            ),
            if (full && limit != null) ...<Widget>[
              const SizedBox(height: PdlSpacing.chipGap),
              TeamFullBanner(
                key: keys.teamDashboard.memberLimitReached,
                limit: limit,
                over: isTeamOverLimit(team),
              ),
            ],
            if (split != null) ...<Widget>[
              const SizedBox(height: PdlSpacing.chipGap),
              _RoleSplit(split: split),
            ],
            const SizedBox(height: PdlSpacing.section),
            _Label('teams.dashboard.admin.newestMembers'.tr()),
            if (data.newestMembers.members.isEmpty)
              Text('teams.dashboard.admin.noNewMembers'.tr(), style: t.sub)
            else
              for (final MemberDto m in data.newestMembers.members)
                PdlPersonRow(
                  name: m.user.displayName,
                  imageUrl: m.user.avatarUrl,
                  avatarSize: 32,
                  subtitle: _joined(m.joinedAt),
                ),
            const SizedBox(height: PdlSpacing.section),
            _Label('teams.dashboard.admin.features'.tr()),
            if (features.isEmpty)
              Text('teams.dashboard.admin.noFeature'.tr(), style: t.sub)
            else
              Wrap(
                spacing: PdlSpacing.badgeGap,
                runSpacing: PdlSpacing.badgeGap,
                children: <Widget>[
                  for (final String f in features)
                    PdlBadge(
                      label: 'teams.dashboard.admin.feature.$f'.tr(),
                      tone: PdlFamily.indigo.soft(c),
                      icon: PdlIcons.check,
                    ),
                ],
              ),
            const SizedBox(height: PdlSpacing.section),
            _Webhook(
              webhook: data.webhook,
              titleKey: 'teams.dashboard.admin.webhook.title',
              fallbackTitleKey: 'teams.editor.webhook.title',
            ),
            if (data.commentWebhook?.configured ?? false) ...<Widget>[
              const SizedBox(height: PdlSpacing.chipGap),
              _Webhook(
                webhook: data.commentWebhook!,
                titleKey: 'teams.dashboard.admin.commentWebhook.title',
                fallbackTitleKey: 'teams.editor.commentWebhook.title',
              ),
            ],
            const SizedBox(height: PdlSpacing.section),
            Wrap(
              spacing: PdlSpacing.chipGap,
              runSpacing: PdlSpacing.chipGap,
              children: <Widget>[
                PdlButton(
                  key: keys.teamDashboard.inviteButton,
                  label: 'teams.dashboard.admin.invite'.tr(),
                  icon: PdlIcons.personAdd,
                  size: PdlButtonSize.sm,
                  enabled: !full,
                  // L'écran des membres, feuille d'invitation ouverte
                  // (ledger `MOB-167`).
                  onPressed: () =>
                      context.push(teamAdminMembersInviteLocation(team.slug)),
                ),
                PdlButton(
                  key: keys.teamDashboard.manageMembersButton,
                  label: 'teams.dashboard.admin.manageMembers'.tr(),
                  icon: PdlIcons.people,
                  variant: PdlButtonVariant.outline,
                  size: PdlButtonSize.sm,
                  // Un écran de l'app (ledger `MOB-167`).
                  onPressed: () =>
                      context.push(Paths.teamAdminMembers(team.slug)),
                ),
                PdlButton(
                  label: 'teams.dashboard.admin.settings'.tr(),
                  icon: PdlIcons.settings,
                  variant: PdlButtonVariant.text,
                  size: PdlButtonSize.sm,
                  // Un écran de l'app (ledger `MOB-166`).
                  onPressed: () => context.push(Paths.teamSettings(team.slug)),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  static String? _joined(String? joinedAt) {
    final DateTime? at = AppFormatters.tryParseDisplayTime(joinedAt);
    return at == null ? null : AppFormatters.formatRelative(at);
  }
}

class _Label extends StatelessWidget {
  const _Label(this.text);

  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: PdlSpacing.badgeGap),
      child: Text(text, style: context.pdlText.bodyStrong),
    );
  }
}

/// La barre empilée administrateurs / organisateurs / membres, et sa légende.
///
/// Les teintes sont celles des rôles (`TeamRoleTone`, issu de
/// `contracts/brand-colors.yaml`) : un rôle a la même couleur ici que sur son
/// badge.
class _RoleSplit extends StatelessWidget {
  const _RoleSplit({required this.split});

  final MemberCountByRoleDto split;

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final List<(int, Color, String)> parts = <(int, Color, String)>[
      (
        split.admins,
        TeamRole.admin.tone(c).fill,
        'teams.dashboard.admin.roles.admins'.plural(split.admins),
      ),
      (
        split.organizers,
        TeamRole.organizer.tone(c).fill,
        'teams.dashboard.admin.roles.organizers'.plural(split.organizers),
      ),
      (
        split.members,
        TeamRole.member.tone(c).fill,
        'teams.dashboard.admin.roles.members'.plural(split.members),
      ),
    ];
    final int total = split.admins + split.organizers + split.members;

    return Semantics(
      label:
          '${'teams.dashboard.admin.roleSplit'.tr()} : '
          '${parts.map(((int, Color, String) p) => p.$3).join(', ')}',
      excludeSemantics: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          ClipRRect(
            borderRadius: PdlRadii.pillAll,
            child: SizedBox(
              height: PdlMetrics.seatsBar,
              child: total == 0
                  ? ColoredBox(color: c.neutralSoft)
                  : Row(
                      children: <Widget>[
                        for (final (int, Color, String) p in parts)
                          if (p.$1 > 0)
                            Expanded(
                              flex: p.$1,
                              child: ColoredBox(color: p.$2),
                            ),
                      ],
                    ),
            ),
          ),
          const SizedBox(height: PdlSpacing.chipGap),
          PdlLegendRow(
            padding: EdgeInsets.zero,
            entries: <PdlLegendEntry>[
              for (final (int, Color, String) p in parts)
                PdlLegendEntry(color: p.$2, label: p.$3),
            ],
          ),
        ],
      ),
    );
  }
}

/// « Webhook Discord · dernier envoi le 2 oct. », et son état.
class _Webhook extends StatelessWidget {
  const _Webhook({
    required this.webhook,
    required this.titleKey,
    required this.fallbackTitleKey,
  });

  final TeamWebhookDto webhook;

  /// Le titre avec son `{kind}`, et celui de repli quand `kind` est nul.
  final String titleKey;
  final String fallbackTitleKey;

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;

    if (!webhook.configured) {
      return Row(
        children: <Widget>[
          Icon(PdlIcons.webhook, size: 20, color: c.textDimmed),
          const SizedBox(width: PdlSpacing.chipGap),
          Expanded(
            child: Text(
              'teams.dashboard.admin.webhook.notConfigured'.tr(),
              style: t.sub,
            ),
          ),
        ],
      );
    }

    final DateTime? last = AppFormatters.tryParseDisplayTime(
      webhook.lastAttemptAt,
    );
    final String kind = webhook.kind == null
        ? ''
        : 'teams.dashboard.admin.webhook.kind.${webhook.kind}'.tr();
    final bool failed = webhook.lastStatus == 'FAILED';

    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        Icon(PdlIcons.webhook, size: 20, color: c.textDimmed),
        const SizedBox(width: PdlSpacing.chipGap),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              Text(
                webhook.kind == null
                    ? fallbackTitleKey.tr()
                    : titleKey
                          .tr(namedArgs: <String, String>{'kind': kind})
                          .trim(),
                style: t.bodyStrong,
              ),
              Text(
                last == null
                    ? 'teams.dashboard.admin.webhook.never'.tr()
                    : 'teams.dashboard.admin.webhook.lastAttempt'.tr(
                        namedArgs: <String, String>{
                          'date': AppFormatters.formatDayMonth(last),
                        },
                      ),
                style: t.xs,
              ),
            ],
          ),
        ),
        const SizedBox(width: PdlSpacing.chipGap),
        // Un seul badge, comme le site (KIT §9, ledger `MOB-139`) :
        // « Désactivé », sinon « Échec » si le dernier envoi a échoué, sinon
        // « Actif ».
        if (!webhook.enabled)
          PdlBadge(
            label: 'teams.dashboard.admin.webhook.disabled'.tr(),
            tone: PdlFamily.gray.soft(c),
          )
        else if (failed)
          PdlBadge(
            label: 'teams.dashboard.admin.webhook.status.FAILED'.tr(),
            tone: PdlFamily.red.soft(c),
          )
        else
          PdlBadge(
            label: 'teams.dashboard.admin.webhook.enabled'.tr(),
            tone: PdlFamily.green.soft(c),
          ),
      ],
    );
  }
}
