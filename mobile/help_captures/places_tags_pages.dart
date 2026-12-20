import 'package:pedalons/core/pdl/pdl_setting_row.dart' show PdlSettingRow;

import 'capture.dart';

/// The app's captures of « Gérer les lieux, les tags et les pages » (`places-tags-pages`).
Future<void> placesTagsPages(HelpCapture capture) async {
  final $ = capture.$;
  final team = capture.club.team;
  final julien = await capture.signIn('julien');

  final Json places = await capture.backend.get(
    julien,
    '/api/teams/$team/places',
  );
  final paquier =
      (places['places'] as List).cast<Json>().firstWhere(
            (p) => (p['name'] as String).startsWith('Le Pâquier'),
          )['id']
          as String;
  await capture.open(julien, Paths.teamAdminPlaces(team));
  final placesModule = capture.modules.teamPlaces;
  await placesModule.waitUntilShown();
  await placesModule.openEditForm(paquier);
  await capture.shot(
    'places-tags-pages-places',
    // The two rows of switches as one block, not the switches alone.
    surround: [
      [
        find
            .ancestor(
              of: find.byKey(keys.teamPlaces.formStartSwitch),
              matching: find.byType(PdlSettingRow),
            )
            .first,
        find
            .ancestor(
              of: find.byKey(keys.teamPlaces.formEndSwitch),
              matching: find.byType(PdlSettingRow),
            )
            .first,
      ],
    ],
  );

  final tags = await capture.getList(julien, '/api/teams/$team/tags');
  final mountain =
      tags.firstWhere(
            (t) =>
                t['type'] == 'RIDE' &&
                t['label'] ==
                    (capture.language == 'fr' ? 'Montagne' : 'Mountain'),
          )['id']
          as String;
  await capture.open(julien, Paths.teamAdminTags(team));
  final tagsModule = capture.modules.teamTagsAdmin;
  await tagsModule.waitUntilShown();
  await tagsModule.openEditForm(mountain);
  await capture.shot(
    'places-tags-pages-tags',
    highlight: [find.byKey(keys.teamTags.formLabel)],
  );

  await capture.open(julien, Paths.teamAdminPages(team));
  await capture.modules.teamPagesAdmin.waitUntilShown();
  await $(keys.teamPages.addButton).waitUntilVisible();
  await capture.shot(
    'places-tags-pages-pages',
    highlight: [find.byKey(keys.teamPages.addButton)],
  );
}
