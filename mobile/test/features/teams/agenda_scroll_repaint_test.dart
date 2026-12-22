import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/utils/formatters.dart';
import 'package:pedalons/dev/list_gallery/list_sections.dart';
import 'package:pedalons/features/teams/presentation/widgets/publication_card.dart';
import 'package:pedalons/features/teams/presentation/widgets/team_header.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../dev/support/list_gallery_harness.dart';
import '../../support/frame_counter.dart';
import '../../support/localization.dart';

/// Ledger `MOB-20` — ce que l'agenda d'une équipe, en vignettes, repeint et
/// reconstruit pendant qu'il défile, l'en-tête une fois rétracté : dix pas de
/// 20 points.
void main() {
  setUpAll(loadTestTranslations);
  tearDown(() => AppFormatters.setDisplayTimezone(null));

  testWidgets(
    'ni les cartes ni les barres ne se repeignent, rien ne se reconstruit',
    (WidgetTester tester) async {
      tester.view.devicePixelRatio = 3;
      tester.view.physicalSize = const Size(402, 874) * 3;
      addTearDown(tester.view.reset);
      SharedPreferences.setMockInitialValues(<String, Object>{});
      final ListSection agenda = kListSections.firstWhere(
        (ListSection s) => s.id == 'agenda',
      );
      await pumpListCase(
        tester,
        section: agenda,
        item: agenda.cases.firstWhere((ListCase c) => c.id == 'agenda-repos'),
        prefs: await SharedPreferences.getInstance(),
      );
      pagePosition(tester).jumpTo(600);
      await settleList(tester);

      final FrameCount count = await countScroll(tester);

      expect(count.visibleTexts, greaterThan(40));
      // `SliverList` isole déjà chaque carte : une frontière de plus par carte
      // ne servirait à rien.
      expect(
        count.textPaintsIn(find.byType(PublicationCard)),
        0,
        reason: count.describeTexts,
      );
      expect(count.rebuilt, isEmpty);

      // La carte rogne déjà son bandeau : il n'a pas de découpe à lui.
      expect(
        find.descendant(
          of: find.byType(PdlCardMedia),
          matching: find.byType(ClipRRect),
        ),
        findsNothing,
      );

      // Les barres épinglées : l'en-tête d'équipe rétracté, puis les sections,
      // la recherche, la période et les types.
      expect(find.byType(PdlPinnedToolbar), findsWidgets);
      expect(
        count.textPaintsIn(find.byType(TeamHeader)),
        0,
        reason: count.describeTexts,
      );
      expect(
        count.textPaintsIn(find.byType(PdlBlurSurface)),
        0,
        reason: count.describeTexts,
      );
    },
  );
}
