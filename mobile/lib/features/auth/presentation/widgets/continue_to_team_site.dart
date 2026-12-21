import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../config/router.dart';
import '../../../../core/utils/link_launcher.dart';
import '../../../../keys.dart';
import '../../data/auth_repository.dart';
import '../../../../core/theme/pdl_icons.dart';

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
        Icon(PdlIcons.checkCircle, size: 80, color: theme.colorScheme.primary),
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

final RegExp _siteHint = RegExp(r'^alias:[0-9a-z]{13}$');

/// L'indice `site` d'un lien e-mailé (`alias:<tsid>`), ou `null` s'il est
/// absent ou mal formé (docs/LEDGER_*.md API-291). Il nomme le site d'équipe
/// d'où venait la demande, jamais un chemin.
String? readSiteHint(String? site) =>
    site != null && _siteHint.hasMatch(site) ? site : null;

/// Ce que propose la page d'un lien mort demandé depuis le site d'une équipe.
enum RestartOnSite {
  /// Réinitialisation morte : redemander un lien sur le site.
  requestNew('forgot'),

  /// Activation morte : recommencer l'inscription sur le site.
  signUp('register'),

  /// Adresse déjà prise : se connecter sur le site.
  signIn(null);

  const RestartOnSite(this.mode);

  /// Le `mode` passé à `GET /api/auth/central/restart`.
  final String? mode;
}

/// Sur la page d'un lien e-mailé mort (expiré, servi, invalide) demandé depuis
/// le site d'une équipe : **recommencer sur ce site**, ouvert dans le
/// navigateur de l'appareil comme [ContinueToTeamSite] (docs/LEDGER_*.md
/// API-291, MOB-251). Les actions de l'app restent à côté.
///
/// Ne montre rien tant que le serveur n'a pas répondu, ni quand il ne connaît
/// plus le site : un confort manqué n'est pas une erreur.
class RestartOnTeamSiteButton extends ConsumerStatefulWidget {
  const RestartOnTeamSiteButton({
    super.key,
    required this.site,
    required this.kind,
  });

  /// L'indice lu par [readSiteHint] ; `null` : rien à proposer.
  final String? site;
  final RestartOnSite kind;

  @override
  ConsumerState<RestartOnTeamSiteButton> createState() =>
      _RestartOnTeamSiteButtonState();
}

class _RestartOnTeamSiteButtonState
    extends ConsumerState<RestartOnTeamSiteButton> {
  CentralContinuationDto? _restart;
  Uri? _uri;
  bool _opening = false;

  @override
  void initState() {
    super.initState();
    final String? site = widget.site;
    if (site == null) return;
    // Après la première image : lire un provider pendant `initState` est
    // permis, mais l'appel réseau n'a rien à faire dans la construction.
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      if (!mounted) return;
      try {
        final CentralContinuationDto restart = await ref
            .read(authRepositoryProvider)
            .restartOnTeamSite(site, widget.kind.mode);
        final Uri? uri = teamSiteUri(restart);
        if (!mounted || uri == null) return;
        setState(() {
          _restart = restart;
          _uri = uri;
        });
      } catch (_) {
        // Site inconnu, désactivé ou réseau absent : rien à proposer.
      }
    });
  }

  Future<void> _open() async {
    final Uri uri = _uri!;
    setState(() => _opening = true);
    final bool opened = await openExternally(uri);
    if (!mounted) return;
    setState(() => _opening = false);
    if (!opened) showUnopenableLinkBanner(context, uri.toString());
  }

  @override
  Widget build(BuildContext context) {
    final CentralContinuationDto? restart = _restart;
    if (restart == null) return const SizedBox.shrink();
    final Map<String, String> args = {'siteName': restart.siteName};
    final String label = switch (widget.kind) {
      RestartOnSite.requestNew => 'auth.restartOnSite.requestNew'.tr(
        namedArgs: args,
      ),
      RestartOnSite.signUp => 'auth.restartOnSite.signUp'.tr(namedArgs: args),
      RestartOnSite.signIn => 'auth.restartOnSite.signIn'.tr(namedArgs: args),
    };
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: FilledButton(
        key: keys.login.restartOnSiteButton,
        onPressed: _opening ? null : _open,
        style: FilledButton.styleFrom(
          padding: const EdgeInsets.symmetric(vertical: 16),
        ),
        child: Text(label, textAlign: TextAlign.center),
      ),
    );
  }
}
