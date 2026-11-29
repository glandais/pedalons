import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/core/material.dart';

import 'module.dart';

/// The ad editor (ledger `MOB-158`) and the gestures of whoever may manage an ad on its page: the
/// pencil, and the « Gérer l'annonce » menu behind `⋯`.
///
/// The position is never picked here: its sheet searches an address through the geocoding
/// provider, which the e2e stack calls for real.
final class AdEditor extends Module {
  AdEditor(super.$);

  /// The « + » beside the search of the team's ads list, « Publier une annonce ».
  Future<void> openFromList() async {
    await $(keys.adsList.createButton).tap();
    await waitUntilShown();
  }

  Future<void> waitUntilShown() async {
    await $(keys.adEditor.nameField).waitUntilVisible();
  }

  Future<void> enterName(String name) async {
    // The form may have scrolled down (to the position row): bring the title back first.
    await scrolledUpTo(keys.adEditor.nameField);
    await $(keys.adEditor.nameField).enterText(name);
  }

  /// What the title field holds right now.
  String get nameText =>
      $.tester
          .widget<TextField>(find.byKey(keys.adEditor.nameField))
          .controller
          ?.text ??
      '';

  /// The price in euros, as typed (« 120 »).
  Future<void> enterPrice(String price) async {
    await (await scrolledTo(keys.adEditor.priceField)).enterText(price);
  }

  /// What the ad says of its place — text only, not the point on the map.
  Future<void> enterPlace(String place) async {
    await (await scrolledTo(keys.adEditor.placeField)).enterText(place);
  }

  /// Whether the position row reads [text] (« Position enregistrée », « Aucune position sur la
  /// carte »).
  Future<bool> positionRowShows(String text) async {
    await scrolledTo(keys.adEditor.positionRow);
    return shows(keys.adEditor.positionRow, text);
  }

  /// « Publier l'annonce » or « Enregistrer », then waits for the editor to leave.
  Future<void> save() async {
    await $(keys.adEditor.saveButton).tap();
    await waitUntilGone(
      keys.adEditor.saveButton,
      timeout: const Duration(seconds: 20),
    );
  }

  // ── On the ad page ────────────────────────────────────────────────────

  /// Waits until the ad page's title reads [name] — after a save, the page reloads.
  Future<void> waitUntilAdTitleIs(String name) async {
    await $(keys.ad.title).waitUntilVisible();
    final deadline = DateTime.now().add(const Duration(seconds: 20));
    while (!shows(keys.ad.title, name)) {
      if (DateTime.now().isAfter(deadline)) {
        throw TestFailure('ad title never read « $name »');
      }
      await $.pump(const Duration(milliseconds: 200));
    }
  }

  /// The ad page's back arrow, back to the screen it was opened from.
  Future<void> leaveAd() async {
    await $(keys.ad.backButton).tap();
    await waitUntilGone(keys.ad.title);
  }

  bool get offersEdit => isShown(keys.adManage.editButton);

  Future<void> openEditor() async {
    await $(keys.adManage.editButton).tap();
    await waitUntilShown();
  }

  /// Publishes a draft from the « Gérer l'annonce » menu.
  Future<void> publish() async {
    await $(keys.ad.moreButton).tap();
    await $(keys.adManage.publish).tap();
    await waitUntilGone(keys.adManage.publish);
  }

  /// Puts a published ad back to draft, through its confirmation.
  Future<void> unpublish() async {
    await $(keys.ad.moreButton).tap();
    await $(keys.adManage.unpublish).tap();
    await _confirm();
  }

  /// Deletes the ad through its confirmation: the page closes.
  Future<void> delete() async {
    await $(keys.ad.moreButton).tap();
    await $(keys.adManage.delete).tap();
    await _confirm();
    await waitUntilGone(keys.ad.title, timeout: const Duration(seconds: 20));
  }

  Future<void> _confirm() async {
    await $(keys.profile.confirmDestructiveButton).waitUntilVisible();
    await $(keys.profile.confirmDestructiveButton).tap();
    await waitUntilGone(keys.profile.confirmDestructiveButton);
  }

  // ── On the team's ads list ────────────────────────────────────────────

  /// Waits for the card of [adSlug] in the list, marked « Brouillon ».
  Future<void> waitUntilListShowsDraft(String adSlug) async {
    await scrolledTo(keys.adsList.card(adSlug));
    final deadline = DateTime.now().add(const Duration(seconds: 10));
    // `PdlBadge` upper-cases its label.
    while (!shows(keys.adsList.card(adSlug), 'BROUILLON')) {
      if (DateTime.now().isAfter(deadline)) {
        throw TestFailure('the card of $adSlug is not marked « Brouillon »');
      }
      await $.pump(const Duration(milliseconds: 200));
    }
  }

  Future<void> openFromListCard(String adSlug) async {
    await (await scrolledTo(keys.adsList.card(adSlug))).tap();
    await $(keys.ad.title).waitUntilVisible();
  }
}
