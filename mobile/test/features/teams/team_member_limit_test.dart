import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/features/teams/domain/team_member_limit.dart';

import 'team_fixtures.dart';

/// Les deux lectures de la limite de l'offre Essentielle (ledger `MOB-194`) :
/// rejoindre compte les membres, inviter compte aussi les invitations.
void main() {
  group('isTeamFull (rejoindre, accepter)', () {
    test('ne compte que les membres', () {
      expect(
        isTeamFull(fixtureTeam(memberCount: 24).copyWith(memberLimit: 25)),
        isFalse,
      );
      expect(
        isTeamFull(fixtureTeam(memberCount: 25).copyWith(memberLimit: 25)),
        isTrue,
      );
    });

    test('sans limite, jamais complète', () {
      expect(isTeamFull(fixtureTeam(memberCount: 500)), isFalse);
    });
  });

  group('isTeamFullForInvitation', () {
    test('20 membres et 5 invitations en cours : complète', () {
      final team = fixtureTeam(memberCount: 20).copyWith(memberLimit: 25);
      expect(isTeamFullForInvitation(team, 4), isFalse);
      expect(isTeamFullForInvitation(team, 5), isTrue);
      expect(isTeamFull(team), isFalse);
    });

    test('sans limite, jamais complète', () {
      expect(
        isTeamFullForInvitation(fixtureTeam(memberCount: 20), 50),
        isFalse,
      );
    });
  });

  test('isTeamOverLimit : plus de membres que la limite', () {
    expect(
      isTeamOverLimit(fixtureTeam(memberCount: 25).copyWith(memberLimit: 25)),
      isFalse,
    );
    expect(
      isTeamOverLimit(fixtureTeam(memberCount: 30).copyWith(memberLimit: 25)),
      isTrue,
    );
  });
}
