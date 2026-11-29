import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

import 'module.dart';

/// The trip editor (ledger `MOB-162`) and the organizer's gestures on a trip page: the pencil, and
/// the « Gérer le voyage » menu behind `⋯`.
final class TripEditor extends Module {
  TripEditor(super.$);

  Future<void> waitUntilShown() async {
    await $(keys.tripEditor.nameField).waitUntilVisible();
  }

  /// The refusal a plain member reads instead of the form.
  Future<bool> showsForbidden() async {
    await $(keys.tripEditor.forbidden).waitUntilExists();
    return !isShown(keys.tripEditor.saveButton);
  }

  Future<void> enterName(String name) async {
    await $(keys.tripEditor.nameField).enterText(name);
  }

  // ── Stages ──────────────────────────────────────────────────────────────

  /// Renames the stage of rank [index] (from zero).
  Future<void> enterStageName(int index, String name) async {
    await (await scrolledTo(keys.tripEditor.stageName(index))).enterText(name);
  }

  /// Opens the route picker of the stage of rank [index] and picks the route [routeSlug].
  Future<void> pickStageRoute(int index, String routeSlug) async {
    await (await scrolledTo(keys.tripEditor.stageRoute(index))).tap();
    await $(keys.rideEditor.pickerOption(routeSlug)).waitUntilVisible();
    await $(keys.rideEditor.pickerOption(routeSlug)).tap();
    await waitUntilGone(keys.rideEditor.pickerOption(routeSlug));
  }

  /// Whether the route row of the stage of rank [index] names [routeName] — at once: the name
  /// picked in the sheet shows before the route's detail is loaded.
  bool stageRouteShows(int index, String routeName) =>
      shows(keys.tripEditor.stageRoute(index), routeName);

  /// « Ajouter une étape », then waits for the card of rank [index] it adds.
  Future<void> addStage(int index) async {
    await (await scrolledTo(keys.tripEditor.addStageButton)).tap();
    await $(keys.tripEditor.stage(index)).waitUntilExists();
  }

  /// Whether the editor holds a card of rank [index].
  bool hasStage(int index) => isShown(keys.tripEditor.stage(index));

  /// Removes a stage the trip already saved: the editor asks first, since its comments go with
  /// it. [lastIndex] is the rank of the stage that disappears from the end of the list.
  Future<void> removeSavedStage(int index, {required int lastIndex}) async {
    await (await scrolledTo(keys.tripEditor.stageRemove(index))).tap();
    await $(keys.profile.confirmDestructiveButton).waitUntilVisible();
    await $(keys.profile.confirmDestructiveButton).tap();
    await waitUntilGone(keys.tripEditor.stage(lastIndex));
  }

  /// « Créer le voyage » or « Enregistrer », then waits for the editor to leave.
  Future<void> save() async {
    await $(keys.tripEditor.saveButton).tap();
    await waitUntilGone(
      keys.tripEditor.saveButton,
      timeout: const Duration(seconds: 20),
    );
  }

  // ── On the trip page ────────────────────────────────────────────────────

  /// Waits until the trip page's title reads [name] — after a save, the page reloads.
  Future<void> waitUntilTripTitleIs(String name) async {
    await $(keys.trip.title).waitUntilVisible();
    final deadline = DateTime.now().add(const Duration(seconds: 20));
    while (!shows(keys.trip.title, name)) {
      if (DateTime.now().isAfter(deadline)) {
        throw TestFailure('trip title never read « $name »');
      }
      await $.pump(const Duration(milliseconds: 200));
    }
  }

  bool get offersEdit => isShown(keys.tripManage.editButton);

  Future<void> openEditor() async {
    await $(keys.tripManage.editButton).tap();
    await waitUntilShown();
  }

  /// Publishes a draft from the « Gérer le voyage » menu.
  Future<void> publish() async {
    await _openMenu(keys.tripManage.publish);
    await $(keys.tripManage.publish).tap();
    await waitUntilGone(keys.tripManage.publish);
  }

  /// Cancels a published trip from the menu, through its confirmation, and waits for the
  /// « Voyage annulé » banner.
  Future<void> cancel() async {
    await _openMenu(keys.tripManage.cancel);
    await $(keys.tripManage.cancel).tap();
    await $(keys.profile.confirmDestructiveButton).waitUntilVisible();
    await $(keys.profile.confirmDestructiveButton).tap();
    await waitUntilGone(keys.profile.confirmDestructiveButton);
    await $(keys.trip.cancelledBanner).waitUntilExists();
  }

  /// Deletes the trip from the menu, through its confirmation: the page closes.
  Future<void> delete() async {
    await _openMenu(keys.tripManage.delete);
    await $(keys.tripManage.delete).tap();
    await $(keys.profile.confirmDestructiveButton).waitUntilVisible();
    await $(keys.profile.confirmDestructiveButton).tap();
    await waitUntilGone(keys.trip.title, timeout: const Duration(seconds: 20));
  }

  Future<void> _openMenu(Key row) async {
    await $(keys.trip.moreButton).tap();
    await $(row).waitUntilVisible();
  }

  /// Whether the open `⋯` sheet holds any of « Gérer le voyage »'s rows — none for a plain member,
  /// whose `⋯` only reports.
  bool get menuOffersManagement => <Key>[
    keys.tripManage.publish,
    keys.tripManage.unpublish,
    keys.tripManage.cancel,
    keys.tripManage.reinstate,
    keys.tripManage.delete,
    keys.tripManage.restore,
  ].any(isShown);

  // ── On the team dashboard ───────────────────────────────────────────────

  /// Whether « À traiter » › its drafts tile names [name] — the team's dashboard must be open.
  /// Waits up to 20 s: the dashboard reloads its « À traiter » after the save.
  Future<bool> draftsToDoNames(String name) async {
    await scrolledIntoView(keys.teamDashboard.todoDrafts);
    final deadline = DateTime.now().add(const Duration(seconds: 20));
    while (!shows(keys.teamDashboard.todoDrafts, name)) {
      if (DateTime.now().isAfter(deadline)) return false;
      await $.pump(const Duration(milliseconds: 200));
    }
    return true;
  }
}
