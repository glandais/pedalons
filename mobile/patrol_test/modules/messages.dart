import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

import 'module.dart';

/// A ride's discussion and its groups' channels: the cards on the ride page, the full-screen
/// conversation, the list behind the header's icon.
final class Messages extends Module {
  Messages(super.$);

  /// From the ride page: « Ouvrir la discussion » of the whole team. The field is what tells it is
  /// open: an empty conversation has no thread yet.
  Future<void> openTeamDiscussion() async {
    await (await scrolledTo(keys.messages.openTeamDiscussion)).tap();
    await $(keys.messages.field).waitUntilVisible();
  }

  Future<void> waitUntilThreadIsShown() async {
    await $(keys.messages.thread).waitUntilVisible();
  }

  /// Writes [text] and waits for the server to have taken it: nothing pending is left.
  Future<void> send(String text) async {
    await $(keys.messages.field).enterText(text);
    await $(keys.messages.sendButton).tap();
    await waitUntilShows(text);
    await waitUntilGone(keys.messages.pending);
  }

  /// Waits for a message carrying [text] in the open conversation.
  Future<void> waitUntilShows(String text) async {
    await $(
      find.descendant(
        of: find.byKey(keys.messages.thread),
        matching: find.textContaining(text, findRichText: true),
      ),
    ).waitUntilVisible(timeout: const Duration(seconds: 45));
  }

  /// Its texts, not the empty state itself: its centre can fall between two of them, where nothing
  /// answers a hit test, and it would never be called visible.
  Future<void> waitUntilNoAccess() async {
    await $(
      find.descendant(
        of: find.byKey(keys.messages.noAccess),
        matching: find.byType(Text),
      ),
    ).waitUntilVisible();
  }

  /// From the home screen: the icon beside the bell, then the row of [conversationId].
  Future<void> openFromHome(String conversationId) async {
    await $(keys.messages.headerButton).tap();
    await $(keys.messages.row(conversationId)).tap();
    await waitUntilThreadIsShown();
  }
}
