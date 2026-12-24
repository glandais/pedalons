import 'capture.dart';

/// The app's captures of « Utiliser les modèles de sortie » (`ride-templates`): the Saturday
/// template the site's scenario made. The app has no screen « Sur quelle base ».
Future<void> rideTemplates(HelpCapture capture) async {
  final team = capture.club.team;
  final julien = await capture.signIn('julien');
  final name = capture.language == 'fr' ? 'Sortie du samedi' : 'Saturday ride';
  final Json list = await capture.backend.get(
    julien,
    '/api/teams/$team/ride-templates',
    query: {'size': 100},
  );
  final template = (list['templates'] as List).cast<Json>().where(
    (t) => t['name'] == name,
  );
  if (template.isEmpty) capture.missing('template « $name »', 'ride-templates');

  await capture.open(
    julien,
    Paths.rideTemplateEdit(team, template.first['slug'] as String),
  );
  await capture.$(keys.rideTemplateEditor.nextNumberField).waitUntilVisible();
  await capture.bringToTop(keys.rideTemplateEditor.nextNumberField, above: 96);
  await capture.shot(
    'ride-templates-form',
    highlight: [find.byKey(keys.rideTemplateEditor.nextNumberField)],
  );
  // The site's form is one picture; the phone's needs a second one for a group's route and captain.
  await capture.bringToTop(keys.rideTemplateEditor.group(0), above: 8);
  await capture.shot('ride-templates-group');
}
