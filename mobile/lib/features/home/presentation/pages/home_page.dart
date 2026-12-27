import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../config/paths.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../keys.dart';
import '../../../auth/domain/auth_state.dart';
import '../../../auth/providers/auth_provider.dart';
import '../../../feed/presentation/widgets/publication_feed_view.dart';
import '../../../feed/providers/feed_type_options.dart';
import '../../../messaging/presentation/widgets/messages_button.dart';
import '../../../notifications/presentation/widgets/notification_bell.dart';
import '../../../teams/presentation/widgets/pending_invitations_card.dart';
import '../../../teams/providers/team_providers.dart';
import '../../providers/next_ride_provider.dart';
import '../../providers/week_events_provider.dart';
import '../widgets/my_teams_section.dart';
import '../widgets/next_ride_card.dart';
import '../widgets/no_team_welcome.dart';
import '../widgets/week_agenda_section.dart';

/// L'accueil — « qu'est-ce que je fais à vélo cette semaine ? ».
///
/// Sept slivers : barre supérieure rétractable, « Ma prochaine sortie »,
/// « Cette semaine », « Mes équipes », barre d'outils épinglée, en-tête de fil et cartes, pied de pagination. Les trois derniers viennent de [PublicationFeedView], que la
/// page d'équipe partage — le fil se comporte pareil des deux côtés.
///
/// Ce qui disparaît de la v1 : le dégradé de 182 pt (« Bonjour Gaby »), qui
/// coûtait la première carte du fil sans rien apprendre, et la carte
/// d'incitation passkey conditionnelle, qui poussait le contenu encore plus
/// bas. La cloche, elle, est revenue : elle était absente parce qu'aucun
/// endpoint ne la servait, et le brief §5 interdit une icône-action sans
/// effet — la boîte de réception de la phase 1 lui donne le sien.
class HomePage extends ConsumerWidget {
  const HomePage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    // Sans équipe, pas tant que la liste charge ou a échoué (WEB-194).
    final bool noTeam = ref.watch(myTeamsProvider).value?.isEmpty ?? false;
    return Scaffold(
      body: PublicationFeedView(
        teamSlug: null,
        emptyMessage: 'home.feed.empty'.tr(),
        showSectionHeader: true,
        // « Tout / Je participe » (règle RL3), et « À venir » puis « Plus
        // tôt » dès que le fil montre des sorties ou des voyages (RL15).
        showPeriod: true,
        // Pas de puce pour un type qu'aucune de mes équipes ne publie.
        typeOptions: ref.watch(homeFeedTypeOptionsProvider),
        datedSections: true,
        // Un filtre touché garde le fil à l'écran : pas de retour au-dessus
        // des trois blocs qui le précèdent.
        filtersKeepLeading: true,
        // Tirer sur la liste rafraîchit l'écran entier, pas sa seule moitié
        // basse.
        onRefreshExtras: () async {
          ref.invalidate(nextRideProvider);
          ref.invalidate(weekEventsProvider);
          ref.invalidate(myTeamsProvider);
          ref.invalidate(myInvitationsProvider);
          // Chaque bloc masque son propre échec : un rafraîchissement raté
          // de l'un ne doit pas faire échouer le geste entier.
          Future<void> settle(Future<Object?> f) =>
              f.then<void>((_) {}, onError: (Object _) {});
          await Future.wait<void>(<Future<void>>[
            settle(ref.read(nextRideProvider.future)),
            settle(ref.read(weekEventsProvider.future)),
            settle(ref.read(myTeamsProvider.future)),
          ]);
        },
        leadingSlivers: <Widget>[
          const _HomeAppBar(),
          // Sans équipe, un seul bloc dit quoi faire en premier, invitations
          // comprises (WEB-194) ; « Ma prochaine sortie » et la semaine ne
          // restent que si elles ont quelque chose à montrer — une sortie
          // publique d'une autre équipe. Avec une équipe, les invitations en
          // attente d'abord : une personne invitée avant d'avoir un compte
          // arrive ici après l'activation (MOB-179).
          if (noTeam)
            const SliverToBoxAdapter(child: NoTeamWelcome())
          else
            const SliverToBoxAdapter(child: PendingInvitationsCard()),
          SliverToBoxAdapter(child: _NextRideSliver(hideWhenEmpty: noTeam)),
          SliverToBoxAdapter(child: WeekAgendaSection(hideWhenEmpty: noTeam)),
          if (!noTeam) const SliverToBoxAdapter(child: MyTeamsSection()),
        ],
      ),
    );
  }
}

/// La barre supérieure : 56 px, wordmark et avatar.
///
/// `pinned, floating, snap` — arbitrage du §1.0.4 en faveur du brief contre la
/// maquette : rendre 56 px au défilement ramène la cinquième carte à l'écran,
/// et c'est la **barre d'outils** qui doit rester, pas celle-ci.
class _HomeAppBar extends ConsumerWidget {
  const _HomeAppBar();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final UserDto? user = ref.watch(
      authProvider.select((AuthState s) => s.user),
    );

    return SliverAppBar(
      pinned: true,
      floating: true,
      snap: true,
      toolbarHeight: PdlMetrics.appBar,
      backgroundColor: c.surface,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      scrolledUnderElevation: 0,
      titleSpacing: PdlSpacing.section,
      title: Text('app.name'.tr(), style: t.wordmark),
      actions: <Widget>[
        if (user != null) const MessagesButton(),
        if (user != null) const NotificationBell(),
        if (user != null)
          Padding(
            padding: const EdgeInsets.only(right: PdlSpacing.section),
            child: Semantics(
              button: true,
              label: 'nav.profile'.tr(),
              child: GestureDetector(
                onTap: () => context.go(Paths.profile()),
                child: PdlAvatar(
                  name: user.displayName,
                  imageUrl: user.avatarUrl,
                  size: 32,
                  isCurrentUser: true,
                ),
              ),
            ),
          ),
      ],
      bottom: PreferredSize(
        preferredSize: const Size.fromHeight(1),
        child: Container(height: 1, color: c.borderSubtle),
      ),
    );
  }
}

/// « Ma prochaine sortie », ou la carte compacte qui la remplace.
///
/// **Un échec masque le bloc sans rien afficher** : c'est un enrichissement,
/// il n'a pas le droit de casser l'accueil.
class _NextRideSliver extends ConsumerWidget {
  const _NextRideSliver({this.hideWhenEmpty = false});

  /// Rien à venir : aucun bloc plutôt que la carte compacte (sans équipe,
  /// `NoTeamWelcome` dit déjà quoi faire).
  final bool hideWhenEmpty;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final AsyncValue<NextRide?> next = ref.watch(nextRideProvider);

    return next.when(
      loading: () => const Padding(
        padding: EdgeInsets.all(PdlSpacing.section),
        child: PdlSkeletonCard(),
      ),
      error: (Object error, StackTrace stack) => const SizedBox.shrink(),
      data: (NextRide? value) => value == null && hideWhenEmpty
          ? const SizedBox.shrink()
          : Padding(
              padding: const EdgeInsets.all(PdlSpacing.section),
              child: value == null
                  ? NoNextRideCard(
                      key: keys.home.noNextRideCard,
                      onExplore: () => context.go(Paths.allRoutesMap()),
                    )
                  : NextRideCard(
                      key: keys.home.nextRideCard(value.ride.slug),
                      next: value,
                    ),
            ),
    );
  }
}
