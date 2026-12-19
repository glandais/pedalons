import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/features/teams/presentation/widgets/team_sections.dart';
import 'package:pedalons/features/teams/presentation/widgets/team_sections_bar.dart';

import 'module.dart';

/// The chip row pinned under a team's header: which sections it offers, and which one is open.
final class TeamSections extends Module {
  TeamSections(super.$);

  TeamSectionChips get _row =>
      $.tester.widget<TeamSectionChips>(find.byType(TeamSectionChips).first);

  bool get _built => find.byType(TeamSectionChips).evaluate().isNotEmpty;

  bool offers(TeamSectionKind kind) =>
      _built && _row.sections.any((section) => section.kind == kind);

  TeamSectionKind? get current => _built ? _row.current : null;

  Future<void> waitUntilCurrentIs(TeamSectionKind kind) =>
      _waitUntil(() => current == kind, 'the section $kind open');

  Future<void> waitUntilOffers(TeamSectionKind kind) =>
      _waitUntil(() => offers(kind), 'the chip of $kind');

  Future<void> waitUntilLacks(TeamSectionKind kind) =>
      _waitUntil(() => _built && !offers(kind), 'the chip of $kind gone');

  Future<void> _waitUntil(
    bool Function() done,
    String description, {
    Duration timeout = const Duration(seconds: 20),
  }) async {
    final deadline = DateTime.now().add(timeout);
    while (!done()) {
      if (DateTime.now().isAfter(deadline)) {
        throw TestFailure(
          'Timed out waiting for $description (open: $current)',
        );
      }
      await $.pump(const Duration(milliseconds: 200));
    }
  }
}
