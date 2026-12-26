import 'module.dart';
import 'navigation.dart';

/// Finding a team, and joining or leaving it from its header.
final class Teams extends Module {
  Teams(super.$);

  late final _navigation = Navigation($);

  /// Teams tab → « Découvrir » → search for [name] → the team's card.
  Future<void> openFromDiscovery({
    required String slug,
    required String name,
  }) async {
    await _navigation.goToTeams();
    await $(keys.teams.discoverButton).tap();
    await $(keys.teamsDiscover.searchField).enterText(name);
    await $(keys.teamsDiscover.card(slug)).tap();
    await waitUntilTeamIsShown();
  }

  /// Searches discovery for [name] and tells whether [slug]'s card came up.
  Future<bool> discoveryFinds({
    required String slug,
    required String name,
  }) async {
    await _navigation.goToTeams();
    await $(keys.teams.discoverButton).tap();
    await $(keys.teamsDiscover.searchField).enterText(name);
    // The search is debounced, then answered by the API.
    await $.pump(const Duration(seconds: 2));
    await $.pumpAndTrySettle();
    return isShown(keys.teamsDiscover.card(slug));
  }

  /// The team's header, with its membership action, whichever it is.
  Future<void> waitUntilTeamIsShown() async {
    await waitUntilAnyIsShown([
      keys.team.joinButton,
      keys.team.leaveButton,
      keys.team.inviteOnlyButton,
      keys.team.requestJoinButton,
      keys.team.requestPending,
    ]);
  }

  Future<void> join() async {
    await $(keys.team.joinButton).tap();
    await $(keys.team.leaveButton).waitUntilVisible();
  }

  Future<void> leave() async {
    await $(keys.team.leaveButton).tap();
    await $(keys.team.leaveConfirmButton).tap();
    await $(keys.team.joinButton).waitUntilVisible();
  }

  bool get offersJoin => isShown(keys.team.joinButton);

  bool get offersLeave => isShown(keys.team.leaveButton);

  bool get offersRequest => isShown(keys.team.requestJoinButton);

  /// « Demander à rejoindre » (ledger `API-341`), with [message], until the header says the request
  /// is pending.
  Future<void> askToJoin(String message) async {
    await $(keys.team.requestJoinButton).tap();
    await $(keys.joinRequestSheet.message).enterText(message);
    await $(keys.joinRequestSheet.send).tap();
    await $(keys.team.requestPending).waitUntilVisible();
  }

  /// « Demande envoyée » → « Retirer ma demande ».
  Future<void> withdrawRequest() async {
    await $(keys.team.requestPending).tap();
    await $(keys.team.requestWithdraw).tap();
    await $(keys.team.requestJoinButton).waitUntilVisible();
  }

  /// Waits for the team's error state, and returns how long it took to come — see
  /// [Ride.waitUntilLoadErrorIsShown].
  Future<Duration> waitUntilLoadErrorIsShown({
    Duration timeout = const Duration(seconds: 60),
  }) async {
    final start = DateTime.now();
    await $(keys.team.loadError).waitUntilExists(timeout: timeout);
    return DateTime.now().difference(start);
  }

  /// Waits for the teams tab — « Mes équipes », with its « Découvrir » button.
  Future<void> waitUntilTeamsListIsShown() async {
    await $(keys.teams.discoverButton).waitUntilVisible();
  }

  /// Whether a team's error state (« Équipe indisponible ») is built, on screen or under it.
  bool get showsLoadError => $(keys.team.loadError).exists;

  /// « Réessayer » of the team's error state.
  Future<void> retryLoad() async {
    await $(keys.team.loadErrorRetryButton).tap();
  }

  // ── « Mes équipes » and its pending invitations ────────────────────────

  /// Waits for « Accepter » on the invitation to [teamSlug], in the card atop « Mes équipes ».
  Future<void> waitUntilInvitationIsShown(String teamSlug) async {
    await $(keys.teams.invitationAcceptButton(teamSlug)).waitUntilVisible();
  }

  bool get showsPendingInvitations =>
      isShown(keys.teams.pendingInvitationsCard);

