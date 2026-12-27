import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:patrol/patrol.dart';

export 'package:pedalons/keys.dart';

abstract class Module {
  Module(this.$);

  final PatrolIntegrationTester $;

  /// The widget of [key], scrolled into view in the screen's vertical list.
  ///
  /// Patrol's own `scrollTo` drives the first `Scrollable` it meets, and most screens start with a
  /// horizontal one (a chip row, a carousel): the vertical list is named here instead.
  ///
  /// A screen still loading may have no list yet (a skeleton, an error): the list is waited for
  /// first, so that the scroll does not fail on a list that is about to be built.
  ///
  /// Patrol only drags down: on a page that fills up while it is dragged, the widget can end up
  /// above the screen. It is then looked for on both sides — not for long: some callers scroll to
  /// prove that a widget is absent.
  ///
  /// [list] names the list on a screen where the first vertical one is another (the calendar's month
  /// grid, above its agenda).
  Future<PatrolFinder> scrolledTo(Key key, {Finder? list}) async {
    final scrollables = list ?? _verticalScrollable;
    await _waitForVerticalList(key, scrollables);
    try {
      return await $(key).scrollTo(view: scrollables.first);
    } on WaitUntilVisibleTimeoutException {
      await scrolledFromEitherSide(
        key,
        timeout: const Duration(seconds: 10),
        list: list,
      );
      return $(key).scrollTo(view: scrollables.first);
    }
  }

  Future<void> _waitForVerticalList(Key key, [Finder? list]) async {
    final scrollables = list ?? _verticalScrollable;
    final deadline = DateTime.now().add(const Duration(seconds: 15));
    while (scrollables.evaluate().isEmpty) {
      if (DateTime.now().isAfter(deadline)) {
        throw TestFailure('no vertical list on screen to scroll to $key');
      }
      await $.pump(const Duration(milliseconds: 200));
    }
  }

  /// Scrolls the screen's vertical list until the widget of [key] is built, then brings it into
  /// view — for a widget that is not hit-testable at its centre (a section whose content leaves
  /// its middle empty), which [scrolledTo] would never call visible.
  Future<void> scrolledIntoView(Key key) async {
    await _waitForVerticalList(key);
    await $.tester.scrollUntilVisible(
      find.byKey(key),
      200,
      scrollable: _verticalScrollable.first,
    );
    await $.pump(const Duration(milliseconds: 300));
  }

  /// Scrolls the screen's vertical list **back up** until the widget of [key] is visible — for a
  /// block near the top of a long page ([scrolledTo] only scrolls down). Already visible, nothing
  /// moves.
  Future<void> scrolledUpTo(Key key) async {
    await _waitForVerticalList(key);
    await $.tester.scrollUntilVisible(
      find.byKey(key),
      -300,
      scrollable: _verticalScrollable.first,
    );
    await $.pump(const Duration(milliseconds: 300));
  }

  /// Brings the widget of [key] into view, whichever side of the screen it is on: the vertical list
  /// is run down to its end, then back up to its start, until the widget is built or [timeout] is
  /// over — for a row a list builds only when near the screen, on a short screen, and which may not
  /// be loaded yet.
  ///
  /// Never dragged past an end: past the top, the list would refresh itself.
  ///
  /// [list]: see [scrolledTo].
  Future<void> scrolledFromEitherSide(
    Key key, {
    Duration timeout = const Duration(seconds: 30),
    Finder? list,
  }) async {
    final scrollables = list ?? _verticalScrollable;
    final target = find.byKey(key);
    final deadline = DateTime.now().add(timeout);
    var down = true;
    while (target.evaluate().isEmpty) {
      if (DateTime.now().isAfter(deadline)) {
        throw TestFailure('$key not found in the list after $timeout');
      }
      if (scrollables.evaluate().isNotEmpty) {
        final position = $.tester
            .state<ScrollableState>(scrollables.first)
            .position;
        final left = down ? position.extentAfter : position.extentBefore;
        if (left > 0) {
          await $.tester.drag(scrollables.first, Offset(0, down ? -150 : 150));
        } else {
          down = !down;
        }
      }
      await $.pump(const Duration(milliseconds: 200));
    }
    await $.tester.ensureVisible(target);
    await $.pump(const Duration(milliseconds: 300));
  }

  /// Taps [chip], a pill of the pinned bar of [bar] — the groups of a ride (ledger `MOB-244`), the
  /// stages of a trip (ledger `MOB-261`). The row scrolls sideways, so the pill is brought on screen
  /// first.
  ///
  /// With long names « Tous » sits left of the screen once a pill further right is chosen: the row
  /// is dragged towards the pill, as a finger would, until it is on screen.
  Future<void> tapBarChip({required Key bar, required Key chip}) async {
    // The row slides the chosen pill to its middle, animated (`RevealWhenSelected`): measured
    // before it stops, « Tous » still looked on screen and the tap landed where it had been.
    await $.pump(const Duration(milliseconds: 600));
    final Finder pill = find.byKey(chip);
    final Finder row = find
        .descendant(of: find.byKey(bar), matching: find.byType(Scrollable))
        .first;
    final double width =
        $.tester.view.physicalSize.width / $.tester.view.devicePixelRatio;
    final Rect rect = $.tester.getRect(pill);
    if (rect.left < 0 || rect.right > width) {
      await $.tester.dragUntilVisible(
        pill,
        row,
        Offset(rect.left < 0 ? 150 : -150, 0),
      );
    }
    await $.pump(const Duration(milliseconds: 300));
    await $(chip).tap();
  }

  /// Whether a widget of [key] is currently on screen — for the absence checks, made once the
  /// screen is known to be loaded.
  bool isShown(Key key) => $(key).exists;

  /// Waits until no widget of [key] is left in the tree.
  Future<void> waitUntilGone(
    Key key, {
    Duration timeout = const Duration(seconds: 10),
  }) async {
    final deadline = DateTime.now().add(timeout);
    while ($(key).exists) {
      if (DateTime.now().isAfter(deadline)) {
        throw TestFailure('$key still shown after $timeout');
      }
      await $.pump(const Duration(milliseconds: 200));
    }
  }

  /// Waits until one of [keys] is on screen, and returns it.
  Future<Key> waitUntilAnyIsShown(
    List<Key> keys, {
    Duration timeout = const Duration(seconds: 15),
  }) async {
    final deadline = DateTime.now().add(timeout);
    while (true) {
      for (final key in keys) {
        if ($(key).visible) return key;
      }
      if (DateTime.now().isAfter(deadline)) {
        throw TestFailure('none of $keys shown after $timeout');
      }
      await $.pump(const Duration(milliseconds: 200));
    }
  }

  /// Whether the widget of [key] shows [text] somewhere inside it — or is itself a `Text` that
  /// does. Rich text counts too: markdown and `Text.rich` render as `RichText`.
  bool shows(Key key, String text) => find
      .descendant(
        of: find.byKey(key),
        matching: find.textContaining(text, findRichText: true),
        matchRoot: true,
      )
      .evaluate()
      .isNotEmpty;

  static final Finder _verticalScrollable = find.byWidgetPredicate(
    (Widget widget) =>
        widget is Scrollable &&
        axisDirectionToAxis(widget.axisDirection) == Axis.vertical,
  );
}
