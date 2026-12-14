import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../api/generated/export.dart';
import '../../../../config/router.dart';
import '../../../../core/material.dart';
import '../../../../core/utils/link_launcher.dart';
import '../../../../keys.dart';

/// L'adresse du site d'équipe où continuer, ou `null` si [continuation] est
/// absent ou ne mérite pas d'être ouvert.
///
/// Seule une URL absolue `http`/`https` avec un hôte passe : le champ vient
/// d'une réponse de l'API, et l'app ne lance pas un schéma arbitraire
/// (`javascript:`, `intent:`…) sur sa seule foi. `http` reste accepté pour les
/// piles locale et e2e (docs/LEDGER_*.md MOB-251).
Uri? teamSiteUri(CentralContinuationDto? continuation) {
  if (continuation == null) return null;
  final Uri? uri = Uri.tryParse(continuation.url.trim());
  if (uri == null || !uri.isAbsolute || uri.host.isEmpty) return null;
  if (uri.scheme != 'http' && uri.scheme != 'https') return null;
  return uri;
}

/// Le choix offert après une activation ou une réinitialisation commencée sur
/// le site d'une équipe (un alias de domaine, docs/LEDGER_*.md API-269) :
/// **revenir sur ce site** ou rester dans l'app (docs/LEDGER_*.md MOB-251).
///
/// Proposé, jamais imposé : la personne est connectée dans l'app et peut
/// vouloir y rester. Le site s'ouvre dans le **navigateur de l'appareil**
/// ([openExternally]) — hors des routes de l'app, sans journaliser l'URL ; sa
/// session n'est pas celle de l'app, d'où le message qui prévient d'une
/// connexion possible. Une ouverture réussie ramène l'app sur son accueil
/// ([goAfterSignIn]) ; un refus du système affiche le bandeau de l'URL et
/// garde le panneau — jamais d'échec silencieux.
class ContinueToTeamSite extends ConsumerStatefulWidget {
  const ContinueToTeamSite({
    super.key,
    required this.title,
    required this.continuation,
    required this.uri,
    required this.onStay,
  });

  /// « Compte activé » ou « Mot de passe modifié ».
  final String title;
  final CentralContinuationDto continuation;

  /// L'adresse validée par [teamSiteUri].
  final Uri uri;

  /// « Rester dans l'app ».
  final VoidCallback onStay;

  @override
  ConsumerState<ContinueToTeamSite> createState() => _ContinueToTeamSiteState();
}

class _ContinueToTeamSiteState extends ConsumerState<ContinueToTeamSite> {
  bool _opening = false;

  Future<void> _continue() async {
    setState(() => _opening = true);
    final bool opened = await openExternally(widget.uri);
    if (!mounted) return;
    setState(() => _opening = false);
    if (opened) {
      goAfterSignIn(ref);
    } else {
      showUnopenableLinkBanner(context, widget.uri.toString());
    }
  }

  @override
  Widget build(BuildContext context) {
    final ThemeData theme = Theme.of(context);
    final String siteName = widget.continuation.siteName;

    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Icon(Icons.check_circle, size: 80, color: theme.colorScheme.primary),
        const SizedBox(height: 24),
        Text(
          widget.title,
          style: theme.textTheme.headlineSmall,
          textAlign: TextAlign.center,
        ),
        const SizedBox(height: 16),
        Text(
          'auth.continueToSite.message'.tr(namedArgs: {'siteName': siteName}),
          textAlign: TextAlign.center,
        ),
        const SizedBox(height: 24),
        FilledButton(
          key: keys.login.continueToSiteButton,
          onPressed: _opening ? null : _continue,
          child: Text(
            'auth.continueToSite.button'.tr(namedArgs: {'siteName': siteName}),
          ),
        ),
        const SizedBox(height: 8),
        TextButton(
          key: keys.login.stayInAppButton,
          onPressed: widget.onStay,
          child: Text('auth.continueToSite.stay'.tr()),
        ),
      ],
    );
  }
}
