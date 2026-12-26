import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'module.dart';

/// The team form: creating a team from « Mes équipes » (ledger `MOB-165`), and its settings —
/// the same screen in edit mode, with the address, the visibility, the webhook and the danger
/// zone (ledger `MOB-166`).
final class TeamEditor extends Module {
  TeamEditor(super.$);

  /// « Créer une équipe » in the empty state of « Mes équipes » — someone who belongs to no team.
  Future<void> openFromEmptyTeams() async {
    await $(keys.teams.emptyCreateButton).tap();
    await waitUntilShown();
  }

  /// « Créer une équipe », the « + » of the bar of « Mes équipes » — always there.
  Future<void> openFromTeamsBar() async {
    await $(keys.teams.createButton).tap();
    await waitUntilShown();
  }

  /// The form is on screen once its name field is.
  Future<void> waitUntilShown() async {
    await $(keys.teamEditor.nameField).waitUntilVisible();
  }

  /// Scrolls back up first: the settings check the visibility row, lower in the form, before
  /// renaming, and the field scrolled out of a lazy list is no longer built.
  Future<void> enterName(String name) async {
    await scrolledUpTo(keys.teamEditor.nameField);
    await $(keys.teamEditor.nameField).enterText(name);
  }

  /// What the name field holds — a refused creation must keep it.
  String get name =>
      $.tester
          .widget<TextField>(find.byKey(keys.teamEditor.nameField))
          .controller
          ?.text ??
      '';

  /// Whether the name field carries its error (« Entre 1 et 200 caractères »).
  bool nameShows(String text) => shows(keys.teamEditor.nameField, text);

  /// Flips « Activer les annonces », lower in the form.
  Future<void> toggleAds() async {
    await (await scrolledTo(keys.teamEditor.enableAds)).tap();
  }

  /// Flips « Gérer la taille des groupes » and « Nommer des capitaines » (ledger `API-237`).
  Future<void> toggleGroupSettings() async {
    await (await scrolledTo(keys.teamEditor.enableGroupCapacity)).tap();
    await (await scrolledTo(keys.teamEditor.enableGroupLeader)).tap();
  }

  /// Flips « Pointer les personnes au départ » (ledger `API-348`).
  Future<void> toggleRollCall() async {
    await (await scrolledTo(keys.teamEditor.enableRollCall)).tap();
  }

  /// « Créer l'équipe », in the action bar: always on screen.
  Future<void> save() async {
    await $(keys.teamEditor.saveButton).tap();
  }

  /// Waits for the banner atop the form — an invalid form, or what the server refused.
  Future<void> waitUntilErrorIsShown() async {
    await scrolledUpTo(keys.teamEditor.errorBanner);
  }

  bool errorShows(String text) => shows(keys.teamEditor.errorBanner, text);

  // ── Settings (ledger `MOB-166`) ─────────────────────────────────────────

  /// The refusal someone who does not administer the team reads instead of the form.
  Future<bool> showsForbidden() async {
    await $(keys.teamEditor.forbidden).waitUntilExists();
    return !isShown(keys.teamEditor.nameField);
  }

  /// The address row shows the team's current slug.
  bool slugShows(String slug) => shows(keys.teamEditor.slugRow, slug);

  /// « Adresse » → the sheet → [slug] → « Enregistrer ». The form must be untouched, or the app
  /// asks to discard it first.
  ///
  /// Returns once the sheet is closed — the request is then still in flight, on the old form:
  /// follow with [waitUntilSlugShows] before reading anything.
  Future<void> changeSlug(String slug) async {
    await (await scrolledTo(keys.teamEditor.slugRow)).tap();
    await $(keys.teamEditor.slugField).waitUntilVisible();
    await $(keys.teamEditor.slugField).enterText(slug);
    await $(keys.teamEditor.slugSave).tap();
    await waitUntilGone(keys.teamEditor.slugSave);
  }

  /// Waits until the address row shows [slug]: the change was answered and the screen came back
  /// on the settings of the new address. The old form's fields are still there meanwhile, so
  /// [waitUntilShown] alone would return at once and read the old address.
  Future<void> waitUntilSlugShows(
    String slug, {
    Duration timeout = const Duration(seconds: 15),
  }) async {
    final deadline = DateTime.now().add(timeout);
    while (!slugShows(slug)) {
      if (DateTime.now().isAfter(deadline)) {
        throw TestFailure('the address row does not show $slug after $timeout');
      }
      await $.pump(const Duration(milliseconds: 200));
    }
  }

