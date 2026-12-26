import 'dart:math' as math;

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart' hide Visibility;

import '../../../../api/generated/export.dart';
import '../../../../config/paths.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/enum_colors.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/utils/share_link.dart';
import '../../../../keys.dart';
import '../../domain/team_join.dart';
import '../../domain/team_permissions.dart';
import '../../domain/team_member_limit.dart';
import '../../providers/team_membership_controller.dart';
import '../../providers/team_permission_providers.dart';
import '../../providers/team_providers.dart';
import 'my_teams_sheet.dart';
import 'team_join_request_sheet.dart';
import 'team_sections.dart';

/// La largeur d'une icône de la barre, et le plancher de l'identité compacte
/// (l'avatar et sa gouttière, plus la gouttière avant l'action).
const double _kBarActionWidth = PdlMetrics.tapTarget + 4;
const double _kMinIdentityWidth = 26 + 8 + 8;

/// Hauteur de la barre — le plancher de l'en-tête rétracté.
const double _kBarHeight = PdlMetrics.appBar;

/// Hauteur du bloc déployé, sous la barre.
///
/// 56 px : l'avatar de 56 et rien de plus. Avec la barre, l'en-tête déployé
/// mesure donc **112 px**, sous le plafond de 120 px du plan — un en-tête plus
/// haut repousse la première carte du fil hors de l'écran.
const double _kExpandedBlock = 56;

/// Le bloc déployé à la taille de texte du lecteur : le nom et les badges y
/// grandissent avec elle, l'avatar non. À 130 %, 56 px laissaient le bandeau
/// « BOTTOM OVERFLOWED BY 5.0 PIXELS » sous les badges (ledger `MOB-175`).
double _expandedBlock(BuildContext context) =>
    _kExpandedBlock * MediaQuery.textScalerOf(context).scale(1).clamp(1.0, 2.0);

/// L'en-tête d'une équipe : barre, identité, et l'action d'adhésion.
///
/// **L'action ne vit pas dans la partie qui se replie.** C'est le point de
/// conception : le bouton « Rejoindre » ou « Quitter » est dans la rangée de
/// barre, donc atteignable à n'importe quelle position de défilement. Une
/// action posée dans le bloc déployé disparaîtrait au premier geste, et il
/// faudrait remonter toute la page pour la retrouver.
///
/// [t] va de 0 (déployé) à 1 (rétracté) : l'avatar passe de 56 à 26, le titre
/// de 20 à 17, et les badges s'effacent. Rien ne saute — c'est une
/// interpolation, pas une bascule à seuil.
///
/// **Le nom ouvre « Mes équipes »** (ledger `MOB-87`) dès que j'ai une autre
/// équipe que celle affichée — un `▾` le signale. Sans autre équipe, ni `▾`
/// ni feuille : le nom mène au tableau de bord, comme avant.
class TeamHeader extends ConsumerWidget {
  const TeamHeader({
    super.key,
    required this.team,
    required this.section,
    required this.t,
    this.topPadding = 0,
    this.expandedBlock = _kExpandedBlock,
  });

  final TeamDetailDto team;

  /// Hauteur du bloc déployé, sous la barre (`_expandedBlock`).
  final double expandedBlock;

  /// La section affichée sous l'en-tête : celle où mène « Mes équipes » dans
  /// l'autre équipe, quand elle l'a.
  final TeamSectionKind section;

  /// Facteur de rétraction, 0 → 1.
  final double t;

  /// Encoche et barre d'état, quand l'en-tête est **le premier élément** de
  /// l'écran — c'est le cas en sliver, où plus aucune `AppBar` ne les tient.
  final double topPadding;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final PdlColors c = context.pdl;
    // Mes équipes, quand l'une d'elles n'est pas celle affichée — sinon pas de
    // menu, chargement et échec compris. Un visiteur y voit les siennes.
    final List<TeamDetailDto>? teams = ref.watch(myTeamsProvider).value;
    final _Switcher? switcher =
        teams != null && teams.any((TeamDetailDto x) => x.id != team.id)
        ? (
            section: section,
            teams: teams,
            platformAdmin: ref.watch(isPlatformAdminProvider),
          )
        : null;

