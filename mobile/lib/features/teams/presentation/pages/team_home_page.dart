import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../config/paths.dart';
import '../../../../core/lists/list_states.dart';
import '../../../../core/lists/list_toolbar.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/utils/api_error_handler.dart';
import '../../../../core/widgets/refresh_failure.dart';
import '../../../../keys.dart';
import '../../../ads/presentation/pages/ads_page.dart';
import '../../../auth/domain/auth_state.dart';
import '../../../auth/providers/auth_provider.dart';
import '../../../calendar/providers/calendar_month_provider.dart';
import '../../../feed/presentation/widgets/publication_feed_view.dart';
import '../../../feedback/presentation/report_problem_button.dart';
import '../../../posts/providers/post_providers.dart';
import '../../../routes/presentation/pages/routes_page.dart';
import '../../providers/team_change.dart';
import '../../providers/team_dashboard_provider.dart';
import '../../providers/team_membership_controller.dart';
import '../../providers/team_providers.dart';
import '../../domain/team_join.dart';
import '../widgets/team_header.dart';
import '../widgets/team_sections.dart';
import '../widgets/team_sections_bar.dart';
import 'team_about_page.dart';
import 'team_agenda_page.dart';
import 'team_dashboard_page.dart';
import 'team_members_page.dart';

/// A team, whatever section of it is being looked at.
///
/// **One page owns the team's loading and error state.** Every team section is
/// this page with another [section]; the sections themselves receive a team
/// that has already arrived. That is the whole point of the task: the router
/// used to wrap each section in a widget that watched the team *and* rendered
/// an error of its own, while the section rendered a second one under it —
/// hence two stacked errors on a cold deep link, or a blank screen when the
/// wrapper answered with `SizedBox.shrink()`.
///
/// The row of sections is [content](TeamSectionsBar), pinned under the team
/// header, and the five global tabs stay visible: entering a team no longer
/// replaces the app's navigation.
class TeamHomePage extends ConsumerWidget {
  const TeamHomePage({
    super.key,
    required this.teamSlug,
    required this.section,
    this.agendaType,
    this.agendaScope = AgendaScope.all,
    this.agendaView = AgendaView.cards,
    this.routesMapView,
    this.routesMapStyle = PdlMassStyle.traces,
  });

  final String teamSlug;
  final TeamSectionKind section;

  /// Le type sur lequel l'Agenda s'ouvre — `teamTrips`, `?type=ride` —, puis
  /// libre. Sans effet hors de [TeamSectionKind.agenda].
  final PublicationType? agendaType;

  /// La période sur laquelle l'Agenda s'ouvre (`?w=me` : « Je participe »).
  final AgendaScope agendaScope;

  /// La vue sur laquelle l'Agenda s'ouvre : `teamCalendar` l'ouvre en
  /// calendrier.
  final AgendaView agendaView;

  /// La caméra qu'impose l'adresse (`?map=`) à la carte de la section
  /// Parcours, qui s'ouvre alors en vue Carte ; `null` : comme d'habitude.
  final PdlMapCamera? routesMapView;

  /// Ce que l'adresse demande à cette carte (`?color=heat`) : la chaleur
  /// l'ouvre aussi en vue Carte. Sans effet hors de la section Parcours.
  final PdlMassStyle routesMapStyle;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    // Le contrôleur d'adhésion **fait autorité** sur le détail rendu : c'est
    // lui qui porte la bascule optimiste. Il adopte `teamDetailProvider` et
    // le rend inchangé le reste du temps.
    final AsyncValue<TeamDetailDto> teamAsync = ref.watch(
      teamMembershipControllerProvider(teamSlug)
          .select((TeamMembershipState s) => s.team),
    );

    // Un lien sous un **ancien slug** : l'API répond avec l'équipe sous son
    // slug actuel. Tout ce qui est rendu dessous — le bouton d'adhésion de
    // l'en-tête, le bandeau d'échec, les sections — lit ses providers par
    // `team.slug`. La page passe donc elle aussi sur ce slug, pour qu'il n'y
    // ait qu'un contrôleur d'adhésion : sinon l'en-tête en ouvrirait un second,
    // encore en chargement, et proposerait « Sur invitation » à un membre.
    final String? currentSlug = teamAsync.value?.slug;
    if (currentSlug != null && currentSlug != teamSlug) {
      return TeamHomePage(
        teamSlug: currentSlug,
        section: section,
        agendaType: agendaType,
        agendaScope: agendaScope,
        agendaView: agendaView,
        routesMapView: routesMapView,
        routesMapStyle: routesMapStyle,
      );
    }