  /// Whether the invitation card names [text] (the team, the inviter).
  bool pendingInvitationsShow(String text) =>
      shows(keys.teams.pendingInvitationsCard, text);

  bool showsMyTeam(String teamSlug) => isShown(keys.teams.teamCard(teamSlug));

  /// Waits for the card of [teamSlug] in « Mes équipes ». The tab is on screen as soon as its
  /// « Découvrir » button is, and that button is also in the empty state shown before the list
  /// reloads: right after creating or joining a team, wait for the card, not for the tab.
  Future<void> waitUntilShowsMyTeam(String teamSlug) async {
    await $(keys.teams.teamCard(teamSlug)).waitUntilVisible();
  }

  /// Whether the card of [teamSlug] in the Teams tab gives the member's real role, [role]
  /// (« Membre », « Organisateur »…) — a badge renders its label in capitals. The tab mounts the
  /// discovery card (rule R12), with no « Voir l'équipe » button: tapping the card opens the team.
  bool myTeamShowsRole(String teamSlug, String role) =>
      shows(keys.teams.teamCardRole(teamSlug), role.toUpperCase());

  /// « Accepter »: the invitation leaves the card — the last one takes the card with it — and the
  /// team enters the list.
  Future<void> acceptInvitation(String teamSlug) async {
    await $(keys.teams.invitationAcceptButton(teamSlug)).tap();
    await waitUntilGone(keys.teams.invitationAcceptButton(teamSlug));
    await $(keys.teams.teamCard(teamSlug)).waitUntilVisible();
  }

  Future<void> openMyTeam(String teamSlug) async {
    await $(keys.teams.teamCard(teamSlug)).tap();
    await waitUntilTeamIsShown();
  }

  // ── The invitation e-mail's link (MOB-179) ─────────────────────────────

  /// Waits for the page the link opens: « {inviter} vous invite à rejoindre {team} ».
  Future<void> waitUntilInvitationPageIsShown() async {
    await $(keys.invitation.title).waitUntilVisible();
  }

  /// Whether the invitation page's title names [text] (the team, the inviter).
  bool invitationPageShows(String text) => shows(keys.invitation.title, text);

  /// Signed out: « Se connecter ou créer un compte », which keeps the link for after the login.
  Future<void> signInFromInvitation() async {
    await (await scrolledTo(keys.invitation.signInButton)).tap();
  }

  /// Signed in: « Rejoindre l'équipe », which lands on the team's page.
  Future<void> joinFromInvitation() async {
    await (await scrolledTo(keys.invitation.joinButton)).tap();
    await waitUntilTeamIsShown();
  }

  // ── The team's invitation link (API-340) ───────────────────────────────

  /// Waits for the page the link opens: « Rejoindre {team} ».
  Future<void> waitUntilJoinLinkPageIsShown() async {
    await $(keys.joinLink.title).waitUntilVisible();
  }

  bool joinLinkPageShows(String text) => shows(keys.joinLink.title, text);

  Future<void> signInFromJoinLink() async {
    await (await scrolledTo(keys.joinLink.signInButton)).tap();
  }

  Future<void> joinFromLink() async {
    await (await scrolledTo(keys.joinLink.joinButton)).tap();
    await waitUntilTeamIsShown();
  }

  // ── « À propos » and its free pages ────────────────────────────────────

  /// Waits for [pageSlug]'s row in the team's « À propos » section.
  Future<void> waitUntilAboutPageRowIsShown(String pageSlug) async {
    await scrolledTo(keys.team.aboutPageRow(pageSlug));
  }

  bool showsAboutPageRow(String pageSlug) =>
      isShown(keys.team.aboutPageRow(pageSlug));

  /// Taps [pageSlug]'s row, and waits for the page's title.
  Future<void> openAboutPage(String pageSlug) async {
    await (await scrolledTo(keys.team.aboutPageRow(pageSlug))).tap();
    await $(keys.team.customPageTitle).waitUntilVisible();
  }

  String? get customPageTitle => $(keys.team.customPageTitle).exists
      ? $(keys.team.customPageTitle).text
      : null;

  bool customPageBodyShows(String text) =>
      shows(keys.team.customPageBody, text);
}