  /// The visibility row → its sheet → [visibility] (`TEAM`, `PUBLIC_UNLISTED`, `PUBLIC`).
  Future<void> pickVisibility(String visibility) async {
    await (await scrolledTo(keys.teamEditor.visibilityRow)).tap();
    await $(keys.teamEditor.visibilityOption(visibility)).tap();
    await waitUntilGone(keys.teamEditor.visibilityOption(visibility));
  }

  /// Confirms the sheet a destructive step opens — « Rendre privée », « Oui, supprimer l'équipe ».
  Future<void> confirm() async {
    await $(keys.profile.confirmDestructiveButton).waitUntilVisible();
    await $(keys.profile.confirmDestructiveButton).tap();
    await waitUntilGone(keys.profile.confirmDestructiveButton);
  }

  /// Whether the confirmation on screen says [text] (« Rendre l'équipe privée ? » has the
  /// consequence in its message).
  Future<bool> confirmationShows(String text) async {
    await $(keys.profile.confirmDestructiveMessage).waitUntilVisible();
    return shows(keys.profile.confirmDestructiveMessage, text);
  }

  /// « Supprimer l'équipe », at the very bottom, in the danger zone.
  Future<void> delete() async {
    await (await scrolledTo(keys.teamEditor.deleteButton)).tap();
  }

  // ── Default places (ledger `API-234`) ───────────────────────────────────

  /// The « Lieu de départ » / « Lieu d'arrivée » row → its picker, open.
  Future<void> openDefaultPlace({required bool start}) async {
    await (await scrolledTo(_defaultPlaceRow(start))).tap();
    await $(keys.rideEditor.createPlaceButton).waitUntilVisible();
  }

  /// Whether the row reads [text] — the picked place's name.
  bool defaultPlaceShows(String text, {required bool start}) =>
      shows(_defaultPlaceRow(start), text);

  /// « Créer un lieu », at the foot of the open picker: the place [name] is created and picked.
  Future<void> createPlaceFromPicker(String name) async {
    await $(keys.rideEditor.createPlaceButton).tap();
    await $(keys.teamPlaces.formName).enterText(name);
    await $(keys.teamPlaces.formSubmit).tap();
    await waitUntilGone(keys.teamPlaces.formSheet);
    await waitUntilGone(keys.rideEditor.createPlaceButton);
  }

  /// Whether the dialog offering to move the team to its new start place is open.
  bool get proposesLocation => isShown(keys.teamEditor.useLocationConfirm);

  /// « Garder »: the team stays where it is.
  Future<void> declineUseLocation() async {
    await $(keys.teamEditor.useLocationKeep).tap();
    await waitUntilGone(keys.teamEditor.useLocationKeep);
  }

  /// Accepts moving the team to the start place just picked.
  Future<void> acceptUseLocation() async {
    await $(keys.teamEditor.useLocationConfirm).tap();
    await waitUntilGone(keys.teamEditor.useLocationConfirm);
  }

  Key _defaultPlaceRow(bool start) => start
      ? keys.teamEditor.defaultStartPlaceRow
      : keys.teamEditor.defaultEndPlaceRow;

  /// Whether the form offers « C'est aussi le point de rendez-vous de nos sorties » (ledger
  /// `API-303`) — only once a position is picked, and when creating.
  bool get offersMeetingPlace => isShown(keys.teamEditor.meetingPlaceSwitch);

  // ── Webhook sheet ───────────────────────────────────────────────────────

  /// The « Webhook » row → its sheet, once its URL field is there.
  Future<void> openWebhook() async {
    await (await scrolledTo(keys.teamEditor.webhookRow)).tap();
    await $(keys.teamWebhook.urlField).waitUntilVisible();
  }

  /// Whether the webhook sheet offers to test or delete a webhook — only once one is saved.
  bool get webhookIsConfigured => isShown(keys.teamWebhook.testButton);

  Future<void> enterWebhookUrl(String url) async {
    await $(keys.teamWebhook.urlField).enterText(url);
  }

  /// « Fermer », in the sheet's header: back to the settings.
  Future<void> closeWebhook() async {
    await $(keys.teamWebhook.closeButton).tap();
    await waitUntilGone(keys.teamWebhook.sheet);
  }

  Future<void> saveWebhook() async {
    await $(keys.teamWebhook.saveButton).tap();
  }

  /// Waits for what the server refused, atop the webhook sheet.
  Future<bool> webhookErrorShows(String text) async {
    await $(keys.teamWebhook.errorBanner).waitUntilVisible();
    return shows(keys.teamWebhook.errorBanner, text);
  }
}
