import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/teams/presentation/widgets/team_header.dart';
import 'package:pedalons/features/teams/presentation/widgets/team_sections.dart';
import 'package:pedalons/features/teams/providers/team_permission_providers.dart';
import 'package:pedalons/features/teams/providers/team_providers.dart';
import 'package:pedalons/keys.dart';

import '../../support/localization.dart';
import 'team_fixtures.dart';

/// Constat C1 des captures des listes (ledger `MOB-143`) : l'en-tête d'équipe
/// affichait « Membre » à une organisatrice, que « Mes équipes » disait
/// « Organisateur ». Ce n'était pas la donnée de la galerie : l'en-tête
/// écrivait « Membre » pour tout rôle. Il porte désormais le rôle réel, comme
/// les cartes et l'en-tête du site.
void main() {
  setUpAll(loadTestTranslations);

  Future<void> open(
    WidgetTester tester,
    TeamDetailDto team, {
    bool platformAdmin = false,
  }) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          isPlatformAdminProvider.overrideWithValue(platformAdmin),
          teamDetailProvider(team.slug).overrideWith((_) => team),
          myTeamsProvider.overrideWith((_) async => const <TeamDetailDto>[]),
        ],
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: Scaffold(
            body: CustomScrollView(
              slivers: <Widget>[
                TeamHeaderSliver(
                  team: team,
                  section: TeamSectionKind.dashboard,
                ),
                SliverToBoxAdapter(child: TeamFullNotice(team: team)),
              ],
            ),
          ),
        ),
      ),
    );
    await tester.pump();
  }

  for (final (String role, String label) in <(String, String)>[
    ('ORGANIZER', 'Organisateur'),
    ('ADMIN', 'Administrateur'),
    ('MEMBER', 'Membre'),
  ]) {
    testWidgets('le badge dit « $label » pour $role', (
      WidgetTester tester,
    ) async {
      await open(tester, fixtureTeam(role: role));

      final PdlBadge badge = tester.widget<PdlBadge>(
        find.byKey(keys.team.headerRole),
      );
      expect(badge.label, label);
    });
  }

  testWidgets('pas de badge de rôle pour qui n\'est pas membre', (
    WidgetTester tester,
  ) async {
    await open(tester, fixtureTeam());

    expect(find.byKey(keys.team.headerRole), findsNothing);
  });

  // Ledger `MOB-194` : à la limite de l'offre Essentielle, « Rejoindre » cède
  // la place à la raison — sauf pour l'administration de la plateforme.
  testWidgets(
    'équipe complète : la barre le dit, la raison est sous la barre',
    (WidgetTester tester) async {
      await open(
        tester,
        fixtureTeam(memberCount: 25).copyWith(memberLimit: 25),
      );

      expect(find.byKey(keys.team.joinButton), findsNothing);
      final Finder button = find.byKey(keys.team.fullButton);
      expect(tester.widget<PdlButton>(button).label, 'Équipe complète');
      expect(tester.widget<PdlButton>(button).enabled, isFalse);
      // Ledger `MOB-211` : la phrase du site, hors de la barre.
      final Finder notice = find.byKey(keys.team.fullNotice);
      expect(
        tester.widget<PdlBanner>(notice).message,
        'Équipe complète : 25 membres, la limite de l\'offre Essentielle. Pour '
        'aller au-delà, une personne qui administre l\'équipe peut nous '
        'contacter.',
      );
      expect(
        tester.getTopLeft(notice).dy,
        greaterThanOrEqualTo(tester.getBottomLeft(find.byType(TeamHeader)).dy),
      );
    },
  );

  testWidgets('au-delà de la limite, la phrase le dit, comme au site', (
    WidgetTester tester,
  ) async {
    await open(tester, fixtureTeam(memberCount: 30).copyWith(memberLimit: 25));

    expect(
      tester.widget<PdlBanner>(find.byKey(keys.team.fullNotice)).message,
      startsWith('Équipe complète : elle dépasse la limite de 25 membres'),
    );
  });

  testWidgets('membre d\'une équipe complète : ni bandeau ni bouton éteint', (
    WidgetTester tester,
  ) async {
    await open(
      tester,
      fixtureTeam(role: 'MEMBER', memberCount: 25).copyWith(memberLimit: 25),
    );

    expect(find.byKey(keys.team.fullNotice), findsNothing);
    expect(find.byKey(keys.team.fullButton), findsNothing);
  });

  testWidgets('équipe complète, administration de la plateforme : '
      '« Rejoindre » reste', (WidgetTester tester) async {
    await open(
      tester,
      fixtureTeam(memberCount: 25).copyWith(memberLimit: 25),
      platformAdmin: true,
    );

    expect(find.byKey(keys.team.joinButton), findsOneWidget);
    expect(find.byKey(keys.team.fullNotice), findsNothing);
  });

  testWidgets('sous la limite : « Rejoindre »', (WidgetTester tester) async {
    await open(tester, fixtureTeam(memberCount: 24).copyWith(memberLimit: 25));

    expect(find.byKey(keys.team.joinButton), findsOneWidget);
  });
}
