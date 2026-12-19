import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/features/teams/presentation/widgets/team_sections.dart';

import 'api/teams_content_seed.dart';
import 'common.dart';

/// Web counterpart: `team-modules-off.e2e.ts`. What the app shows of a module a team switched off:
/// the home feed's type chips (ledger `MOB-256`), a team open while the module goes (ledger
/// `MOB-257`), and the link of a section the team no longer has (ledger `MOB-258`).
void main() {
  testApp('The home feed offers no type that none of my teams has', (
    $,
    modules,
    apiClients,
  ) async {
    final backend = apiClients.backend;
    final owner = await backend.newUser('Accueil modules owner');
    final first = await backend.newTeam(owner, 'Equipe sans articles un');
    final second = await backend.newTeam(owner, 'Equipe sans articles deux');
    await backend.updateTeam(owner, first, {'enablePosts': false});
    await backend.updateTeam(owner, second, {'enablePosts': false});

    await openAppSignedIn($, owner);
    await modules.home.waitUntilShown();
    await modules.lists.revealFeedChips();
    await modules.lists.waitUntilFeedLacksType(PublicationType.post);
    expect(modules.lists.offersFeedType(PublicationType.ride), isTrue);
    expect(modules.lists.offersFeedType(PublicationType.trip), isTrue);

    // Every team, the public ones I am not in included: they may have posts.
    await modules.lists.showEveryTeam();
    await modules.lists.waitUntilFeedOffersType(PublicationType.post);
  });

  testApp('A module switched off elsewhere leaves the open team', (
    $,
    modules,
    apiClients,
  ) async {
    final backend = apiClients.backend;
    final owner = await backend.newUser('Module coupe owner');
    final team = await backend.newTeam(owner, 'Equipe module coupe');
    final slug = team['slug'] as String;

    await openAppSignedIn($, owner);
    await openLink($, Paths.team(slug));
    await modules.teams.waitUntilTeamIsShown();
    await modules.teamSections.waitUntilOffers(TeamSectionKind.posts);

    await $.platform.mobile.pressHome();
    await backend.updateTeam(owner, team, {'enablePosts': false});
    await $.platform.mobile.openApp();
    await modules.teamSections.waitUntilLacks(TeamSectionKind.posts);
    expect(modules.teamSections.offers(TeamSectionKind.agenda), isTrue);

    // Back on, the same way.
    await $.platform.mobile.pressHome();
    await backend.updateTeam(owner, team, {'enablePosts': true});
    await $.platform.mobile.openApp();
    await modules.teamSections.waitUntilOffers(TeamSectionKind.posts);
  });

  testApp('The link of a section the team has not opens its dashboard', (
    $,
    modules,
    apiClients,
  ) async {
    final backend = apiClients.backend;
    final owner = await backend.newUser('Lien section owner');
    final team = await backend.newTeam(owner, 'Equipe lien section');
    final slug = team['slug'] as String;

    await openAppSignedIn($, owner);
    await openLink($, Paths.teamPosts(slug));
    await modules.teamSections.waitUntilCurrentIs(TeamSectionKind.posts);

    await backend.updateTeam(owner, team, {
      'enablePosts': false,
      'enableRoutes': false,
    });
    await openAppSignedIn($, owner);
    for (final path in [
      Paths.teamPosts(slug),
      Paths.teamAgenda(slug),
      Paths.routes(slug),
    ]) {
      // The ads in between, so that the dashboard is not simply the page left open.
      await openLink($, Paths.teamAds(slug));
      await modules.teamSections.waitUntilCurrentIs(TeamSectionKind.ads);
      await openLink($, path);
      await modules.teamSections.waitUntilCurrentIs(TeamSectionKind.dashboard);
      expect(modules.teamSections.offers(TeamSectionKind.posts), isFalse);
      expect(modules.teamSections.offers(TeamSectionKind.agenda), isFalse);
      expect(modules.teamSections.offers(TeamSectionKind.routes), isFalse);
    }
  });
}
