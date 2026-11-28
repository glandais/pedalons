import 'api/ads_seed.dart';
import 'common.dart';

/// Web counterpart: `ad-contact.e2e.ts` › « AD_CONTACT_DELIVERY_FAILED (500) », made there by
/// `page.route`. Here the failure is real (ledger `MOB-47`): mailpit's chaos mode refuses the
/// relay's mail at `MAIL FROM`, the backend's synchronous send throws, and the contact answers
/// 500 `AD_CONTACT_DELIVERY_FAILED` — its row rolled back, so the attempt costs no quota.
///
/// The sheet names the failure, shows no confirmation, keeps the draft and offers « Réessayer »;
/// once the relay takes mail again, the same draft goes out and the seller gets one mail.
///
/// The chaos triggers are mailpit's, for the whole stack: they are turned off in a `finally`,
/// whatever happens in between, so that no later test — nor a run beside this one — loses its
/// mail.
void main() {
  testApp('A relay that refuses the mail: the sheet names the failure and keeps the draft, and '
      '« Réessayer » sends it once the relay is back', ($, modules, apiClients) async {
    final backend = apiClients.backend;
    final mailpit = apiClients.mailpit;
    final seller = await backend.newUser('Ad relay seller');
    final buyer = await backend.newUser('Ad relay buyer');
    final team = await backend.newTeam(seller, 'Equipe relais annonces');
    final teamSlug = team['slug'] as String;
    await backend.addMember(teamSlug, buyer);
    final ad = await backend.newAd(seller, teamSlug, 'Velo en panne de relais');
    final adSlug = ad['slug'] as String;
    final adName = ad['name'] as String;
    const draft =
        'Bonjour, le velo est-il toujours disponible ? Je peux passer dimanche.';

    await openAppSignedIn($, buyer);
    await openLink($, Paths.ad(teamSlug, adSlug));
    await modules.ad.waitUntilShown();
    await modules.adContact.openSheet();
    await modules.adContact.typeMessage(draft);

    final bool namesFailure;
    final String keptDraft;
    final bool offersRetry;
    final bool retryEnabled;
    final bool pageKeepsButton;
    final bool pageShowsSent;
    await mailpit.refuseAllMail();
    try {
      await modules.adContact.send();
      await modules.adContact.waitUntilErrorIsShown();
      namesFailure = modules.adContact.errorSays(
        "Le message n'est pas parti. Rien n'a été transmis.",
      );
      keptDraft = modules.adContact.draft;
      offersRetry = modules.adContact.sendButtonSays('Réessayer');
      retryEnabled = modules.adContact.sendIsEnabled;
      pageKeepsButton = modules.adContact.offersContact;
      pageShowsSent = modules.adContact.showsSent;
    } finally {
      await mailpit.stopRefusingMail();
    }
    final relayedWhileRefused = await mailpit.relayedAbout(
      seller.email,
      adName,
    );

    // The relay is back: « Réessayer » sends the same draft.
    await modules.adContact.send();
    await modules.adContact.waitUntilSheetIsClosed();
    await modules.adContact.waitUntilSentIsShown();

    expect(namesFailure, isTrue);
    expect(keptDraft, draft);
    expect(offersRetry, isTrue);
    expect(retryEnabled, isTrue);
    expect(pageKeepsButton, isTrue);
    expect(pageShowsSent, isFalse);
    expect(relayedWhileRefused, isEmpty);
    expect(modules.adContact.offersContact, isFalse);

    final relayed = await eventually(
      () => mailpit.relayedAbout(seller.email, adName),
      until: (mails) => mails.isNotEmpty,
      description: 'the relayed mail',
    );
    expect(relayed.length, 1);
    final mail = relayed.single;
    expect('${mail['Text']}\n${mail['HTML']}'.contains(draft), isTrue);
    expect(addressesIn(mail['ReplyTo']), contains(buyer.email));
  });
}