    // Opaque : `overlaySolid` (95 %) laissait lire le fil qui défile derrière
    // la barre d'état et le nom de l'équipe (ledger `MOB-175`).
    return Material(
      color: c.surface,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          SizedBox(height: topPadding),
          SizedBox(
            height: _kBarHeight,
            child: _Bar(team: team, t: t, switcher: switcher),
          ),
          // Le bloc se replie **en hauteur** et non seulement en opacité :
          // laisser 56 px vides derrière un contenu effacé ferait remonter le
          // fil moitié moins vite que le doigt.
          ClipRect(
            child: Align(
              alignment: Alignment.topLeft,
              heightFactor: math.max(0, 1 - t),
              child: Opacity(
                opacity: (1 - t * 1.6).clamp(0, 1),
                child: SizedBox(
                  height: expandedBlock,
                  child: _Identity(team: team, switcher: switcher),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// De quoi ouvrir « Mes équipes » : la section d'où l'on part, la liste, et le
/// rôle de plateforme, dont dépendent les sections de l'autre équipe.
typedef _Switcher = ({
  TeamSectionKind section,
  List<TeamDetailDto> teams,
  bool platformAdmin,
});

/// Retour, identité compacte (qui apparaît en se rétractant), action, partage.
class _Bar extends ConsumerWidget {
  const _Bar({required this.team, required this.t, required this.switcher});

  final TeamDetailDto team;
  final double t;
  final _Switcher? switcher;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final PdlColors c = context.pdl;
    final PdlTypography ty = context.pdlText;
    // Lu sur l'équipe que l'en-tête affiche — celle de la fiche, bascule
    // optimiste d'adhésion comprise.
    final bool canManage = isTeamOrganizer(
      teamRole: teamRoleOf(team),
      platformAdmin: ref.watch(isPlatformAdminProvider),
    );

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 4),
      // La place que les icônes et l'identité compacte laissent à l'action :
      // « Demander à rejoindre » est long, et grandit avec le texte.
      child: LayoutBuilder(
        builder: (BuildContext context, BoxConstraints box) => _row(
          context,
          ref,
          c,
          ty,
          canManage: canManage,
          maxAction: math.max(
            PdlMetrics.tapTarget,
            box.maxWidth -
                (canManage ? 3 : 2) * _kBarActionWidth -
                _kMinIdentityWidth,
          ),
        ),
      ),
    );
  }

  Widget _row(
    BuildContext context,
    WidgetRef ref,
    PdlColors c,
    PdlTypography ty, {
    required bool canManage,
    required double maxAction,
  }) {
    return Row(
      children: <Widget>[
        PdlAppBarAction(
          icon: PdlIcons.back,
          semanticLabel: 'teams.title'.tr(),
          onPressed: () => context.go(Paths.teams()),
        ),
        // L'identité compacte n'apparaît qu'en se rétractant : déployée,
        // elle ferait doublon avec le titre de 20 px juste dessous.
        Expanded(
          child: _IdentityTap(
            team: team,
            switcher: switcher,
            // Invisible tant que l'en-tête est déployé : on ne tape pas sur
            // ce qu'on ne voit pas — le nom du bloc dessous y mène déjà.
            enabled: t > 0.4,
            child: Opacity(
              opacity: ((t - 0.4) / 0.6).clamp(0, 1),
              child: Row(
                children: <Widget>[
                  PdlAvatar(name: team.name, imageUrl: team.logoUrl, size: 26),
                  const SizedBox(width: 8),
                  // Flexible et non Expanded : le `▾` suit le nom.
                  Flexible(
                    child: Text(
                      team.name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: ty.barTitle.copyWith(color: c.text),
                    ),
                  ),
                  if (switcher != null)
                    Icon(PdlIcons.chevronDown, size: 18, color: c.textDimmed),
                ],
              ),
            ),
          ),
        ),
        const SizedBox(width: 8),
        ConstrainedBox(
          constraints: BoxConstraints(maxWidth: maxAction),
          child: _MembershipAction(team: team),
        ),
        // « Gérer » : le hub « Gestion de l'équipe », pour qui l'organise
        // (docs/LEDGER_*.md MOB-165). Une icône : la barre porte déjà
        // l'action d'adhésion en toutes lettres.
        if (canManage)
          PdlAppBarAction(
            key: keys.team.manageButton,
            icon: PdlIcons.settings,
            semanticLabel: 'teams.manage.open'.tr(),
            onPressed: () => context.push(Paths.teamAdmin(team.slug)),
          ),
        PdlAppBarAction(
          icon: PdlIcons.share,
          semanticLabel: 'routes.share'.tr(),
          onPressed: () => shareAppLink(
            context,
            title: team.name,
            path: Paths.team(team.slug),
          ),
        ),
      ],
    );
  }
}

/// « Toutes mes équipes », avatar 56, titre 20, badges.
class _Identity extends StatelessWidget {
  const _Identity({required this.team, required this.switcher});

  final TeamDetailDto team;
  final _Switcher? switcher;

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;

    return Padding(
      padding: const EdgeInsets.fromLTRB(
        PdlSpacing.section,
        0,
        PdlSpacing.section,
        8,
      ),
      child: _IdentityTap(
        team: team,
        switcher: switcher,
        child: Row(
          children: <Widget>[
            PdlAvatar(name: team.name, imageUrl: team.logoUrl, size: 48),
            const SizedBox(width: PdlSpacing.cardTight),
            Expanded(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[
                  Row(
                    children: <Widget>[
                      Flexible(
                        child: Text(
                          team.name,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: t.screenTitle.copyWith(fontSize: 20),
                        ),
                      ),
                      if (switcher != null)
                        Icon(
                          PdlIcons.chevronDown,
                          size: 20,
                          color: c.textDimmed,
                        ),
                    ],
                  ),
                  const SizedBox(height: 3),
                  Row(
                    children: <Widget>[
                      PdlBadge(
                        label: 'visibility.${team.visibility.toLowerCase()}'
                            .tr(),
                        tone: Visibility.fromJson(team.visibility).tone(c),
                        icon: switch (Visibility.fromJson(team.visibility)) {
                          Visibility.public => PdlIcons.visibilityPublic,
                          Visibility.publicUnlisted =>
                            PdlIcons.visibilityUnlisted,
                          _ => PdlIcons.visibilityTeam,
                        },
                      ),
                      // Le rôle réel (« Organisateur »), comme les cartes de
                      // « Mes équipes » et l'en-tête du site — pas un
                      // « Membre » générique, faux pour une organisatrice.
                      if (team.role case final String role) ...<Widget>[
                        const SizedBox(width: PdlSpacing.badgeGap),
                        Flexible(
                          child: PdlBadge(
                            key: keys.team.headerRole,
                            label: AppFormatters.roleName(role),
                            tone: TeamRole.fromJson(role).tone(c),
                          ),
                        ),
                      ],
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// L'identité de l'équipe ouvre « Mes équipes » quand [switcher] est là, et
/// mène sinon à son tableau de bord, son adresse propre.
class _IdentityTap extends StatelessWidget {
  const _IdentityTap({
    required this.team,
    required this.switcher,
    required this.child,
    this.enabled = true,
  });

  final TeamDetailDto team;
  final _Switcher? switcher;
  final Widget child;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    if (!enabled) return child;
    final _Switcher? switcher = this.switcher;
    return Semantics(
      button: true,
      label: switcher != null
          ? 'teams.switcher.open'.tr()
          : 'teams.tabs.dashboard'.tr(),
      child: GestureDetector(
        key: keys.team.headerIdentity,
        behavior: HitTestBehavior.opaque,
        onTap: switcher != null
            ? () => showMyTeamsSheet(
                context,
                team: team,
                section: switcher.section,
                teams: switcher.teams,
                platformAdmin: switcher.platformAdmin,
              )
            : () => context.go(Paths.team(team.slug)),
        child: child,
      ),
    );
  }
}

/// « Rejoindre » ou « Quitter », et rien tant que l'équipe n'est pas là.
///
/// Une équipe fermée qu'on voit se rejoint **sur demande** (ledger `API-341`) :
/// « Demander à rejoindre », « Demande envoyée » ou, après un refus, le bouton
/// désactivé — la date est dite sous l'en-tête ([TeamJoinDeclinedNotice]).
/// **Sur invitation** pour une équipe privée : le bouton reste, désactivé,
/// plutôt que de disparaître — l'absence n'explique rien.
class _MembershipAction extends ConsumerWidget {
  const _MembershipAction({required this.team});

  final TeamDetailDto team;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final TeamMembershipState state = ref.watch(
      teamMembershipControllerProvider(team.slug),
    );
    final TeamMembershipController controller = ref.read(
      teamMembershipControllerProvider(team.slug).notifier,
    );

    if (state.pending) {
      // Le libellé suit le **sens de l'appel**, pas le rôle courant : celui-ci
      // a déjà basculé en optimiste.
      final String label = state.pendingJoin
          ? 'teams.membership.joining'.tr()
          : 'teams.membership.leaving'.tr();
      return PdlButton(
        label: label,
        variant: PdlButtonVariant.outline,
        size: PdlButtonSize.sm,
        loading: true,
        loadingLabel: label,
      );
    }

    if (state.isMember) {
      // Contour, jamais plein : la règle « au plus une action pleine et
      // colorée par écran » réserve le plein à ce qu'on veut encourager, et
      // quitter une équipe n'en fait pas partie.
      return PdlButton(
        key: keys.team.leaveButton,
        label: 'teams.membership.leave'.tr(),
        variant: PdlButtonVariant.outline,
        size: PdlButtonSize.sm,
        onPressed: () => _confirmLeave(context, controller),
      );
    }

    if (canRequestToJoin(team)) {
      return switch (joinRequestStatusOf(team)) {
        JoinRequestStatus.pending => PdlButton(
          key: keys.team.requestPending,
          label: 'teams.joinRequest.sentButton'.tr(),
          variant: PdlButtonVariant.outline,
          size: PdlButtonSize.sm,
          onPressed: () => _withdraw(context, controller),
        ),
        final JoinRequestStatus? status => PdlButton(
          key: keys.team.requestJoinButton,
          label: 'teams.joinRequest.open'.tr(),
          size: PdlButtonSize.sm,
          enabled: status != JoinRequestStatus.declined,
          onPressed: () => _request(context),
        ),
      };
    }

    if (!team.joinable) {
      return PdlButton(
        key: keys.team.inviteOnlyButton,
        label: 'teams.discovery.inviteOnly'.tr(),
        variant: PdlButtonVariant.outline,
        size: PdlButtonSize.sm,
        enabled: false,
      );
    }

    // L'équipe est à la limite de l'offre Essentielle : le serveur refuserait.
    // Le bouton reste, désactivé, et dit l'état ; la raison est une phrase, qui
    // n'a pas sa place dans la barre — [TeamFullNotice], sous l'en-tête
    // (ledgers `MOB-194`, `MOB-211`).
    if (isTeamFullForJoin(
      team,
      member: false,
      platformAdmin: ref.watch(isPlatformAdminProvider),
    )) {
      return PdlButton(
        key: keys.team.fullButton,
        label: 'teams.membership.full'.tr(),
        variant: PdlButtonVariant.outline,
        size: PdlButtonSize.sm,
        enabled: false,
      );
    }

    return PdlButton(
      key: keys.team.joinButton,
      label: 'teams.membership.join'.tr(),
      size: PdlButtonSize.sm,
      onPressed: controller.join,
    );
  }

  Future<void> _request(BuildContext context) async {
    final ScaffoldMessengerState messenger = ScaffoldMessenger.of(context);
    final bool sent = await showTeamJoinRequestSheet(context, team: team);
    if (sent) _snack(messenger, 'teams.joinRequest.sent'.tr());
  }

  Future<void> _withdraw(
    BuildContext context,
    TeamMembershipController controller,
  ) async {
    final ScaffoldMessengerState messenger = ScaffoldMessenger.of(context);
    if (!await showPendingJoinRequestSheet(context)) return;
    if (await controller.withdrawJoinRequest()) {
      _snack(messenger, 'teams.joinRequest.withdrawn'.tr());
    }
  }

  void _snack(ScaffoldMessengerState messenger, String message) {
    messenger
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(content: Text(message), behavior: SnackBarBehavior.floating),
      );
  }

  /// Une **question fermée** et sa conséquence, pas un « Êtes-vous sûr ? » nu.
  Future<void> _confirmLeave(
    BuildContext context,
    TeamMembershipController controller,
  ) async {
    final bool? confirmed = await PdlSheet.show<bool>(
      context: context,
      builder: (BuildContext sheetContext) => PdlSheet(
        title: 'teams.membership.leaveTitle'.tr(),
        body: Padding(
          padding: const EdgeInsets.symmetric(horizontal: PdlSpacing.section),
          child: Text(
            'teams.membership.leaveMessage'.tr(),
            style: context.pdlText.sub,
          ),
        ),
        footer: SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.all(PdlSpacing.section),
            child: Row(
              children: <Widget>[
                Expanded(
                  child: PdlButton(
                    label: 'common.cancel'.tr(),
                    variant: PdlButtonVariant.outline,
                    onPressed: () => Navigator.of(sheetContext).pop(false),
                  ),
                ),
                const SizedBox(width: PdlSpacing.chipGap),
                Expanded(
                  child: PdlButton(
                    key: keys.team.leaveConfirmButton,
                    label: 'teams.membership.leave'.tr(),
                    variant: PdlButtonVariant.danger,
                    onPressed: () => Navigator.of(sheetContext).pop(true),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
    if (confirmed == true) await controller.leave();
  }
}

/// Sous l'en-tête d'une équipe complète, pour qui ne peut pas la rejoindre :
/// le nombre de membres, l'offre, et qui peut lever la limite — la phrase du
/// site (ledger `MOB-211`). Rien sinon.
class TeamFullNotice extends ConsumerWidget {
  const TeamFullNotice({super.key, required this.team});

  final TeamDetailDto team;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final TeamMembershipState state = ref.watch(
      teamMembershipControllerProvider(team.slug),
    );
    if (!isTeamFullForJoin(
      team,
      member: state.isMember || state.pending,
      platformAdmin: ref.watch(isPlatformAdminProvider),
    )) {
      return const SizedBox.shrink();
    }
    return Padding(
      padding: const EdgeInsets.fromLTRB(
        PdlSpacing.section,
        PdlSpacing.chipGap,
        PdlSpacing.section,
        0,
      ),
      child: PdlBanner(
        key: keys.team.fullNotice,
        tone: PdlBannerTone.info,
        message: teamFullMessageKey(team)
            .tr(namedArgs: <String, String>{'limit': '${team.memberLimit}'}),
      ),
    );
  }
}

/// Sous l'en-tête, après un refus : la date à partir de laquelle redemander
/// (ledger `API-341`).
class TeamJoinDeclinedNotice extends StatelessWidget {
  const TeamJoinDeclinedNotice({super.key, required this.team});

  final TeamDetailDto team;

  @override
  Widget build(BuildContext context) {
    final DateTime? retryAt = AppFormatters.tryParseDisplayTime(
      team.joinRequest?.retryAt,
    );
    if (!joinRequestDeclined(team) || retryAt == null) {
      return const SizedBox.shrink();
    }
    return Padding(
      padding: const EdgeInsets.fromLTRB(
        PdlSpacing.section,
        PdlSpacing.chipGap,
        PdlSpacing.section,
        0,
      ),
      child: PdlBanner(
        key: keys.team.requestDeclinedNotice,
        tone: PdlBannerTone.info,
        message: 'teams.joinRequest.declined'.tr(
          namedArgs: <String, String>{
            'date': AppFormatters.formatLongDateWithoutWeekday(retryAt),
          },
        ),
      ),
    );
  }
}

/// L'en-tête en sliver épinglé, pour les sections qui sont une liste.
///
/// Les autres — calendrier, parcours, annonces, membres — possèdent leur propre
/// défileur et reçoivent l'en-tête **déjà rétracté**, en boîte fixe : y greffer
/// une interpolation demanderait un `NestedScrollView`, qui leur retirerait le
/// statut de défileur primaire dont dépend le retour en haut par la barre
/// d'état (lot 3).
class TeamHeaderSliver extends StatelessWidget {
  const TeamHeaderSliver({
    super.key,
    required this.team,
    required this.section,
  });

  final TeamDetailDto team;
  final TeamSectionKind section;

  @override
  Widget build(BuildContext context) {
    return SliverPersistentHeader(
      pinned: true,
      delegate: _TeamHeaderDelegate(
        team: team,
        section: section,
        // L'en-tête est le premier pixel de l'écran : il n'y a pas d'`AppBar`
        // au-dessus de lui, c'est donc à lui de tenir la barre d'état.
        topPadding: MediaQuery.paddingOf(context).top,
        expandedBlock: _expandedBlock(context),
      ),
    );
  }
}

class _TeamHeaderDelegate extends SliverPersistentHeaderDelegate {
  const _TeamHeaderDelegate({
    required this.team,
    required this.section,
    required this.topPadding,
    required this.expandedBlock,
  });

  final TeamDetailDto team;
  final TeamSectionKind section;
  final double topPadding;
  final double expandedBlock;

  @override
  double get maxExtent => topPadding + _kBarHeight + expandedBlock;

  @override
  double get minExtent => topPadding + _kBarHeight;

  @override
  Widget build(
    BuildContext context,
    double shrinkOffset,
    bool overlapsContent,
  ) {
    // L'enfant mesure **exactement** l'étendue que le sliver épinglé calcule
    // de son côté (`maxExtent - scrollOffset`, bornée par le plancher), avec
    // les mêmes opérandes : sa hauteur naturelle — barre, plus le bloc replié
    // à `1 - t` — est une autre somme de flottants, qui tombe parfois un ulp
    // sous la première. Le sliver prend alors une `paintExtent` plus petite
    // que sa `layoutExtent`, et l'assertion « SliverGeometry is not valid »
    // saute au rebond d'une page courte
    // (test/features/teams/team_header_sliver_test.dart).
    return SizedBox(
      height: math.max(minExtent, maxExtent - shrinkOffset),
      // Rétracté, l'en-tête ne change plus : le défilement de la page ne le
      // repeint pas (`MOB-20`).
      child: RepaintBoundary(
        child: TeamHeader(
          team: team,
          section: section,
          t: (shrinkOffset / expandedBlock).clamp(0, 1),
          topPadding: topPadding,
          expandedBlock: expandedBlock,
        ),
      ),
    );
  }

  @override
  bool shouldRebuild(_TeamHeaderDelegate oldDelegate) =>
      oldDelegate.team != team ||
      oldDelegate.section != section ||
      oldDelegate.topPadding != topPadding ||
      oldDelegate.expandedBlock != expandedBlock;
}

/// L'en-tête rétracté, en boîte fixe.
class TeamHeaderBar extends StatelessWidget {
  const TeamHeaderBar({super.key, required this.team, required this.section});

  final TeamDetailDto team;
  final TeamSectionKind section;

  @override
  Widget build(BuildContext context) => SizedBox(
    height: _kBarHeight,
    child: TeamHeader(team: team, section: section, t: 1),
  );
}