    return teamAsync.when(
      data: (TeamDetailDto team) => _TeamSectionScaffold(
        team: team,
        requested: section,
        agendaType: agendaType,
        agendaScope: agendaScope,
        agendaView: agendaView,
        routesMapView: routesMapView,
        routesMapStyle: routesMapStyle,
      ),
      loading: () => const _TeamChrome.bare(
        // Défilable : trois gabarits dépassent la hauteur d'un écran, et un
        // gabarit qui déborde rend une bande d'erreur rayée.
        body: SingleChildScrollView(
          padding: EdgeInsets.all(PdlSpacing.section),
          child: PdlSkeletonCardList(count: 3),
        ),
      ),
      error: (Object error, StackTrace stack) => _TeamChrome.bare(
        body: Center(
          child: SingleChildScrollView(
            child: PdlEmptyState(
              key: keys.team.loadError,
              variant: PdlEmptyVariant.error,
              title: 'teams.loadError.title'.tr(),
              message: getErrorMessage(error),
              actions: <Widget>[
                PdlButton(
                  key: keys.team.loadErrorRetryButton,
                  label: 'common.retry'.tr(),
                  onPressed: () => ref.invalidate(teamDetailProvider(teamSlug)),
                ),
                PdlButton(
                  label: 'teams.title'.tr(),
                  variant: PdlButtonVariant.outline,
                  onPressed: () => context.go(Paths.teams()),
                ),
                ReportProblemButton(error: error, stackTrace: stack),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// The frame every section hangs from.
///
/// The [Scaffold] is also what makes an iOS status-bar tap scroll a section
/// back to the top: it animates the [PrimaryScrollController] of **its own**
/// route, and `MainShell`'s Scaffold lives in the root navigator's route while
/// a team lives in the Teams branch — two different controllers.
class _TeamChrome extends StatelessWidget {
  /// L'équipe est là : son en-tête porte déjà la flèche de retour, l'action
  /// d'adhésion et le partage. [header] est `null` quand cet en-tête vit dans
  /// les slivers du corps (Agenda en liste, Publications, à propos) — **pas** de barre de plus alors,
  /// sans quoi l'écran affiche deux retours l'un sous l'autre.
  const _TeamChrome({
    required this.header,
    required this.body,
    this.refreshBanner,
  }) : ownBar = false;

  /// Chargement et erreur : rien à rétracter, pas d'identité à inventer, mais
  /// il faut de quoi sortir. C'est le seul cas qui pose une barre à lui.
  const _TeamChrome.bare({required this.body})
    : header = null,
      refreshBanner = null,
      ownBar = true;

  final Widget? header;

  final Widget body;

  /// Le bandeau d'un rafraîchissement raté, sous l'en-tête fixe ; avec un
  /// en-tête en slivers, il vit parmi eux.
  final Widget? refreshBanner;

  final bool ownBar;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: context.pdl.bg,
      appBar: ownBar
          ? PdlAppBar(
              onBack: () => context.go(Paths.teams()),
              backSemanticLabel: 'teams.title'.tr(),
            )
          : null,
      body: header == null
          ? body
          : Column(
              children: <Widget>[
                SafeArea(bottom: false, child: header!),
                ?refreshBanner,
                Expanded(child: body),
              ],
            ),
    );
  }
}

/// Dispatches to the section's body, team in hand.
class _TeamSectionScaffold extends ConsumerWidget {
  const _TeamSectionScaffold({
    required this.team,
    required this.requested,
    required this.agendaType,
    required this.agendaScope,
    required this.agendaView,
    required this.routesMapView,
    required this.routesMapStyle,
  });

  final TeamDetailDto team;

  /// La section que demande l'adresse ; pas forcément celle qui s'affiche.
  final TeamSectionKind requested;
  final PublicationType? agendaType;
  final AgendaScope agendaScope;
  final AgendaView agendaView;
  final PdlMapCamera? routesMapView;
  final PdlMassStyle routesMapStyle;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    // `team.role` est le vrai rôle, nul pour un administrateur de la
    // plateforme qui n'est pas membre (docs/LEDGER_*.md API-137) : ses droits
    // viennent de son rôle de plateforme.
    final bool platformAdmin = ref.watch(
      authProvider.select(
        (AuthState s) => s.user?.platformRole == 'PLATFORM_ADMIN',
      ),
    );
    final List<TeamSection> sections = buildTeamSections(
      team,
      platformAdmin: platformAdmin,
    );
    // Une section que l'équipe n'offre pas — module coupé, Membres refusés à
    // qui n'y a pas droit — montre le tableau de bord, sa puce en avant
    // (docs/LEDGER_*.md MOB-258) : un lien profond, une ancienne adresse ou le
    // retour après une suppression y mènent encore. **Sur place**, jamais par
    // un `context.go` : l'équipe se relit toute seule (MOB-257), et un `go`
    // fermerait le détail ou l'éditeur ouvert par-dessus, saisie comprise.
    final TeamSectionKind section = indexOfSection(requested, sections) < 0
        ? TeamSectionKind.dashboard
        : requested;
    final bool canCreatePost =
        section == TeamSectionKind.posts &&
        (ref.watch(canManagePostsProvider(team.slug)) ?? false);
    // Sous l'en-tête, dans ses deux formes (docs/LEDGER_*.md MOB-298).
    final Widget refreshBanner = RefreshFailureBanner(
      detail: teamDetailProvider(team.slug),
      // Le tableau de bord aussi : il garde ses données sans dire son échec. Et
      // le mois de l'Agenda, dont le bandeau s'efface devant celui-ci.
      onRetry: () {
        ref
          ..invalidate(teamDashboardProvider(team.slug))
          ..invalidate(calendarMonthProvider, asReload: true);
        return rereadTeam(ref, team.slug);
      },
    );
    final List<Widget> headerSlivers = <Widget>[
      TeamHeaderSliver(team: team, section: section),
      SliverToBoxAdapter(
        key: const ValueKey<String>('teamRefreshFailureSliver'),
        child: refreshBanner,
      ),
      SliverToBoxAdapter(child: _MembershipBanner(team: team)),
    ];

    // Les sections qui sont **une liste de slivers** portent l'en-tête
    // interpolé : il se rétracte de 112 à 56 px sous le doigt. Les autres
    // possèdent leur propre défileur et reçoivent l'en-tête déjà
    // rétracté — voir [TeamHeaderSliver].
    return switch (section) {
      // Le tableau de bord, pour tout le monde : un visiteur y lit la partie
      // publique (ledger `API-86`).
      TeamSectionKind.dashboard => _TeamChrome(
        header: null,
        body: TeamDashboardPage(
          team: team,
          leadingSlivers: headerSlivers,
          toolbar: TeamSectionsToolbar(sections: sections, current: section),
        ),
      ),
      TeamSectionKind.agenda => TeamAgendaPage(
        team: team,
        sections: sections,
        leadingSlivers: headerSlivers,
        initialType: agendaType,
        initialScope: agendaScope,
        initialView: agendaView,
        platformAdmin: platformAdmin,
        chrome: ({required Widget? header, required Widget body}) =>
            _TeamChrome(
              header: header,
              body: body,
              refreshBanner: refreshBanner,
            ),
      ),
      // Les publications seules, la plus récente d'abord : pas de filtre de
      // date, pas de chip de type (plan §2).
      TeamSectionKind.posts => _TeamChrome(
        header: null,
        body: PublicationFeedView(
          teamSlug: team.slug,
          filterScope: 'posts/${team.slug}',
          leadingSlivers: <Widget>[
            ...headerSlivers,
            TeamSectionsToolbar(sections: sections, current: section),
          ],
          typeOptions: const <PublicationType?>[],
          selectedType: PublicationType.post,
          onRefreshExtras: () => rereadTeam(ref, team.slug),
          searchHint: 'teams.posts.searchPlaceholder'.tr(),
          // Un compteur sur chaque liste paginée (règle RL8).
          countLabel: (int total) =>
              listCountLabel('home.publicationCount', total),
          // « Créer » pour qui publie dans l'équipe (organisation, module
          // publications), comme l'Agenda et les Parcours (règle RL13).
          searchTrailing: canCreatePost
              ? ListCreateButton(
                  key: keys.teamPosts.createButton,
                  semanticLabel: 'teams.dashboard.newPost'.tr(),
                  onPressed: () => context.push(Paths.postNew(team.slug)),
                )
              : null,
          emptyMessage: 'teams.posts.empty'.tr(),
          emptyHint: 'teams.posts.emptyHint'.tr(),
          emptyActions: <Widget>[
            if (canCreatePost)
              ListEmptyCreateButton(
                key: keys.teamPosts.emptyCreateButton,
                label: 'teams.dashboard.newPost'.tr(),
                onPressed: () => context.push(Paths.postNew(team.slug)),
              ),
          ],
        ),
      ),
      TeamSectionKind.about => _TeamChrome(
        header: null,
        body: TeamAboutPage(
          teamSlug: team.slug,
          team: team,
          leadingSlivers: headerSlivers,
          toolbar: TeamSectionsToolbar(sections: sections, current: section),
        ),
      ),
      TeamSectionKind.routes => _TeamChrome(
        header: TeamHeaderBar(team: team, section: section),
        refreshBanner: refreshBanner,
        body: _WithSectionsBar(
          sections: sections,
          current: section,
          child: RoutesPage(
            teamSlug: team.slug,
            embedded: true,
            initialMapView: routesMapView,
            initialMapStyle: routesMapStyle,
          ),
        ),
      ),
      TeamSectionKind.ads => _TeamChrome(
        header: TeamHeaderBar(team: team, section: section),
        refreshBanner: refreshBanner,
        body: _WithSectionsBar(
          sections: sections,
          current: section,
          child: AdsPage(teamSlug: team.slug, team: team),
        ),
      ),
      TeamSectionKind.members => _TeamChrome(
        header: TeamHeaderBar(team: team, section: section),
        refreshBanner: refreshBanner,
        body: _WithSectionsBar(
          sections: sections,
          current: section,
          child: TeamMembersPage(
            teamSlug: team.slug,
            // Les rôles ne reviennent qu'à un admin, ou à tous une fois le
            // trombinoscope ouvert (docs/LEDGER_*.md SEC-18).
            rolesShown:
                team.role == 'ADMIN' ||
                platformAdmin ||
                team.enableMemberDirectory,
            searchesEmail: team.role == 'ADMIN' || platformAdmin,
            canManageMembers: team.role == 'ADMIN' || platformAdmin,
          ),
        ),
      ),
    };
  }
}

/// Le bandeau d'échec d'adhésion, nommant sa cause ; sans échec, celui d'une
/// équipe complète.
class _MembershipBanner extends ConsumerWidget {
  const _MembershipBanner({required this.team});

  final TeamDetailDto team;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final String? failure = ref.watch(
      teamMembershipControllerProvider(team.slug)
          .select((TeamMembershipState s) => s.failure),
    );
    if (failure == null) {
      return joinRequestDeclined(team)
          ? TeamJoinDeclinedNotice(team: team)
          : TeamFullNotice(team: team);
    }

    return Padding(
      padding: const EdgeInsets.fromLTRB(
        PdlSpacing.section,
        PdlSpacing.chipGap,
        PdlSpacing.section,
        0,
      ),
      child: PdlBanner(
        tone: PdlBannerTone.danger,
        title: 'teams.membership.failed'.tr(),
        message: failure,
        onDismiss: () => ref
            .read(teamMembershipControllerProvider(team.slug).notifier)
            .dismissFailure(),
        dismissSemanticLabel: 'common.close'.tr(),
      ),
    );
  }
}

class _WithSectionsBar extends StatelessWidget {
  const _WithSectionsBar({
    required this.sections,
    required this.current,
    required this.child,
  });

  final List<TeamSection> sections;
  final TeamSectionKind current;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: <Widget>[
        TeamSectionsBar(sections: sections, current: current),
        Expanded(child: child),
      ],
    );
  }
}
