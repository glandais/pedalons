import 'api/account_seed.dart';
import 'api/teams_content_seed.dart';
import 'common.dart';

/// The team's invitation link (docs/LEDGER_*.md API-340), opened in the app by someone without an
/// account: the page names the team, sign-up and activation lead back to it, and joining is the
/// person's own tap.
void main() {
  testApp('A team invitation link opened without an account: sign up, verify, come back to it, '
      'and join as a member', ($, modules, apiClients) async {
    final backend = apiClients.backend;
    final mailpit = apiClients.mailpit;
    final owner = await backend.newUser('Join link owner');
    final team = await backend.newTeam(owner, 'Equipe lien a partager');
    final teamSlug = team['slug'] as String;
    final teamName = team['name'] as String;
    final email =
        'mobile-joiner-${DateTime.now().microsecondsSinceEpoch}@e2e.test';
    const password = 'e2e-joiner-password';
    final token = await backend.createInviteLink(owner, teamSlug);

    await openApp($);
    await modules.auth.waitUntilLoginPageIsVisible();
    await openLink($, '${Paths.teamJoin()}?token=$token');

    await modules.teams.waitUntilJoinLinkPageIsShown();
    expect(modules.teams.joinLinkPageShows(teamName), isTrue);
    await modules.teams.signInFromJoinLink();

    await modules.auth.waitUntilLoginPageIsVisible();
    await modules.auth.showRegisterForm();
    await modules.auth.fillRegisterForm(
      email: email,
      displayName: unique('Joiner app'),
    );
    await modules.auth.acceptTerms();
    final verificationSeen = await mailpit.mailbox(email);
    await modules.auth.submitRegistration();
    await modules.auth.waitUntilLoginPageIsVisible();
    final verificationToken = mailpit.linkTokenIn(
      await mailpit.waitForNewMail(email, verificationSeen),
    );

    await openLink($, '${Paths.verifyEmail()}?token=$verificationToken');
    await modules.auth.activateAccount(password);
    await modules.auth.continueAfterVerification();

    await modules.teams.waitUntilJoinLinkPageIsShown();
    await modules.teams.joinFromLink();
    final joiner = await backend.sessionOf(email, password);
    expect((await backend.team(joiner, teamSlug))['role'], 'MEMBER');
  });
}
