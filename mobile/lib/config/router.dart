import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/foundation.dart' show kDebugMode;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../api/generated/export.dart';
import '../core/logging/client_context.dart';
import '../core/pdl/pdl.dart';
import '../core/utils/link_launcher.dart';
import '../core/utils/unsaved_forms.dart';
import '../dev/dev_routes.dart';
import 'material_page_builder.dart';
import '../features/ads/presentation/pages/ad_detail_page.dart';
import '../features/ads/presentation/pages/ad_editor_page.dart';
import '../features/apps/presentation/pages/apps_page.dart';
import '../features/auth/presentation/pages/forgot_password_page.dart';
import '../features/auth/presentation/pages/login_page.dart';
import '../features/auth/presentation/pages/reset_password_page.dart';
import '../features/auth/presentation/pages/verify_email_page.dart';
import '../features/auth/providers/auth_provider.dart';
import '../features/auth/providers/pending_sign_in_link.dart';
import '../features/calendar/presentation/pages/calendar_page.dart';
import '../features/device/presentation/pages/device_verify_page.dart';
import '../features/home/presentation/pages/home_page.dart';
import '../features/legal/presentation/pages/legal_page.dart';
import '../features/moderation/presentation/pages/blocked_users_page.dart';
import '../features/moderation/presentation/pages/team_reports_page.dart';
import '../features/navigation/presentation/shell/main_shell.dart';
import '../features/messaging/presentation/pages/conversation_page.dart';
import '../features/messaging/presentation/pages/messages_page.dart';
import '../features/notifications/presentation/pages/notification_settings_page.dart';
import '../features/notifications/presentation/pages/notifications_page.dart';
import '../features/oauth/domain/oauth_consent_request.dart';
import '../features/oauth/presentation/pages/oauth_consent_page.dart';
import '../features/posts/domain/post_neighbours.dart';
import '../features/places/presentation/pages/team_places_page.dart';
import '../features/tags/presentation/pages/team_tags_admin_page.dart';
import '../features/posts/presentation/pages/post_detail_page.dart';
import '../features/posts/presentation/pages/post_editor_page.dart';
import '../features/profile/presentation/pages/profile_account_page.dart';
import '../features/profile/presentation/pages/profile_devices_page.dart';
import '../features/profile/presentation/pages/profile_help_page.dart';
import '../features/profile/presentation/pages/profile_page.dart';
import '../features/profile/presentation/pages/profile_preferences_page.dart';
import '../features/profile/presentation/pages/profile_privacy_page.dart';
import '../features/profile/presentation/pages/profile_security_page.dart';
import '../features/rides/presentation/pages/ride_detail_page.dart';
import '../features/rides/presentation/pages/ride_editor_page.dart';
import '../features/rides/presentation/pages/ride_template_editor_page.dart';
import '../features/rides/presentation/pages/ride_template_list_page.dart';
import '../features/routes/presentation/pages/all_routes_map_page.dart';
import '../features/routes/presentation/pages/all_routes_page.dart';
import '../features/routes/presentation/pages/route_detail_page.dart';
import '../features/routes/domain/route_generator.dart';
import '../features/routes/presentation/pages/route_editor_page.dart';
import '../features/routes/presentation/pages/route_generator_page.dart';
import '../features/routes/presentation/route_editor_location.dart';
import '../features/routes/providers/routes_map_style_provider.dart';
import '../features/teams/presentation/pages/invitation_page.dart';
import '../features/teams/presentation/pages/join_link_page.dart';
import '../features/teams/presentation/pages/team_admin_members_page.dart';
import '../features/teams/presentation/pages/team_admin_page.dart';
import '../features/teams/presentation/pages/team_custom_page.dart';
import '../features/teams/presentation/pages/team_editor_page.dart';
import '../features/teams/presentation/pages/team_home_page.dart';
import '../features/teams/presentation/pages/team_page_editor_page.dart';
import '../features/gpxtools/presentation/pages/gpx_blank_map_page.dart';
import '../features/gpxtools/presentation/pages/gpx_preview_editor_page.dart';
import '../features/gpxtools/presentation/pages/gpx_preview_map_page.dart';
import '../features/gpxtools/presentation/pages/gpx_preview_page.dart';
import '../features/gpxtools/presentation/pages/gpx_tools_page.dart';
import '../features/gpxtools/presentation/pages/my_gpx_previews_page.dart';
import '../features/teams/presentation/pages/team_pages_admin_page.dart';
import '../features/teams/presentation/pages/teams_discover_page.dart';
import '../features/teams/presentation/pages/teams_page.dart';
import '../features/teams/presentation/widgets/team_sections.dart';
import '../features/teams/providers/team_access_probe.dart';
import '../features/trips/presentation/pages/trip_detail_page.dart';
import '../features/trips/presentation/pages/trip_editor_page.dart';
import 'paths.dart';

final _rootNavigatorKey = GlobalKey<NavigatorState>();

/// One navigator per branch of the shell — that is what gives each tab its own
/// back stack. Order matches [kAppDestinations] and the branch list below.
final _homeNavigatorKey = GlobalKey<NavigatorState>(debugLabel: 'home');
final _teamsNavigatorKey = GlobalKey<NavigatorState>(debugLabel: 'teams');
final _calendarNavigatorKey = GlobalKey<NavigatorState>(debugLabel: 'calendar');
final _routesNavigatorKey = GlobalKey<NavigatorState>(debugLabel: 'routes');
final _profileNavigatorKey = GlobalKey<NavigatorState>(debugLabel: 'profile');

/// Provider for the initial deep link path (set in main.dart)
final initialDeepLinkProvider = Provider<String?>((ref) => null);

typedef _AncestorBuilder = String Function(
  Map<String, String> params,
  String locale,
);

/// Hierarchies for deep-linked pages. Each entry pairs a route's locale
/// variants with the list of ancestor URL builders (root → parent), used by
/// [ancestorsForDeepLink] to reconstruct a back stack on cold start.
class _DeepLinkHierarchy {
  final Map<String, String> patterns;
  final List<_AncestorBuilder> ancestors;

  /// The target is an entity of a team (a ride, a route, a post…), which can
  /// be readable by link while its team is not (docs/LEDGER_*.md MOB-137) —
  /// unlike the team's own pages, which share its fate.
  final bool entity;
  const _DeepLinkHierarchy({
    required this.patterns,
    required this.ancestors,
    this.entity = false,
  });
}

String _homeAncestor(Map<String, String> p, String locale) =>
    PathVariants.home()[locale]!;
String _teamsAncestor(Map<String, String> p, String locale) =>
    PathVariants.teams()[locale]!;
String _teamAncestor(Map<String, String> p, String locale) =>
    PathVariants.team(p['teamSlug']!)[locale]!;
String _tripAncestor(Map<String, String> p, String locale) =>
    PathVariants.trip(p['teamSlug']!, p['tripSlug']!)[locale]!;
String _rideAncestor(Map<String, String> p, String locale) =>
    PathVariants.ride(p['teamSlug']!, p['rideSlug']!)[locale]!;
String _teamAdminAncestor(Map<String, String> p, String locale) =>
    PathVariants.teamAdmin(p['teamSlug']!)[locale]!;
String _teamAdminPagesAncestor(Map<String, String> p, String locale) =>
    PathVariants.teamAdminPages(p['teamSlug']!)[locale]!;
String _rideTemplatesAncestor(Map<String, String> p, String locale) =>
    PathVariants.rideTemplates(p['teamSlug']!)[locale]!;
String _profileAncestor(Map<String, String> p, String locale) =>
    PathVariants.profile()[locale]!;
String _profilePrivacyAncestor(Map<String, String> p, String locale) =>
    PathVariants.profilePrivacy()[locale]!;
String _teamAgendaAncestor(Map<String, String> p, String locale) =>
    PathVariants.teamAgenda(p['teamSlug']!)[locale]!;
String _teamPostsAncestor(Map<String, String> p, String locale) =>
    PathVariants.teamPosts(p['teamSlug']!)[locale]!;
String _teamAdsAncestor(Map<String, String> p, String locale) =>
    PathVariants.teamAds(p['teamSlug']!)[locale]!;
String _teamRoutesAncestor(Map<String, String> p, String locale) =>
    PathVariants.routes(p['teamSlug']!)[locale]!;
String _postAncestor(Map<String, String> p, String locale) =>
    PathVariants.post(p['teamSlug']!, p['postSlug']!)[locale]!;
String _adAncestor(Map<String, String> p, String locale) =>
    PathVariants.ad(p['teamSlug']!, p['adSlug']!)[locale]!;
String _routeAncestor(Map<String, String> p, String locale) =>
    PathVariants.route(p['teamSlug']!, p['routeSlug']!)[locale]!;
String _allRoutesMapAncestor(Map<String, String> p, String locale) =>
    PathVariants.allRoutesMap()[locale]!;
String _messagesAncestor(Map<String, String> p, String locale) =>
    PathVariants.messages()[locale]!;
String _gpxToolsAncestor(Map<String, String> p, String locale) =>
    PathVariants.gpxTools()[locale]!;
String _gpxToolsViewAncestor(Map<String, String> p, String locale) =>
    PathVariants.gpxToolsView(p['previewId']!)[locale]!;

/// The ancestors that are pages **of the team** — its home, or one of its
/// sections or lists. They answer « Équipe indisponible » to a caller who
/// cannot read the team: someone outside a private team who opens the link of
/// one of its public rides (docs/LEDGER_*.md MOB-137). [ancestorsForDeepLink]
/// drops them for such a caller, keeping the teams tab and the entity
/// ancestors (a ride under its group, a trip under its stage).
final Set<_AncestorBuilder> _teamScopedAncestors = <_AncestorBuilder>{
  _teamAncestor,
  _teamAgendaAncestor,
  _teamPostsAncestor,
  _teamAdsAncestor,
  _teamRoutesAncestor,
  _rideTemplatesAncestor,
};

