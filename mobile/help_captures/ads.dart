import 'package:pedalons/core/pdl/pdl_banner.dart' show PdlBanner;

import 'capture.dart';

/// The app's captures of « Publier ou répondre à une annonce » (`ads`): the seed's bike for sale.
Future<void> ads(HelpCapture capture) async {
  final team = capture.club.team;
  final julien = await capture.signIn('julien');
  final slug = await capture.seedAd(julien);

  await capture.open(julien, Paths.adEdit(team, slug));
  await capture.$(keys.adEditor.nameField).waitUntilVisible();
  await capture.bringToTop(keys.adEditor.adType, above: 32);
  // The place and the position come last: they are ringed when the page holds them.
  final place = find.byKey(keys.adEditor.placeField);
  final position = find.byKey(keys.adEditor.positionRow);
  await capture.shot(
    'ads-editor',
    highlight: [
      find.byKey(keys.adEditor.adType),
      find.byKey(keys.adEditor.priceField),
      if (capture.isClear(place)) place,
      if (capture.isClear(position)) position,
    ],
  );

  final viewer = await capture.signIn('viewer');
  await capture.open(viewer, Paths.ad(team, slug));
  await capture.modules.ad.waitUntilShown();
  await capture.bringToTop(keys.ad.location, above: 16);
  await capture.shot(
    'ads-sector',
    highlight: [find.byKey(keys.ad.locationMap)],
  );

  await capture.modules.adContact.openSheet();
  await capture.modules.adContact.typeMessage(
    capture.language == 'fr'
        ? 'Bonjour, le vélo est-il toujours disponible ? Je peux passer samedi après la sortie.'
        : 'Hello, is the bike still for sale? I could come by on Saturday after the ride.',
  );
  // The reply-to notice is the sheet's warning, the one the page speaks of.
  final notice = find
      .ancestor(
        of: find.text('ads.contact.replyToNotice'.tr()),
        matching: find.byType(PdlBanner),
      )
      .first;
  await capture.shot(
    'ads-contact',
    highlight: [notice, find.byKey(keys.adContact.sendButton)],
  );
}
