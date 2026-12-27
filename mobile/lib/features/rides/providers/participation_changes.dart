import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';

import '../../../api/generated/export.dart';
import '../../auth/domain/auth_state.dart';
import '../../auth/providers/auth_provider.dart';
import '../../calendar/providers/calendar_month_provider.dart';
import '../../home/providers/next_ride_provider.dart';
import '../../home/providers/week_events_provider.dart';
import '../../messaging/providers/conversation_providers.dart';
import '../../participants/providers/participant_list_provider.dart';
import '../../teams/providers/team_dashboard_provider.dart';

/// **Le** point où l'app dit « une de mes participations vient de changer ».
///
/// Une inscription ne modifie pas qu'un écran : l'accueil (« Ma prochaine
/// sortie », « Cette semaine »), le tableau de bord d'équipe et le calendrier (badge « J'y vais ») en sont tous des vues
/// dérivées, chacune dans son propre cache. Avant ce point, seul le détail de
/// la sortie était invalidé et ces vues restaient périmées jusqu'à un
/// pull-to-refresh. Le résumé du profil n'en est plus une : il ne porte plus
/// de participations (contrat 16.0.0, `docs/LEDGER_*.md API-136`).
///
/// Les contrôleurs d'inscription (sortie **et** voyage) l'appellent après
/// chaque appel réussi ; une nouvelle vue qui affiche une participation
/// s'ajoute **ici**, pas dans chaque contrôleur. Le détail de l'objet lui-même
/// (`rideDetailProvider`, `tripDetailProvider`) reste l'affaire du contrôleur,
/// qui en connaît la clé.
///
/// Invalider un provider que personne n'écoute ne coûte rien : il sera
/// simplement reconstruit à sa prochaine lecture. Seules les vues montées
/// refont un appel.
///
/// Les fils (`publicationFeedProvider`) portent aussi un badge « J'y vais »,
/// mais ce sont des listes paginées : les invalider remettrait le défilement à
/// zéro sous l'écran de détail. Ils lisent donc [registrationOverridesProvider],
/// que [publicationId] et [registered] renseignent : l'inscription que l'app
/// vient de faire, sur la publication qu'elle concerne. `registered` nul
/// oublie ce qu'on croyait savoir — le serveur a démenti la vue de l'app.
/// [group], le groupe rejoint, renseigne [joinedGroupOverridesProvider] : la
/// carte d'un fil montre l'heure de ce groupe sans recharger sa page (ledger
/// `MOB-289`). Un `registered` autre que vrai, ou sans groupe, l'oublie.
void notifyParticipationChanged(
  Ref ref, {
  String? publicationId,
  bool? registered,
  RideGroupDto? group,
}) {
  if (publicationId != null) {
    final StateController<Map<String, bool>> overrides = ref.read(
      registrationOverridesProvider.notifier,
    );
    overrides.state = <String, bool>{
      for (final MapEntry<String, bool> e in overrides.state.entries)
        if (e.key != publicationId) e.key: e.value,
      publicationId: ?registered,
    };
    final StateController<Map<String, RideGroupDto>> groups = ref.read(
      joinedGroupOverridesProvider.notifier,
    );
    groups.state = <String, RideGroupDto>{
      for (final MapEntry<String, RideGroupDto> e in groups.state.entries)
        if (e.key != publicationId) e.key: e.value,
      if (registered == true && group != null) publicationId: group,
    };
  }

  // Accueil.
  ref.invalidate(nextRideProvider);
  ref.invalidate(weekEventsProvider);

  // Calendrier : chaque événement porte `registered`.
  ref.invalidate(calendarMonthProvider);

  // Tableau de bord d'équipe : il reste monté sous la fiche de la sortie, donc
  // jamais libéré. « Vos prochaines sorties » est une liste que seul le serveur
  // sait remplir — une inscription doit y apparaître, une désinscription en
  // sortir —, d'où un rechargement plutôt que [registrationOverridesProvider].
  ref.invalidate(teamDashboardProvider);

  // Listes de participants : la page d'un groupe montre la sienne **à côté**
  // de sa barre d'inscription — rejoindre ou quitter doit m'y faire paraître
  // ou disparaître sans attendre (ledger `MOB-67`). Toute la famille : une
  // liste par source et par recherche, seules les montées rechargent.
  ref.invalidate(participantListProvider);

  // Messagerie : être du groupe ouvre sa discussion, le quitter la referme
  // (ledger `MSG-2`).
  ref.invalidate(rideConversationsProvider);
  ref.invalidate(conversationListProvider);
}

/// Ce que l'app sait de mes inscriptions **depuis** le chargement des listes,
/// par identifiant de sortie ou de voyage : la carte d'un fil le préfère au
/// `registered` de sa page, chargée avant le geste.
///
/// Propre à la session : il repart vide quand l'utilisateur change.
final registrationOverridesProvider = StateProvider<Map<String, bool>>((
  Ref ref,
) {
  ref.watch(authProvider.select((AuthState s) => s.user?.id));
  return const <String, bool>{};
});

/// Le groupe que l'app vient de faire rejoindre, par identifiant de sortie : la
/// carte d'un fil en lit l'heure et le nom au lieu du `registeredGroup` de sa
/// page, chargée avant le geste — rejoindre, changer de groupe et quitter
/// restent justes (ledger `MOB-289`). Une page de fil demandée après le geste le
/// met à jour ([refreshJoinedGroups]). Même cycle de vie que
/// [registrationOverridesProvider].
final joinedGroupOverridesProvider = StateProvider<Map<String, RideGroupDto>>((
  Ref ref,
) {
  ref.watch(authProvider.select((AuthState s) => s.user?.id));
  return const <String, RideGroupDto>{};
});

/// Une page de fil vient d'arriver : ses lignes disent le groupe d'aujourd'hui,
/// changé depuis le site ou parti à une autre heure. [before] est ce que l'app
/// savait en la demandant ; un groupe rejoint pendant l'appel est plus récent
/// que la page, et reste. Mis à jour et non oublié : un autre fil, resté monté,
/// peut encore porter une ligne d'avant.
void refreshJoinedGroups(
  Ref ref,
  Map<String, RideGroupDto> before,
  Iterable<PublicationDto> page,
) {
  final StateController<Map<String, RideGroupDto>> groups = ref.read(
    joinedGroupOverridesProvider.notifier,
  );
  final Map<String, RideGroupDto> next = <String, RideGroupDto>{
    ...groups.state,
  };
  bool changed = false;
  for (final PublicationDtoRide ride in page.whereType<PublicationDtoRide>()) {
    final RideGroupDto? known = next[ride.id];
    if (known == null || !identical(known, before[ride.id])) continue;
    final RideGroupDto? joined = ride.registeredGroup;
    if (joined == null) {
      next.remove(ride.id);
    } else {
      next[ride.id] = joined;
    }
    changed = true;
  }
  if (changed) groups.state = next;
}
