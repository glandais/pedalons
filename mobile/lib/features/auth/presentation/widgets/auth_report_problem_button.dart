import 'package:easy_localization/easy_localization.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/theme/pdl_icons.dart';
import '../../../feedback/presentation/feedback_sheet.dart';

/// « Signaler un problème » au pied d'une page d'authentification (connexion,
/// mot de passe oublié, réinitialisation, vérification d'e-mail) : on y est
/// souvent bloqué avant toute session, et le signalement part alors réduit,
/// sans jeton (docs/LEDGER_*.md ISSUE-11).
class AuthReportProblemButton extends StatelessWidget {
  const AuthReportProblemButton({super.key});

  @override
  Widget build(BuildContext context) => TextButton.icon(
    onPressed: () => showFeedbackSheet(context),
    icon: const Icon(PdlIcons.bug),
    label: Text('feedback.reportProblem'.tr()),
  );
}

/// [child] suivi du bouton « Signaler un problème » : le pied commun des pages
/// d'authentification qui n'ont pas déjà le leur.
class WithAuthReportProblem extends StatelessWidget {
  const WithAuthReportProblem({
    super.key,
    required this.child,
    required this.buttonKey,
  });

  final Widget child;
  final Key buttonKey;

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    children: <Widget>[
      child,
      const SizedBox(height: 16),
      AuthReportProblemButton(key: buttonKey),
    ],
  );
}