final List<_DeepLinkHierarchy> _deepLinkHierarchies = [
  // Standalone pages outside any shell: without an ancestor they would be the
  // only entry in the stack, leaving no way back into the app.
  _DeepLinkHierarchy(patterns: PathVariants.apps(), ancestors: [_homeAncestor]),
  _DeepLinkHierarchy(
    patterns: PathVariants.privacy(),
    ancestors: [_homeAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.terms(),
    ancestors: [_homeAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.deviceVerifyGarmin(),
    ancestors: [_homeAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.deviceVerifyKaroo(),
    ancestors: [_homeAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.deviceHammerhead(),
    ancestors: [_homeAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.invitation(),
    ancestors: [_homeAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.teamJoin(),
    ancestors: [_homeAncestor],
  ),
  // Le consentement OAuth d'une application externe (docs/LEDGER_*.md
  // API-200) : sans ancêtre, un lien froid laisserait l'écran seul.
  _DeepLinkHierarchy(
    patterns: PathVariants.oauthAuthorize(),
    ancestors: [_homeAncestor],
  ),

  // La boîte de réception vit sous l'accueil, d'où sa cloche l'ouvre : un lien
  // froid doit retrouver l'accueil dessous plutôt que la seule boîte.
  _DeepLinkHierarchy(
    patterns: PathVariants.notifications(),
    ancestors: [_homeAncestor],
  ),

  // La messagerie de même (docs/LEDGER_*.md MSG-2) : un push ouvre une
  // conversation, et le retour mène à la liste, puis à l'accueil.
  _DeepLinkHierarchy(
    patterns: PathVariants.messages(),
    ancestors: [_homeAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.conversation(':conversationId'),
    ancestors: [_homeAncestor, _messagesAncestor],
  ),

  // Les sous-pages du profil vivent sous sa vue d'ensemble : ouvertes par un
  // lien froid (un e-mail mène à `/profile/notifications`), elles doivent
  // trouver le profil dessous. « Personnes bloquées » est une sous-page de
  // « Confidentialité » (`/profil/vie-privee/bloques`) : les deux sont dessous,
  // Profil › Confidentialité › Bloqués, comme le fil d'Ariane du site.
  _DeepLinkHierarchy(
    patterns: PathVariants.profilePreferences(),
    ancestors: [_profileAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.profileNotifications(),
    ancestors: [_profileAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.profileDevices(),
    ancestors: [_profileAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.profileSecurity(),
    ancestors: [_profileAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.profilePrivacy(),
    ancestors: [_profileAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.blockedUsers(),
    ancestors: [_profileAncestor, _profilePrivacyAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.profileAccount(),
    ancestors: [_profileAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.profileHelp(),
    ancestors: [_profileAncestor],
  ),

  // Team pages. The chain starts at the teams tab rather than home — pushing
  // one branch root over another merges them into a single shell match whose
  // state stays on the first one, which would light up the wrong tab. The teams
  // tab still has the bottom navigation to reach home.
  _DeepLinkHierarchy(
    patterns: PathVariants.teamsDiscover(),
    ancestors: [_teamsAncestor],
  ),
  // `teamsNew` **avant** `team` : `…/equipes/nouvelle` est aussi l'équipe de
  // slug `nouvelle`, et la première entrée qui correspond l'emporte (ledger
  // `MOB-165`).
  _DeepLinkHierarchy(
    patterns: PathVariants.teamsNew(),
    ancestors: [_teamsAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.team(':teamSlug'),
    ancestors: [_teamsAncestor],
  ),

  // Team sections. They used to stop at the teams list because `TeamShell`
  // provided the navigation between them; with the shell gone they are ordinary
  // pages of the Teams branch, so a cold start on one of them must find the
  // team itself underneath — otherwise going back would skip straight past the
  // team the section belongs to.
  _DeepLinkHierarchy(
    patterns: PathVariants.teamAbout(':teamSlug'),
    ancestors: [_teamsAncestor, _teamAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.teamCalendar(':teamSlug'),
    ancestors: [_teamsAncestor, _teamAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.routes(':teamSlug'),
    ancestors: [_teamsAncestor, _teamAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.teamAds(':teamSlug'),
    ancestors: [_teamsAncestor, _teamAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.teamMembers(':teamSlug'),
    ancestors: [_teamsAncestor, _teamAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.teamAgenda(':teamSlug'),
    ancestors: [_teamsAncestor, _teamAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.teamPosts(':teamSlug'),
    ancestors: [_teamsAncestor, _teamAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.teamRides(':teamSlug'),
    ancestors: [_teamsAncestor, _teamAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.teamTrips(':teamSlug'),
    ancestors: [_teamsAncestor, _teamAncestor],
  ),

  // Detail pages.
  _DeepLinkHierarchy(
    entity: true,
    patterns: PathVariants.teamPage(':teamSlug', ':pageSlug'),
    ancestors: [_teamsAncestor, _teamAncestor],
  ),
  // Une sortie et un voyage sont rangés sous l'Agenda, une publication sous
  // les Publications — comme le fil d'Ariane du site (ledger `MOB-60`).
  _DeepLinkHierarchy(
    entity: true,
    patterns: PathVariants.ride(':teamSlug', ':rideSlug'),
    ancestors: [_teamsAncestor, _teamAncestor, _teamAgendaAncestor],
  ),
  // Le lien d'un groupe sous sa sortie : la sortie se reconstruit dessous, et
  // le retour y ramène (ledgers `MOB-67`, `MOB-244`).
  _DeepLinkHierarchy(
    entity: true,
    patterns: PathVariants.rideGroup(':teamSlug', ':rideSlug', ':groupId'),
    ancestors: [
      _teamsAncestor,
      _teamAncestor,
      _teamAgendaAncestor,
      _rideAncestor,
    ],
  ),
  // L'éditeur d'une sortie : une création sous l'Agenda, une modification
  // sous la fiche qu'elle réécrit (ledger `MOB-80`).
  _DeepLinkHierarchy(
    patterns: PathVariants.rideNew(':teamSlug'),
    ancestors: [_teamsAncestor, _teamAncestor, _teamAgendaAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.rideEdit(':teamSlug', ':rideSlug'),
    ancestors: [
      _teamsAncestor,
      _teamAncestor,
      _teamAgendaAncestor,
      _rideAncestor,
    ],
  ),
  // « Gestion de l'équipe » : le hub sous l'équipe (ledger `MOB-165`). Les
  // écrans d'administration des lots suivants viennent sous lui.
  _DeepLinkHierarchy(
    patterns: PathVariants.teamAdmin(':teamSlug'),
    ancestors: [_teamsAncestor, _teamAncestor],
  ),
  // Les paramètres de l'équipe, sous le hub (ledger `MOB-166`).
  _DeepLinkHierarchy(
    patterns: PathVariants.teamSettings(':teamSlug'),
    ancestors: [_teamsAncestor, _teamAncestor, _teamAdminAncestor],
  ),
  // La gestion des membres, sous le hub (ledger `MOB-167`).
  _DeepLinkHierarchy(
    patterns: PathVariants.teamAdminMembers(':teamSlug'),
    ancestors: [_teamsAncestor, _teamAncestor, _teamAdminAncestor],
  ),
  // Les lieux de l'équipe, sous le hub (ledger `MOB-168`).
  _DeepLinkHierarchy(
    patterns: PathVariants.teamAdminPlaces(':teamSlug'),
    ancestors: [_teamsAncestor, _teamAncestor, _teamAdminAncestor],
  ),
  // La file de signalements de l'équipe, sous le hub (ledger `MOB-168`).
  _DeepLinkHierarchy(
    patterns: PathVariants.teamAdminReports(':teamSlug'),
    ancestors: [_teamsAncestor, _teamAncestor, _teamAdminAncestor],
  ),
  // Les tags de l'équipe, sous le hub (ledger `MOB-169`).
  _DeepLinkHierarchy(
    patterns: PathVariants.teamAdminTags(':teamSlug'),
    ancestors: [_teamsAncestor, _teamAncestor, _teamAdminAncestor],
  ),
  // Les pages de l'équipe, sous le hub, et l'éditeur d'une page sous leur
  // liste — l'enregistrement y revient (ledger `MOB-169`).
  _DeepLinkHierarchy(
    patterns: PathVariants.teamAdminPages(':teamSlug'),
    ancestors: [_teamsAncestor, _teamAncestor, _teamAdminAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.teamAdminPageNew(':teamSlug'),
    ancestors: [
      _teamsAncestor,
      _teamAncestor,
      _teamAdminAncestor,
      _teamAdminPagesAncestor,
    ],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.teamAdminPageEdit(':teamSlug', ':pageSlug'),
    ancestors: [
      _teamsAncestor,
      _teamAncestor,
      _teamAdminAncestor,
      _teamAdminPagesAncestor,
    ],
  ),
  // Les modèles de sortie : la liste sous l'équipe, le formulaire sous la
  // liste — l'enregistrement y revient par `pop` (ledger `MOB-78`).
  _DeepLinkHierarchy(
    patterns: PathVariants.rideTemplates(':teamSlug'),
    ancestors: [_teamsAncestor, _teamAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.rideTemplateNew(':teamSlug'),
    ancestors: [_teamsAncestor, _teamAncestor, _rideTemplatesAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.rideTemplateEdit(':teamSlug', ':templateSlug'),
    ancestors: [_teamsAncestor, _teamAncestor, _rideTemplatesAncestor],
  ),
  // L'éditeur d'une publication : une création sous les publications de
  // l'équipe, une modification sous l'écran qu'elle réécrit (ledger
  // `MOB-164`). `postNew` **avant** `post` : `articles/nouveau` est aussi la
  // publication de slug `nouveau`, et la première entrée qui correspond
  // l'emporte.
  _DeepLinkHierarchy(
    patterns: PathVariants.postNew(':teamSlug'),
    ancestors: [_teamsAncestor, _teamAncestor, _teamPostsAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.postEdit(':teamSlug', ':postSlug'),
    ancestors: [
      _teamsAncestor,
      _teamAncestor,
      _teamPostsAncestor,
      _postAncestor,
    ],
  ),
  _DeepLinkHierarchy(
    entity: true,
    patterns: PathVariants.post(':teamSlug', ':postSlug'),
    ancestors: [_teamsAncestor, _teamAncestor, _teamPostsAncestor],
  ),
  // L'éditeur d'un voyage : une création sous l'Agenda, une modification
  // sous l'écran qu'elle réécrit (ledger `MOB-162`). `tripNew` **avant**
  // `trip` : `voyages/nouveau` est aussi le voyage de slug `nouveau`, et la
  // première entrée qui correspond l'emporte.
  _DeepLinkHierarchy(
    patterns: PathVariants.tripNew(':teamSlug'),
    ancestors: [_teamsAncestor, _teamAncestor, _teamAgendaAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.tripEdit(':teamSlug', ':tripSlug'),
    ancestors: [
      _teamsAncestor,
      _teamAncestor,
      _teamAgendaAncestor,
      _tripAncestor,
    ],
  ),
  _DeepLinkHierarchy(
    entity: true,
    patterns: PathVariants.trip(':teamSlug', ':tripSlug'),
    ancestors: [_teamsAncestor, _teamAncestor, _teamAgendaAncestor],
  ),
  _DeepLinkHierarchy(
    entity: true,
    patterns: PathVariants.stage(':teamSlug', ':tripSlug', ':stageSlug'),
    ancestors: [
      _teamsAncestor,
      _teamAncestor,
      _teamAgendaAncestor,
      _tripAncestor,
    ],
  ),
  // L'éditeur d'une annonce : une création sous les annonces de l'équipe,
  // une modification sous l'écran qu'elle réécrit (ledger `MOB-158`).
  // `adNew` **avant** `ad` : `annonces/nouvelle` est aussi l'annonce de slug
  // `nouvelle`, et la première entrée qui correspond l'emporte.
  _DeepLinkHierarchy(
    patterns: PathVariants.adNew(':teamSlug'),
    ancestors: [_teamsAncestor, _teamAncestor, _teamAdsAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.adEdit(':teamSlug', ':adSlug'),
    ancestors: [_teamsAncestor, _teamAncestor, _teamAdsAncestor, _adAncestor],
  ),
  _DeepLinkHierarchy(
    entity: true,
    patterns: PathVariants.ad(':teamSlug', ':adSlug'),
    ancestors: [_teamsAncestor, _teamAncestor, _teamAdsAncestor],
  ),
  // L'éditeur d'un parcours : une création sous la liste des parcours, une
  // modification sous la fiche qu'elle réécrit (ledger `MOB-79`). `routeNew`
  // **avant** `route` : `parcours/nouveau` est aussi le parcours de slug
  // `nouveau`, et la première entrée qui correspond l'emporte.
  _DeepLinkHierarchy(
    patterns: PathVariants.routeNew(':teamSlug'),
    ancestors: [_teamsAncestor, _teamAncestor, _teamRoutesAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.routeGenerate(':teamSlug'),
    ancestors: [_teamsAncestor, _teamAncestor, _teamRoutesAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.routeEdit(':teamSlug', ':routeSlug'),
    ancestors: [
      _teamsAncestor,
      _teamAncestor,
      _teamRoutesAncestor,
      _routeAncestor,
    ],
  ),
  _DeepLinkHierarchy(
    entity: true,
    patterns: PathVariants.route(':teamSlug', ':routeSlug'),
    ancestors: [_teamsAncestor, _teamAncestor, _teamRoutesAncestor],
  ),

  // Les outils GPX vivent au-dessus de l'onglet Parcours, d'où on les ouvre
  // (docs/LEDGER_*.md MOB-178) : un lien d'aperçu partagé retrouve l'onglet
  // et l'accueil des outils dessous, et sa carte `…/carte` la fiche.
  // `gpxToolsMap` **avant** `gpxToolsView` n'importe pas (un segment de
  // plus), mais les pages statiques (`mes-fichiers`, `nouveau`, `carte`)
  // passent avant `{previewId}`.
  _DeepLinkHierarchy(
    patterns: PathVariants.gpxToolsList(),
    ancestors: [_allRoutesMapAncestor, _gpxToolsAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.gpxToolsNew(),
    ancestors: [_allRoutesMapAncestor, _gpxToolsAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.gpxToolsBlankMap(),
    ancestors: [_allRoutesMapAncestor, _gpxToolsAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.gpxToolsEdit(':previewId'),
    ancestors: [
      _allRoutesMapAncestor,
      _gpxToolsAncestor,
      _gpxToolsViewAncestor,
    ],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.gpxToolsMap(':previewId'),
    ancestors: [
      _allRoutesMapAncestor,
      _gpxToolsAncestor,
      _gpxToolsViewAncestor,
    ],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.gpxToolsView(':previewId'),
    ancestors: [_allRoutesMapAncestor, _gpxToolsAncestor],
  ),
  _DeepLinkHierarchy(
    patterns: PathVariants.gpxTools(),
    ancestors: [_allRoutesMapAncestor],
  ),
];

Map<String, String>? _matchPattern(String pattern, String actualPath) {
  final patternSegs = pattern.split('/');
  final actualSegs = actualPath.split('/');
  if (patternSegs.length != actualSegs.length) return null;
  final params = <String, String>{};
  for (int i = 0; i < patternSegs.length; i++) {
    if (patternSegs[i].startsWith(':')) {
      params[patternSegs[i].substring(1)] = actualSegs[i];
    } else if (patternSegs[i] != actualSegs[i]) {
      return null;
    }
  }
  return params;
}

/// Returns the ancestor URLs (root → immediate parent) for a deep-linked path,
/// in the same locale the path was authored in. Empty when the target already
/// carries its own navigation (home, main shell tabs, auth pages) — the deep
/// link handler then just [GoRouter.go]es to it.
///
/// [teamAccessible] false — the caller cannot read the team of the linked
/// entity, a private team whose public ride was shared — drops the team's own
/// pages from the stack ([_teamScopedAncestors]): going back then leads to the
/// teams tab instead of rebuilding a team home that would only say « Équipe
/// indisponible » (docs/LEDGER_*.md MOB-137). Only an entity's link is
/// affected; a team page keeps its ancestors.
List<String> ancestorsForDeepLink(String path, {bool teamAccessible = true}) {
  final match = _matchHierarchy(path);
  if (match == null) return const [];
  final (hierarchy, params, locale) = match;
  return [
    for (final fn in hierarchy.ancestors)
      if (teamAccessible ||
          !hierarchy.entity ||
          !_teamScopedAncestors.contains(fn))
        fn(params, locale),
  ];
}

/// The team of an entity's link — a ride, a route, a post, … — whose
/// ancestors include the team's own pages; null for any other path. That is
/// the team whose readability [openDeepLink] asks about before building the
/// stack.
String? deepLinkEntityTeamSlug(String path) {
  final match = _matchHierarchy(path);
  if (match == null) return null;
  final (hierarchy, params, _) = match;
  if (!hierarchy.entity ||
      !hierarchy.ancestors.any(_teamScopedAncestors.contains)) {
    return null;
  }
  return params['teamSlug'];
}

(_DeepLinkHierarchy, Map<String, String>, String)? _matchHierarchy(
  String path,
) {
  final barePath = path.split('?').first;
  for (final hierarchy in _deepLinkHierarchies) {
    for (final entry in hierarchy.patterns.entries) {
      final params = _matchPattern(entry.value, barePath);
      if (params != null) return (hierarchy, params, entry.key);
    }
  }
  return null;
}

/// Paths considered "auth-adjacent" — visits to these skip the
/// `not authenticated → /login` redirect. Includes every locale variant.
final Set<String> _authAdjacentPaths = <String>{
  ...PathVariants.login().values,
  ...PathVariants.register().values,
  ...PathVariants.verifyEmail().values,
  ...PathVariants.forgotPassword().values,
  ...PathVariants.resetPassword().values,
  ...PathVariants.privacy().values,
  ...PathVariants.terms().values,
  ...PathVariants.apps().values,
  // Qui invite, et à quoi, se lit avant de se connecter (MOB-179).
  ...PathVariants.invitation().values,
  // De même pour le lien d'invitation d'une équipe (API-340).
  ...PathVariants.teamJoin().values,
};

final Set<String> _loginPaths = PathVariants.login().values.toSet();

/// `/oauth/authorize` avec `prompt=none`, `prompt=login` ou `max_age` : la
/// page s'ouvre **sans session** — elle répond elle-même sans rien demander
/// (`OFFER_RETURN`, `login_required`, docs/LEDGER_*.md API-270, MOB-248), ou
/// connecte elle-même, une seule fois (docs/LEDGER_*.md API-275). Ni
/// `openDeepLink` ni `redirect` ne renvoient ce lien vers la connexion.
final Set<String> _oauthAuthorizePaths = PathVariants.oauthAuthorize().values
    .toSet();

bool opensOAuthSignedOut(Uri uri) =>
    _oauthAuthorizePaths.contains(uri.path) &&
    OAuthConsentRequest.handlesOwnSignIn(uri.queryParametersAll);

bool isAuthAdjacent(String location) {
  // Les galeries de debug s'ouvrent sans session ; la branche disparaît d'une
  // version livrée (`kDebugMode` est une constante).
  if (kDebugMode && isDevLocation(location)) return true;
  for (final p in _authAdjacentPaths) {
    if (location == p ||
        location.startsWith('$p?') ||
        location.startsWith('$p/')) {
      return true;
    }
  }
  return false;
}

/// Opens [path] with its ancestor stack ([ancestorsForDeepLink]) underneath, so
/// back walks the logical hierarchy instead of closing the app. The query string
/// travels with the target (`/garmin?code=…`). [teamAccessible] false leaves
/// the team's own pages out of the stack (docs/LEDGER_*.md MOB-137).
void openWithHierarchy(
  GoRouter router,
  String path, {
  bool teamAccessible = true,
}) {
  // Une feuille, un dialogue ou un écran posé à la main (« Fichier reçu »)
  // n'est pas une page du routeur : il resterait devant celle que le lien
  // ouvre (docs/LEDGER_*.md MOB-146, MOB-191).
  router.routerDelegate.navigatorKey.currentState?.popUntil(
    (Route<dynamic> route) => route.isFirst || route.settings is Page,
  );
  final ancestors = ancestorsForDeepLink(path, teamAccessible: teamAccessible);
  if (ancestors.isEmpty) {
    router.go(path);
    return;
  }
  router.go(ancestors.first);
  for (final p in ancestors.skip(1)) {
    router.push(p);
  }
  router.push(path);
}

/// [openWithHierarchy], après avoir demandé à [teamAccess] si l'équipe d'une
/// entité liée se consulte (docs/LEDGER_*.md MOB-137). Le lien d'une sortie
/// publique d'une équipe privée, ouvert par quelqu'un qui n'en est pas
/// membre, ne reconstruit donc pas dessous une page d'équipe qui ne dirait
/// que « Équipe indisponible » : le retour mène à l'onglet Équipes. Sans
/// [teamAccess], ou pour un lien qui n'est pas celui d'une entité, la pile
/// complète, sans attente.
///
/// [unsavedForms] protège une saisie en cours (docs/LEDGER_*.md MOB-294) : la
/// question « Abandonner les modifications ? » se pose **après** la sonde, pour
/// que l'ouverture suive la réponse, et **avant** [openWithHierarchy], dont le
/// `popUntil` fermerait déjà le planificateur ou l'éditeur riche. Refuser
/// laisse tout en place et ignore le lien. Sans formulaire modifié ni
/// enregistrement en cours, rien n'est attendu.
///
/// [onOpening] est appelé juste avant l'ouverture, donc jamais si la personne
/// garde sa saisie ni si l'ouverture est abandonnée.
Future<void> openWithTeamAwareHierarchy(
  GoRouter router,
  String path, {
  TeamAccessProbe? teamAccess,
  UnsavedForms? unsavedForms,
  void Function()? onOpening,
}) async {
  final int generation = ++_teamAwareOpenGeneration;

  Future<void> open({bool teamAccessible = true}) async {
    if (unsavedForms != null && !unsavedForms.isClear) {
      final bool mayLeave = await unsavedForms.mayLeave();
      // Un lien plus récent a partagé la même réponse : c'est lui qui s'ouvre.
      if (!mayLeave || generation != _teamAwareOpenGeneration) return;
    }
    onOpening?.call();
    openWithHierarchy(router, path, teamAccessible: teamAccessible);
  }

  final String? teamSlug = teamAccess == null
      ? null
      : deepLinkEntityTeamSlug(path);
  if (teamAccess == null || teamSlug == null) {
    await open();
    return;
  }
  if (unsavedForms != null && !unsavedForms.isClear) {
    // Un enregistrement qui réussit quitte l'éditeur : fini pendant la sonde,
    // il passerait pour une navigation de la personne et ferait perdre le lien.
    await unsavedForms.whenIdle();
    if (generation != _teamAwareOpenGeneration) return;
  }
  final Uri before = router.routerDelegate.currentConfiguration.uri;
  final bool teamAccessible = await teamAccess(teamSlug);
  // La question peut prendre jusqu'à [kTeamAccessProbeTimeout]. Un lien plus
  // récent, ou une navigation faite entre-temps, l'emporte : ouvrir celui-ci
  // maintenant effacerait ce que la personne regarde déjà.
  if (generation != _teamAwareOpenGeneration ||
      router.routerDelegate.currentConfiguration.uri != before) {
    return;
  }
  await open(teamAccessible: teamAccessible);
}

/// Le rang du dernier lien confié à [openWithTeamAwareHierarchy] : un lien dont
/// la réponse arrive après celle d'un plus récent est abandonné.
int _teamAwareOpenGeneration = 0;

/// Ouvre un lien profond — web, QR code, notification — une fois l'app
/// navigable.
///
/// Hors session, un lien vers une page protégée n'est pas perdu : il est gardé
/// dans [pending] et l'app passe par la connexion, qui le reprend
/// ([resumeAfterSignIn]). Le mémoriser ici plutôt que dans `redirect` est
/// délibéré : la redirection voit aussi l'écran quitté par une déconnexion, qui
/// se rejouerait alors pour le membre suivant. Une page ouverte sans session
/// (connexion, CGU, apps…) s'ouvre directement et n'est jamais mise en attente.
///
/// [teamAccess] dit si l'équipe d'une entité liée se consulte, pour la pile
/// ([openWithTeamAwareHierarchy]), et [unsavedForms] si une saisie en cours
/// demande d'abord confirmation.
Future<void> openDeepLink(
  GoRouter router,
  String rawPath, {
  required bool signedIn,
  required PendingSignInLink pending,
  TeamAccessProbe? teamAccess,
  UnsavedForms? unsavedForms,
}) async {
  // Une carte plein écran du site : l'app ouvre la fiche, qui montre la même.
  final path = appLocationFor(rawPath);
  // Une page du site que le manifeste Android n'a pas su exclure : au
  // navigateur, sans session requise ni pile touchée (docs/LEDGER_*.md MOB-59).
  if (isSitePageLocation(path)) {
    unawaited(openWebPage(path));
    return;
  }
  if (!signedIn && opensOAuthSignedOut(Uri.parse(path))) {
    // Sans ancêtres : l'accueil posé dessous serait redirigé vers la
    // connexion, et la redirection relancée par la connexion faite sur la page
    // l'emporterait avec son ticket (docs/LEDGER_*.md API-275).
    router.go(path);
    return;
  }
  if (!signedIn && !isAuthAdjacent(path)) {
    pending.location = path;
    router.go(Paths.login());
    return;
  }
  await openWithTeamAwareHierarchy(
    router,
    path,
    teamAccess: teamAccess,
    unsavedForms: unsavedForms,
  );
}

/// Où aller une fois connecté — mot de passe, passkey, vérification de
/// l'e-mail, réinitialisation : le lien ouvert hors session s'il y en a un,
/// avec ses ancêtres comme tout lien profond, sinon l'accueil. Le lien est
/// consommé : il ne sert qu'une fois. [pending] sait quand la reprise est finie
/// ([PendingSignInLink.whenSettled]).
Future<void> resumeAfterSignIn(
  GoRouter router,
  PendingSignInLink pending, {
  TeamAccessProbe? teamAccess,
}) => pending.resuming(() async {
  final location = pending.take();
  if (location == null) {
    router.go(Paths.home());
    return;
  }
  await openWithTeamAwareHierarchy(router, location, teamAccess: teamAccess);
});

/// [resumeAfterSignIn] depuis une page de l'authentification.
void goAfterSignIn(WidgetRef ref) => unawaited(
  resumeAfterSignIn(
    ref.read(routerProvider),
    ref.read(pendingSignInLinkProvider),
    teamAccess: ref.read(teamAccessProbeProvider),
  ),
);

/// Register one [GoRoute] per unique locale variant of [variants].
/// [asPage] wraps the child in a [NoTransitionPage] (required for shell children
/// so tab switches don't animate); every other page is a [materialPage].
List<GoRoute> _perLocale(
  Map<String, String> variants,
  Widget Function(BuildContext, GoRouterState) builder, {
  bool asPage = false,
}) {
  final seen = <String>{};
  final routes = <GoRoute>[];
  for (final path in variants.values) {
    if (!seen.add(path)) continue;
    routes.add(
      GoRoute(
        path: path,
        pageBuilder: asPage
            ? (ctx, st) => NoTransitionPage(child: builder(ctx, st))
            : materialPage(builder),
      ),
    );
  }
  return routes;
}

/// « Confidentialité » et, imbriquée dessous, « Personnes bloquées » — son
/// adresse prolonge la sienne (`/profil/vie-privee/bloques`). Ouverte par `go`
/// (un lien froid, la boîte de réception), la liste trouve donc
/// « Confidentialité » sous elle : son retour suit la même hiérarchie que le
/// fil d'Ariane du site, sans repli à part.
List<GoRoute> _profilePrivacyRoutes() {
  final seen = <String>{};
  final routes = <GoRoute>[];
  for (final MapEntry<String, String> entry
      in PathVariants.profilePrivacy().entries) {
    if (!seen.add(entry.value)) continue;
    final blocked = PathVariants.blockedUsers()[entry.key]!;
    assert(
      blocked.startsWith('${entry.value}/'),
      'Expected "$blocked" to start with "${entry.value}/"',
    );
    routes.add(
      GoRoute(
        path: entry.value,
        pageBuilder: materialPage((ctx, st) => const ProfilePrivacyPage()),
        routes: [
          GoRoute(
            path: blocked.substring(entry.value.length + 1),
            pageBuilder: materialPage((ctx, st) => const BlockedUsersPage()),
          ),
        ],
      ),
    );
  }
  return routes;
}

String _underTeam(
  Map<String, String> variants,
  String locale,
  String teamBase,
) {
  final full = variants[locale]!;
  assert(
    full.startsWith('$teamBase/'),
    'Expected "$full" to start with "$teamBase/"',
  );
  return full.substring(teamBase.length + 1);
}

/// La page d'une équipe sur la section que l'adresse demande.
Widget _teamPage(GoRouterState state, TeamSectionTarget target) => TeamHomePage(
  teamSlug: state.pathParameters['teamSlug']!,
  section: target.kind,
  agendaType: target.type,
  agendaScope: target.scope,
  agendaView: target.view,
  // `?map=z/lat/lon` : la carte de la section Parcours s'ouvre là, comme le
  // lien `…/parcours/carte?map=` du site qui y mène (`appParent`).
  routesMapView: target.kind == TeamSectionKind.routes
      ? mapViewFromQuery(state.uri.queryParameters)
      : null,
  routesMapStyle: routesMapStyleFromQuery(state.uri.queryParameters),
);

/// Build the team subtree for a single locale, grafted under the Teams branch.
/// Segments are derived from [PathVariants] so no hand-maintained segment map
/// is needed — which is why moving the tree from its own shell to a branch did
/// not change a single URL.
GoRoute _teamTree(String locale) {
  final teamBase = PathVariants.team(':teamSlug')[locale]!;

  /// Every section of a team is the **same page** with another section: one
  /// owner of the team's loading and error state, and a row of sections that
  /// is content rather than a second navigation bar.
  GoRoute section(
    Map<String, String> variants,
    TeamSectionTarget Function(Map<String, String> query) target,
  ) => GoRoute(
    path: _underTeam(variants, locale, teamBase),
    pageBuilder: (context, state) => NoTransitionPage(
      child: _teamPage(state, target(state.uri.queryParameters)),
    ),
  );

  TeamSectionTarget plain(TeamSectionKind kind) =>
      (kind: kind, type: null, scope: AgendaScope.all, view: AgendaView.cards);

  return GoRoute(
    path: teamBase,
    // L'adresse nue d'une équipe : le tableau de bord, pour tout le monde
    // (ledger `API-86`). Les adresses de l'ancien fil (`?tab=publications`,
    // `?type=`, `?w=`) mènent à l'Agenda ou aux Publications, comme au site —
    // voir `resolveTeamRootSection`.
    pageBuilder: (context, state) => NoTransitionPage(
      child: _teamPage(
        state,
        resolveTeamRootSection(state.uri.queryParameters),
      ),
    ),
    routes: [
      section(
        PathVariants.routes(':teamSlug'),
        (_) => plain(TeamSectionKind.routes),
      ),
      section(
        PathVariants.teamAds(':teamSlug'),
        (_) => plain(TeamSectionKind.ads),
      ),
      section(
        PathVariants.teamAbout(':teamSlug'),
        (_) => plain(TeamSectionKind.about),
      ),
      section(
        PathVariants.teamMembers(':teamSlug'),
        (_) => plain(TeamSectionKind.members),
      ),
      // L'Agenda (sorties et voyages) et les Publications (ledger `MOB-60`).
      section(PathVariants.teamAgenda(':teamSlug'), agendaTarget),
      section(
        PathVariants.teamPosts(':teamSlug'),
        (_) => plain(TeamSectionKind.posts),
      ),
      // `teamCalendar` reste au contrat : c'est l'Agenda en vue Calendrier.
      section(
        PathVariants.teamCalendar(':teamSlug'),
        (Map<String, String> query) =>
            agendaTarget(query, view: AgendaView.calendar),
      ),
      // Les anciens onglets « Sorties » et « Voyages » du site (ledger
      // `WEB-64`), redirigés vers l'Agenda au site : l'app ouvre l'Agenda, sur
      // les voyages pour le second. Sans eux, les motifs de lien profond de
      // l'équipe les capteraient et le lien finirait sur la page d'erreur.
      section(PathVariants.teamRides(':teamSlug'), agendaTarget),
      section(
        PathVariants.teamTrips(':teamSlug'),
        (Map<String, String> query) =>
            agendaTarget(query, type: PublicationType.trip),
      ),
      GoRoute(
        path: _underTeam(
          PathVariants.teamPage(':teamSlug', ':pageSlug'),
          locale,
          teamBase,
        ),
        pageBuilder: materialPage(
          (context, state) => TeamCustomPage(
            teamSlug: state.pathParameters['teamSlug']!,
            pageSlug: state.pathParameters['pageSlug']!,
          ),
        ),
      ),
      // Avant le détail : `…/parcours/nouveau` est aussi le parcours de slug
      // `nouveau`, et c'est l'éditeur qui est visé (ledger `MOB-79`).
      GoRoute(
        path: _underTeam(PathVariants.routeNew(':teamSlug'), locale, teamBase),
        parentNavigatorKey: _rootNavigatorKey,
        // Une proposition du générateur arrive en `extra` (docs/LEDGER_*.md
        // MOB-154) ; un lien n'en porte pas, l'éditeur s'ouvre vide.
        pageBuilder: materialPage(
          (context, state) => RouteEditorPage(
            teamSlug: state.pathParameters['teamSlug']!,
            // « Importer un GPX » du bouton « Créer » de la liste.
            pickGpx:
                state.uri.queryParameters[kRouteEditGpxQuery] ==
                kRouteNewGpxImport,
            // « Tracer sur la carte » du bouton « Créer ».
            draw: state.uri.queryParameters.containsKey(kRouteNewDrawQuery),
            generated: state.extra is GeneratedHandoff
                ? state.extra! as GeneratedHandoff
                : null,
          ),
        ),
      ),
      // Le générateur de parcours (docs/LEDGER_*.md MOB-154), avant le détail
      // pour la même raison que la création.
      GoRoute(
        path: _underTeam(
          PathVariants.routeGenerate(':teamSlug'),
          locale,
          teamBase,
        ),
        parentNavigatorKey: _rootNavigatorKey,
        // Les réglages d'une retouche (docs/LEDGER_*.md MOB-186) ; un lien
        // ouvre l'écran avec ses réglages par défaut.
        pageBuilder: materialPage(
          (context, state) => RouteGeneratorPage(
            teamSlug: state.pathParameters['teamSlug']!,
            initialSettings: state.extra is GeneratorSettings
                ? state.extra! as GeneratorSettings
                : null,
          ),
        ),
      ),
      GoRoute(
        path: _underTeam(
          PathVariants.route(':teamSlug', ':routeSlug'),
          locale,
          teamBase,
        ),
        parentNavigatorKey: _rootNavigatorKey,
        pageBuilder: materialPage(
          (context, state) => RouteDetailPage(
            teamSlug: state.pathParameters['teamSlug']!,
            routeSlug: state.pathParameters['routeSlug']!,
            // Le même `?montee=N` que le site : le lien partagé ouvre le détail
            // d'une montée des deux côtés (docs/LEDGER_*.md MOB-264).
            initialClimb: int.tryParse(
              state.uri.queryParameters['montee'] ?? '',
            ),
          ),
        ),
        routes: [_routeEditRoute(locale)],
      ),
      // « Gestion de l'équipe », plein écran : le hub des écrans
      // d'administration (ledger `MOB-165`).
      GoRoute(
        path: _underTeam(PathVariants.teamAdmin(':teamSlug'), locale, teamBase),
        parentNavigatorKey: _rootNavigatorKey,
        pageBuilder: materialPage(
          (context, state) =>
              TeamAdminPage(teamSlug: state.pathParameters['teamSlug']!),
        ),
        routes: [
          _teamSettingsRoute(locale),
          _teamAdminMembersRoute(locale),
          _teamAdminPlacesRoute(locale),
          _teamAdminReportsRoute(locale),
          _teamAdminTagsRoute(locale),
          _teamAdminPagesRoute(locale),
        ],
      ),
      // Les modèles de sortie : la liste, et dessous son formulaire de
      // création et de modification (ledger `MOB-78`).
      GoRoute(
        path: _underTeam(
          PathVariants.rideTemplates(':teamSlug'),
          locale,
          teamBase,
        ),
        parentNavigatorKey: _rootNavigatorKey,
        pageBuilder: materialPage(
          (context, state) =>
              RideTemplateListPage(teamSlug: state.pathParameters['teamSlug']!),
        ),
        routes: [_rideTemplateNewRoute(locale), _rideTemplateEditRoute(locale)],
      ),
      // Avant le détail : `…/sorties/nouvelle` est aussi la sortie de slug
      // `nouvelle`, et c'est l'éditeur qui est visé (ledger `MOB-80`).
      GoRoute(
        path: _underTeam(PathVariants.rideNew(':teamSlug'), locale, teamBase),
        parentNavigatorKey: _rootNavigatorKey,
        pageBuilder: materialPage(
          (context, state) => RideEditorPage(
            teamSlug: state.pathParameters['teamSlug']!,
            templateSlug: state.uri.queryParameters['template'],
          ),
        ),
      ),
      GoRoute(
        path: _underTeam(
          PathVariants.ride(':teamSlug', ':rideSlug'),
          locale,
          teamBase,
        ),
        parentNavigatorKey: _rootNavigatorKey,
        pageBuilder: materialPage(
          (context, state) => RideDetailPage(
            teamSlug: state.pathParameters['teamSlug']!,
            rideSlug: state.pathParameters['rideSlug']!,
            showAll: state.uri.queryParameters['vue'] == kRideAllGroupsView,
            scrollToWeather:
                state.uri.queryParameters['tab'] == kRideGroupWeatherTab,
            // Le même `?montee=N` que la fiche d'un parcours ; sur l'adresse nue
            // d'une sortie à plusieurs groupes il est ignoré, le site réécrit
            // l'adresse avec le groupe (ledger `MOB-266`).
            initialClimb: int.tryParse(
              state.uri.queryParameters['montee'] ?? '',
            ),
          ),
        ),
        routes: [_rideGroupRoute(locale), _rideEditRoute(locale)],
      ),
      // Avant le détail : `…/articles/nouveau` est aussi la publication de
      // slug `nouveau`, et c'est l'éditeur qui est visé (ledger `MOB-164`).
      GoRoute(
        path: _underTeam(PathVariants.postNew(':teamSlug'), locale, teamBase),
        parentNavigatorKey: _rootNavigatorKey,
        pageBuilder: materialPage(
          (context, state) =>
              PostEditorPage(teamSlug: state.pathParameters['teamSlug']!),
        ),
      ),
      GoRoute(
        path: _underTeam(
          PathVariants.post(':teamSlug', ':postSlug'),
          locale,
          teamBase,
        ),
        parentNavigatorKey: _rootNavigatorKey,
        routes: [_postEditRoute(locale)],
        pageBuilder: materialPage(
          (context, state) => PostDetailPage(
            teamSlug: state.pathParameters['teamSlug']!,
            postSlug: state.pathParameters['postSlug']!,
            // Les voisins viennent du fil déjà chargé et voyagent dans `extra`,
            // hors de l'URL : ils n'appartiennent pas à l'identité de la
            // publication, et un lien partagé n'en a donc aucun.
            neighbours: state.extra is PostNeighbours
                ? state.extra! as PostNeighbours
                : null,
          ),
        ),
      ),
      // Avant le détail : `…/annonces/nouvelle` est aussi l'annonce de slug
      // `nouvelle`, et c'est l'éditeur qui est visé (ledger `MOB-158`).
      GoRoute(
        path: _underTeam(PathVariants.adNew(':teamSlug'), locale, teamBase),
        parentNavigatorKey: _rootNavigatorKey,
        pageBuilder: materialPage(
          (context, state) =>
              AdEditorPage(teamSlug: state.pathParameters['teamSlug']!),
        ),
      ),
      GoRoute(
        path: _underTeam(
          PathVariants.ad(':teamSlug', ':adSlug'),
          locale,
          teamBase,
        ),
        parentNavigatorKey: _rootNavigatorKey,
        routes: [_adEditRoute(locale)],
        pageBuilder: materialPage(
          (context, state) => AdDetailPage(
            teamSlug: state.pathParameters['teamSlug']!,
            adSlug: state.pathParameters['adSlug']!,
          ),
        ),
      ),
      // Avant le détail : `…/voyages/nouveau` est aussi le voyage de slug
      // `nouveau`, et c'est l'éditeur qui est visé (ledger `MOB-162`).
      GoRoute(
        path: _underTeam(PathVariants.tripNew(':teamSlug'), locale, teamBase),
        parentNavigatorKey: _rootNavigatorKey,
        pageBuilder: materialPage(
          (context, state) =>
              TripEditorPage(teamSlug: state.pathParameters['teamSlug']!),
        ),
      ),
      _tripShellRoute(locale, teamBase),
    ],
  );
}

/// Les paramètres de l'équipe, sous le hub « Gestion de l'équipe » : `go` vers
/// eux reconstruit le hub dessous (ledger `MOB-166`).
GoRoute _teamSettingsRoute(String locale) {
  final hubBase = PathVariants.teamAdmin(':teamSlug')[locale]!;
  return GoRoute(
    path: _underTeam(PathVariants.teamSettings(':teamSlug'), locale, hubBase),
    parentNavigatorKey: _rootNavigatorKey,
    pageBuilder: materialPage(
      (context, state) =>
          TeamEditorPage(teamSlug: state.pathParameters['teamSlug']!),
    ),
  );
}

/// La gestion des membres, sous le hub (ledger `MOB-167`). `?invite=1` ouvre
/// la feuille d'invitation avec l'écran.
GoRoute _teamAdminMembersRoute(String locale) {
  final hubBase = PathVariants.teamAdmin(':teamSlug')[locale]!;
  return GoRoute(
    path: _underTeam(
      PathVariants.teamAdminMembers(':teamSlug'),
      locale,
      hubBase,
    ),
    parentNavigatorKey: _rootNavigatorKey,
    pageBuilder: materialPage(
      (context, state) => TeamAdminMembersPage(
        teamSlug: state.pathParameters['teamSlug']!,
        openInvite: state.uri.queryParameters['invite'] == '1',
      ),
    ),
  );
}

/// Les lieux de l'équipe, sous le hub (ledger `MOB-168`).
GoRoute _teamAdminPlacesRoute(String locale) {
  final hubBase = PathVariants.teamAdmin(':teamSlug')[locale]!;
  return GoRoute(
    path: _underTeam(
      PathVariants.teamAdminPlaces(':teamSlug'),
      locale,
      hubBase,
    ),
    parentNavigatorKey: _rootNavigatorKey,
    pageBuilder: materialPage(
      (context, state) =>
          TeamPlacesPage(teamSlug: state.pathParameters['teamSlug']!),
    ),
  );
}

/// La file de signalements de l'équipe, sous le hub (ledger `MOB-168`) : la
/// notification `CONTENT_REPORTED` y mène.
GoRoute _teamAdminReportsRoute(String locale) {
  final hubBase = PathVariants.teamAdmin(':teamSlug')[locale]!;
  return GoRoute(
    path: _underTeam(
      PathVariants.teamAdminReports(':teamSlug'),
      locale,
      hubBase,
    ),
    parentNavigatorKey: _rootNavigatorKey,
    pageBuilder: materialPage(
      (context, state) =>
          TeamReportsPage(teamSlug: state.pathParameters['teamSlug']!),
    ),
  );
}

/// Les tags de l'équipe, sous le hub (ledger `MOB-169`). `?type=` ouvre le
/// type de contenu nommé, comme au site.
GoRoute _teamAdminTagsRoute(String locale) {
  final hubBase = PathVariants.teamAdmin(':teamSlug')[locale]!;
  return GoRoute(
    path: _underTeam(PathVariants.teamAdminTags(':teamSlug'), locale, hubBase),
    parentNavigatorKey: _rootNavigatorKey,
    pageBuilder: materialPage(
      (context, state) => TeamTagsAdminPage(
        teamSlug: state.pathParameters['teamSlug']!,
        type: state.uri.queryParameters['type'],
      ),
    ),
  );
}

/// Les pages personnalisées de l'équipe, sous le hub (ledger `MOB-169`).
GoRoute _teamAdminPagesRoute(String locale) {
  final hubBase = PathVariants.teamAdmin(':teamSlug')[locale]!;
  return GoRoute(
    path: _underTeam(PathVariants.teamAdminPages(':teamSlug'), locale, hubBase),
    parentNavigatorKey: _rootNavigatorKey,
    pageBuilder: materialPage(
      (context, state) =>
          TeamPagesAdminPage(teamSlug: state.pathParameters['teamSlug']!),
    ),
    // `nouvelle` avant `:pageSlug/modifier`, comme les autres éditeurs.
    routes: [_teamAdminPageNewRoute(locale), _teamAdminPageEditRoute(locale)],
  );
}

/// L'éditeur d'une nouvelle page, sous la liste des pages : ouvert par un
/// lien, la liste se reconstruit dessous et l'enregistrement y revient
/// (ledger `MOB-169`).
GoRoute _teamAdminPageNewRoute(String locale) {
  final listBase = PathVariants.teamAdminPages(':teamSlug')[locale]!;
  return GoRoute(
    path: _underTeam(
      PathVariants.teamAdminPageNew(':teamSlug'),
      locale,
      listBase,
    ),
    parentNavigatorKey: _rootNavigatorKey,
    pageBuilder: materialPage(
      (context, state) =>
          TeamPageEditorPage(teamSlug: state.pathParameters['teamSlug']!),
    ),
  );
}

/// L'éditeur d'une page existante, sous la liste des pages (ledger
/// `MOB-169`).
GoRoute _teamAdminPageEditRoute(String locale) {
  final listBase = PathVariants.teamAdminPages(':teamSlug')[locale]!;
  return GoRoute(
    path: _underTeam(
      PathVariants.teamAdminPageEdit(':teamSlug', ':pageSlug'),
      locale,
      listBase,
    ),
    parentNavigatorKey: _rootNavigatorKey,
    pageBuilder: materialPage(
      (context, state) => TeamPageEditorPage(
        teamSlug: state.pathParameters['teamSlug']!,
        pageSlug: state.pathParameters['pageSlug'],
      ),
    ),
  );
}

/// Le formulaire d'un nouveau modèle, sous la liste des modèles : ouvert par un
/// lien, la liste se reconstruit dessous et l'enregistrement y revient (ledger
/// `MOB-78`).
GoRoute _rideTemplateNewRoute(String locale) {
  final listBase = PathVariants.rideTemplates(':teamSlug')[locale]!;
  return GoRoute(
    path: _underTeam(
      PathVariants.rideTemplateNew(':teamSlug'),
      locale,
      listBase,
    ),
    parentNavigatorKey: _rootNavigatorKey,
    pageBuilder: materialPage(
      (context, state) =>
          RideTemplateEditorPage(teamSlug: state.pathParameters['teamSlug']!),
    ),
  );
}

/// Le formulaire d'un modèle existant, sous la liste des modèles (ledger
/// `MOB-78`).
GoRoute _rideTemplateEditRoute(String locale) {
  final listBase = PathVariants.rideTemplates(':teamSlug')[locale]!;
  return GoRoute(
    path: _underTeam(
      PathVariants.rideTemplateEdit(':teamSlug', ':templateSlug'),
      locale,
      listBase,
    ),
    parentNavigatorKey: _rootNavigatorKey,
    pageBuilder: materialPage(
      (context, state) => RideTemplateEditorPage(
        teamSlug: state.pathParameters['teamSlug']!,
        templateSlug: state.pathParameters['templateSlug'],
      ),
    ),
  );
}

/// L'éditeur d'une sortie, sous son détail : ouvert par un lien, la fiche se
/// reconstruit dessous et l'enregistrement y revient (ledger `MOB-80`).
GoRoute _rideEditRoute(String locale) {
  final rideBase = PathVariants.ride(':teamSlug', ':rideSlug')[locale]!;
  return GoRoute(
    path: _underTeam(
      PathVariants.rideEdit(':teamSlug', ':rideSlug'),
      locale,
      rideBase,
    ),
    parentNavigatorKey: _rootNavigatorKey,
    pageBuilder: materialPage(
      (context, state) => RideEditorPage(
        teamSlug: state.pathParameters['teamSlug']!,
        rideSlug: state.pathParameters['rideSlug']!,
      ),
    ),
  );
}

/// L'éditeur d'une annonce, sous son écran : ouvert par un lien, l'écran se
/// reconstruit dessous et l'enregistrement y revient (ledger `MOB-158`).
GoRoute _adEditRoute(String locale) {
  final adBase = PathVariants.ad(':teamSlug', ':adSlug')[locale]!;
  return GoRoute(
    path: _underTeam(
      PathVariants.adEdit(':teamSlug', ':adSlug'),
      locale,
      adBase,
    ),
    parentNavigatorKey: _rootNavigatorKey,
    pageBuilder: materialPage(
      (context, state) => AdEditorPage(
        teamSlug: state.pathParameters['teamSlug']!,
        adSlug: state.pathParameters['adSlug']!,
      ),
    ),
  );
}

/// L'éditeur d'une publication, sous son écran : ouvert par un lien, l'écran
/// se reconstruit dessous et l'enregistrement y revient (ledger `MOB-164`).
GoRoute _postEditRoute(String locale) {
  final postBase = PathVariants.post(':teamSlug', ':postSlug')[locale]!;
  return GoRoute(
    path: _underTeam(
      PathVariants.postEdit(':teamSlug', ':postSlug'),
      locale,
      postBase,
    ),
    parentNavigatorKey: _rootNavigatorKey,
    pageBuilder: materialPage(
      (context, state) => PostEditorPage(
        teamSlug: state.pathParameters['teamSlug']!,
        postSlug: state.pathParameters['postSlug']!,
      ),
    ),
  );
}

/// Les écrans des outils GPX (docs/LEDGER_*.md MOB-178), une arborescence
/// par langue : l'accueil, et sous lui « Mes fichiers », la création, puis la
/// fiche d'un aperçu et, sous elle, sa carte plein écran et sa modification.
/// Les segments fixes (`mes-fichiers`, `nouveau`, `carte`) passent **avant**
/// `{previewId}` : la première route qui
/// correspond l'emporte, et un identifiant n'est jamais l'un d'eux.
List<GoRoute> _gpxToolsRoutes() {
  final seen = <String>{};
  final routes = <GoRoute>[];
  for (final String locale in PathVariants.gpxTools().keys) {
    final String base = PathVariants.gpxTools()[locale]!;
    if (!seen.add(base)) continue;
    final String viewBase = PathVariants.gpxToolsView(':previewId')[locale]!;
    routes.add(
      GoRoute(
        path: base,
        pageBuilder: materialPage((context, state) => const GpxToolsPage()),
        routes: [
          GoRoute(
            path: _underTeam(PathVariants.gpxToolsList(), locale, base),
            pageBuilder: materialPage(
              (context, state) => const MyGpxPreviewsPage(),
            ),
          ),
          GoRoute(
            path: _underTeam(PathVariants.gpxToolsNew(), locale, base),
            pageBuilder: materialPage(
              (context, state) => const GpxPreviewEditorPage(),
            ),
          ),
          GoRoute(
            path: _underTeam(PathVariants.gpxToolsBlankMap(), locale, base),
            pageBuilder: materialPage(
              (context, state) => GpxBlankMapPage(
                initialView: mapViewFromQuery(state.uri.queryParameters),
              ),
            ),
          ),
          GoRoute(
            path: _underTeam(
              PathVariants.gpxToolsView(':previewId'),
              locale,
              base,
            ),
            pageBuilder: materialPage(
              (context, state) =>
                  GpxPreviewPage(previewId: state.pathParameters['previewId']!),
            ),
            routes: [
              GoRoute(
                path: _underTeam(
                  PathVariants.gpxToolsMap(':previewId'),
                  locale,
                  viewBase,
                ),
                pageBuilder: materialPage(
                  (context, state) => GpxPreviewMapPage(
                    previewId: state.pathParameters['previewId']!,
                  ),
                ),
              ),
              GoRoute(
                path: _underTeam(
                  PathVariants.gpxToolsEdit(':previewId'),
                  locale,
                  viewBase,
                ),
                pageBuilder: materialPage(
                  (context, state) => GpxPreviewEditorPage(
                    previewId: state.pathParameters['previewId']!,
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
  return routes;
}

/// L'éditeur d'un parcours, sous sa fiche : ouvert par un lien, la fiche se
/// reconstruit dessous et l'enregistrement y revient (ledger `MOB-79`).
/// `?gpx=replace` fait ouvrir le sélecteur de fichier dès l'ouverture.
GoRoute _routeEditRoute(String locale) {
  final routeBase = PathVariants.route(':teamSlug', ':routeSlug')[locale]!;
  return GoRoute(
    path: _underTeam(
      PathVariants.routeEdit(':teamSlug', ':routeSlug'),
      locale,
      routeBase,
    ),
    parentNavigatorKey: _rootNavigatorKey,
    pageBuilder: materialPage(
      (context, state) => RouteEditorPage(
        teamSlug: state.pathParameters['teamSlug']!,
        routeSlug: state.pathParameters['routeSlug']!,
        pickGpx:
            state.uri.queryParameters[kRouteEditGpxQuery] ==
            kRouteEditGpxReplace,
        // Une retouche choisie avec « Modifier » (docs/LEDGER_*.md MOB-185).
        generated: state.extra is GeneratedHandoff
            ? state.extra! as GeneratedHandoff
            : null,
      ),
    ),
  );
}

/// Le lien d'un groupe de sortie, sous le détail de la sortie (ledgers
/// `MOB-67`, `MOB-244`) : la page de la sortie, ouverte sur la vue de ce
/// groupe — il n'a plus de page à lui. `?tab=weather`, hors contrat, reste
/// toléré et la fait défiler jusqu'à sa section Météo ; toute autre valeur de
/// `?tab=` (`participants`, `overview`) est ignorée.
GoRoute _rideGroupRoute(String locale) {
  final rideBase = PathVariants.ride(':teamSlug', ':rideSlug')[locale]!;
  return GoRoute(
    path: _underTeam(
      PathVariants.rideGroup(':teamSlug', ':rideSlug', ':groupId'),
      locale,
      rideBase,
    ),
    parentNavigatorKey: _rootNavigatorKey,
    pageBuilder: materialPage(
      (context, state) => RideDetailPage(
        teamSlug: state.pathParameters['teamSlug']!,
        rideSlug: state.pathParameters['rideSlug']!,
        groupId: state.pathParameters['groupId']!,
        scrollToWeather:
            state.uri.queryParameters['tab'] == kRideGroupWeatherTab,
        // Le même `?montee=N` que la fiche d'un parcours (ledger `MOB-266`).
        initialClimb: int.tryParse(state.uri.queryParameters['montee'] ?? ''),
      ),
    ),
  );
}

GoRoute _tripShellRoute(String locale, String teamBase) {
  final tripBase = PathVariants.trip(':teamSlug', ':tripSlug')[locale]!;
  return GoRoute(
    path: _underTeam(
      PathVariants.trip(':teamSlug', ':tripSlug'),
      locale,
      teamBase,
    ),
    parentNavigatorKey: _rootNavigatorKey,
    pageBuilder: materialPage(
      (context, state) => TripDetailPage(
        teamSlug: state.pathParameters['teamSlug']!,
        tripSlug: state.pathParameters['tripSlug']!,
        // Ignoré sur l'adresse nue d'un voyage à plusieurs étapes : le numéro
        // y désignerait la montée d'une étape que rien ne nomme.
        initialClimb: int.tryParse(state.uri.queryParameters['montee'] ?? ''),
      ),
    ),
    routes: [
      // Le lien d'une étape, sous le voyage (ledger `MOB-261`) : la page du
      // voyage, ouverte sur la vue de cette étape — elle n'a plus de page à
      // elle. La vue est un état de la page : le retour la quitte.
      GoRoute(
        path: _underTeam(
          PathVariants.stage(':teamSlug', ':tripSlug', ':stageSlug'),
          locale,
          tripBase,
        ),
        parentNavigatorKey: _rootNavigatorKey,
        pageBuilder: materialPage(
          (context, state) => TripDetailPage(
            teamSlug: state.pathParameters['teamSlug']!,
            tripSlug: state.pathParameters['tripSlug']!,
            stageSlug: state.pathParameters['stageSlug']!,
            // Le même `?montee=N` que la fiche d'un parcours (ledger `MOB-266`).
            initialClimb: int.tryParse(
              state.uri.queryParameters['montee'] ?? '',
            ),
          ),
        ),
      ),
      // L'éditeur du voyage, sous son écran : ouvert par un lien, l'écran se
      // reconstruit dessous et l'enregistrement y revient (ledger `MOB-162`).
      GoRoute(
        path: _underTeam(
          PathVariants.tripEdit(':teamSlug', ':tripSlug'),
          locale,
          tripBase,
        ),
        parentNavigatorKey: _rootNavigatorKey,
        pageBuilder: materialPage(
          (context, state) => TripEditorPage(
            teamSlug: state.pathParameters['teamSlug']!,
            tripSlug: state.pathParameters['tripSlug']!,
          ),
        ),
      ),
    ],
  );
}

/// Built once at module load. The router provider can rebuild on auth changes;
/// caching avoids re-walking [PathVariants] and re-allocating the closures.
final List<GoRoute> _teamTreesCache = _buildTeamTrees();

List<GoRoute> _buildTeamTrees() {
  final seenBases = <String>{};
  final trees = <GoRoute>[];
  final teamBases = PathVariants.team(':teamSlug');
  for (final locale in teamBases.keys) {
    if (seenBases.add(teamBases[locale]!)) {
      trees.add(_teamTree(locale));
    }
  }
  return trees;
}

/// `/equipes?role=all`, la liste complète du web : ici, `/equipes` ne montre
/// que ses propres équipes, et l'annuaire a sa propre page.
String? redirectTeamsDirectory(Uri uri) {
  final bool isTeams = PathVariants.teams().containsValue(uri.path);
  return isTeams && uri.queryParameters['role'] == 'all'
      ? Paths.teamsDiscover()
      : null;
}

/// Provider for the app router.
///
/// The [GoRouter] is built **once**: watching auth state here would recreate it
/// on every auth change and restart the navigator from [GoRouter.initialLocation],
/// wiping the back stack the deep link handler builds at startup (see main.dart).
/// Auth changes only re-run [GoRouter.redirect], through [refreshListenable].
final routerProvider = Provider<GoRouter>((ref) {
  final authRefresh = ValueNotifier<int>(0);
  ref.listen(
    authProvider.select((s) => (s.isInitialized, s.isAuthenticated)),
    (_, _) => authRefresh.value++,
  );
  ref.onDispose(authRefresh.dispose);

  final router = GoRouter(
    navigatorKey: _rootNavigatorKey,
    // Deep links are always replayed by the handler in main.dart, which also
    // rebuilds the ancestor stack. Overriding the platform default keeps that
    // the single entry point, whatever the OS passes as initial route.
    initialLocation: Paths.home(),
    overridePlatformDefaultLocation: true,
    refreshListenable: authRefresh,
    debugLogDiagnostics: true,
    redirect: (context, state) {
      final auth = ref.read(authProvider);
      if (!auth.isInitialized) return null;

      final location = state.matchedLocation;

      if (!auth.isAuthenticated &&
          !isAuthAdjacent(location) &&
          !opensOAuthSignedOut(state.uri)) {
        return Paths.login();
      }

      if (auth.isAuthenticated && _loginPaths.contains(location)) {
        return Paths.home();
      }

      return redirectTeamsDirectory(state.uri);
    },
    routes: [
      // Auth routes (outside shell)
      ..._perLocale(PathVariants.login(), (ctx, st) => const LoginPage()),
      ..._perLocale(
        PathVariants.register(),
        (ctx, st) => const LoginPage(initialRegister: true),
      ),
      ..._perLocale(
        PathVariants.verifyEmail(),
        perQuery(
          (ctx, st) => VerifyEmailPage(
            token: st.uri.queryParameters['token'],
            site: st.uri.queryParameters['site'],
          ),
        ),
      ),
      ..._perLocale(
        PathVariants.forgotPassword(),
        (ctx, st) => const ForgotPasswordPage(),
      ),
      // Le lien d'un e-mail d'invitation : son aperçu est public, la page
      // s'ouvre avec ou sans session (docs/LEDGER_*.md MOB-179).
      ..._perLocale(
        PathVariants.invitation(),
        perQuery(
          (ctx, st) => InvitationPage(token: st.uri.queryParameters['token']),
        ),
      ),
      // Le lien d'invitation d'une équipe (docs/LEDGER_*.md API-340).
      ..._perLocale(
        PathVariants.teamJoin(),
        perQuery(
          (ctx, st) => JoinLinkPage(token: st.uri.queryParameters['token']),
        ),
      ),
      ..._perLocale(
        PathVariants.resetPassword(),
        perQuery(
          (ctx, st) => ResetPasswordPage(
            token: st.uri.queryParameters['token'] ?? '',
            site: st.uri.queryParameters['site'],
          ),
        ),
      ),

      // Device verification routes (brand names, no fr variants)
      ..._perLocale(
        PathVariants.deviceVerifyGarmin(),
        perQuery(
          (ctx, st) => DeviceVerifyPage(code: st.uri.queryParameters['code']),
        ),
      ),
      ..._perLocale(
        PathVariants.deviceVerifyKaroo(),
        perQuery(
          (ctx, st) => DeviceVerifyPage(
            code: st.uri.queryParameters['code'],
            // The return of the Hammerhead OAuth (docs/LEDGER_*.md API-63).
            hammerheadStep:
                st.uri.queryParameters.containsKey('gps_connected') ||
                st.uri.queryParameters.containsKey('gps_error'),
            gpsError: st.uri.queryParameters['gps_error'],
          ),
        ),
      ),
      // Le consentement OAuth d'une application externe (docs/LEDGER_*.md
      // API-200). Pas « auth-adjacent » : on ne consent pas sans compte ; hors
      // session, le lien est gardé et rouvert après la connexion, sauf
      // [opensOAuthSignedOut].
      ..._perLocale(
        PathVariants.oauthAuthorize(),
        perQuery(
          (ctx, st) => OAuthConsentPage(query: st.uri.queryParametersAll),
        ),
      ),
      ..._perLocale(
        PathVariants.deviceHammerhead(),
        perQuery(
          (ctx, st) => DeviceVerifyPage(
            hammerheadStep: true,
            gpsError: st.uri.queryParameters['gps_error'],
          ),
        ),
      ),

      // Créer une équipe : un éditeur plein écran (docs/LEDGER_*.md MOB-165).
      // Hors du shell — une route directe d'une branche ne peut pas viser le
      // navigateur racine — et **avant** lui : `…/equipes/nouvelle` est aussi
      // l'équipe de slug `nouvelle`, et la première route qui correspond
      // l'emporte.
      ..._perLocale(
        PathVariants.teamsNew(),
        (ctx, st) => const TeamEditorPage(),
      ),

      // Les outils GPX, plein écran au-dessus du shell (docs/LEDGER_*.md
      // MOB-178) : ouverts depuis l'onglet Parcours, ils n'appartiennent à
      // aucune branche — une route directe d'une branche ne peut pas viser le
      // navigateur racine.
      ..._gpxToolsRoutes(),

      // The single navigation shell: five fixed tabs, one branch each, one
      // navigator per branch so every tab keeps its own back stack. A team is
      // content of the Teams branch, not a shell of its own — the tab bar never
      // disappears. Full-screen detail pages opt out through
      // `parentNavigatorKey: _rootNavigatorKey`.
      StatefulShellRoute.indexedStack(
        pageBuilder: (context, state, navigationShell) => materialPageOf(
          state,
          MainShell(state: state, navigationShell: navigationShell),
        ),
        branches: [
          // 0 · Home, et la boîte de réception que sa cloche ouvre. Elle vit
          // ici plutôt que sous le profil parce que `getDestinationIndex`
          // retombe sur l'accueil pour une URL qu'aucune destination ne
          // réclame : l'onglet allumé et la branche active disent alors la
          // même chose, sans règle supplémentaire.
          StatefulShellBranch(
            navigatorKey: _homeNavigatorKey,
            routes: [
              ..._perLocale(
                PathVariants.home(),
                (ctx, st) => const HomePage(),
                asPage: true,
              ),
              ..._perLocale(
                PathVariants.notifications(),
                (ctx, st) => const NotificationsPage(),
              ),
              ..._perLocale(
                PathVariants.messages(),
                (ctx, st) => const MessagesPage(),
              ),
            ],
          ),
          // 1 · Teams, and the whole team tree under it — same URLs as before,
          // only the graft point changed. `/teams/discover` is declared before
          // `/teams/:teamSlug` so the literal segment wins over the parameter.
          StatefulShellBranch(
            navigatorKey: _teamsNavigatorKey,
            routes: [
              ..._perLocale(
                PathVariants.teams(),
                (ctx, st) => const TeamsPage(),
                asPage: true,
              ),
              ..._perLocale(
                PathVariants.teamsDiscover(),
                (ctx, st) => const TeamsDiscoverPage(),
              ),
              ..._teamTreesCache,
            ],
          ),
          // 2 · Calendar
          StatefulShellBranch(
            navigatorKey: _calendarNavigatorKey,
            routes: _perLocale(
              PathVariants.calendar(),
              (ctx, st) => const CalendarPage(),
              asPage: true,
            ),
          ),
          // 3 · Explorer : routes across every team. The map comes first, so
          // it is the branch's initial location — the tab opens on it, and
          // tapping the tab again goes back to it (docs/LEDGER_*.md WEB-114).
          // The list is the same screen in its other view, a root as well: no
          // deep-link ancestor for either.
          StatefulShellBranch(
            navigatorKey: _routesNavigatorKey,
            routes: [
              ..._perLocale(
                PathVariants.allRoutesMap(),
                (ctx, st) => AllRoutesMapPage(
                  initialView: mapViewFromQuery(st.uri.queryParameters),
                ),
                asPage: true,
              ),
              ..._perLocale(
                PathVariants.allRoutes(),
                (ctx, st) => const AllRoutesPage(),
                asPage: true,
              ),
            ],
          ),
          // 4 · Profile : la vue d'ensemble, racine de l'onglet, et une
          // sous-page par sujet — les mêmes adresses que le site.
          StatefulShellBranch(
            navigatorKey: _profileNavigatorKey,
            routes: [
              ..._perLocale(
                PathVariants.profile(),
                (ctx, st) => const ProfilePage(),
                asPage: true,
              ),
              ..._perLocale(
                PathVariants.profilePreferences(),
                (ctx, st) => const ProfilePreferencesPage(),
              ),
              ..._perLocale(
                PathVariants.profileNotifications(),
                (ctx, st) => const NotificationSettingsPage(),
              ),
              ..._perLocale(
                PathVariants.profileDevices(),
                (ctx, st) => ProfileDevicesPage(
                  gpsError: st.uri.queryParameters['gps_error'],
                  fromAuthorization:
                      st.uri.queryParameters.containsKey('gps_connected') ||
                      st.uri.queryParameters.containsKey('gps_error'),
                ),
              ),
              ..._perLocale(
                PathVariants.profileSecurity(),
                (ctx, st) => const ProfileSecurityPage(),
              ),
              ..._profilePrivacyRoutes(),
              ..._perLocale(
                PathVariants.profileAccount(),
                (ctx, st) => const ProfileAccountPage(),
              ),
              ..._perLocale(
                PathVariants.profileHelp(),
                (ctx, st) => const ProfileHelpPage(),
              ),
            ],
          ),
        ],
      ),

      // Une conversation : plein écran, son champ d'écriture en bas à la place
      // de la barre d'onglets (docs/LEDGER_*.md MSG-2).
      ..._perLocale(
        PathVariants.conversation(':conversationId'),
        (ctx, st) => ConversationPage(
          key: ValueKey<String>(st.pathParameters['conversationId']!),
          conversationId: st.pathParameters['conversationId']!,
        ),
      ),

      // Companion apps page (outside shell, accessible without auth)
      ..._perLocale(PathVariants.apps(), (ctx, st) => const AppsPage()),

      // Legal pages (outside shell, accessible without auth)
      ..._perLocale(
        PathVariants.privacy(),
        (ctx, st) => const LegalPage(type: LegalPageType.privacy),
      ),
      ..._perLocale(
        PathVariants.terms(),
        (ctx, st) => const LegalPage(type: LegalPageType.terms),
      ),

      // Galeries des composants et des cartes : debug seulement (lib/dev).
      if (kDebugMode) ...devRoutes(),
    ],
    // The only screen that used to carry hard-coded French. It is also a
    // screen a user reaches by accident, so it says what happened, quotes the
    // address, and offers the one way out.
    errorPageBuilder: materialPage(
      (context, state) => Scaffold(
        appBar: PdlAppBar(title: 'errors.notFound.title'.tr()),
        body: Center(
          child: SingleChildScrollView(
            child: PdlEmptyState(
              variant: PdlEmptyVariant.notFound,
              title: 'errors.notFound.title'.tr(),
              message: 'errors.notFound.message'.tr(
                namedArgs: {'path': state.matchedLocation},
              ),
              actions: [
                PdlButton(
                  label: 'errors.notFound.action'.tr(),
                  onPressed: () => context.go(Paths.home()),
                ),
              ],
            ),
          ),
        ),
      ),
    ),
  );

  // Le journal de l'app note chaque écran affiché — chemin seul, sans query
  // string — et le contexte d'un rapport sait ainsi où était le membre.
  // L'écoute du délégué voit aussi les changements d'onglet du shell, qu'un
  // `NavigatorObserver` de la pile racine ne verrait pas.
  final contextBuilder = ref.read(clientContextBuilderProvider);
  void recordNavigation() {
    final configuration = router.routerDelegate.currentConfiguration;
    if (configuration.isEmpty) return;
    contextBuilder.recordNavigation(configuration.uri.path);
  }

  router.routerDelegate.addListener(recordNavigation);
  ref.onDispose(() => router.routerDelegate.removeListener(recordNavigation));

  return router;
});
